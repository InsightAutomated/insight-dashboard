import { useLeadPipeline } from '../leads/useLeadPipeline'
import { researchRepository } from '../research/research.repository'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { insightGateway, type RoutedMessage, type RoutedResponse, type Worker } from '../../shared/ai/insightGateway'
import { selectWorkspaceContext } from '../../shared/ai/workspaceContext'
import { ViewHeading } from '../../shared/components/ViewHeading'
import { safeHttpUrl } from '../../shared/safeUrl'
import { commitWorkspaceMutation } from '../../shared/cloud/workspaceCoordinator'

const MESSAGE_KEY = 'insight-os.routed-conversation.v1'
const SESSION_KEY = 'insight-os.routed-session.v1'
type DisplayMessage = RoutedMessage & { metadata?: Pick<RoutedResponse, 'worker' | 'provider' | 'model' | 'route' | 'handoff' | 'worker_handoff' | 'sources'> }
const defaultWorkers: Worker[] = [
  { name: 'general', label: 'General' }, { name: 'web_research', label: 'Web Research' },
  { name: 'coding', label: 'Coding' }, { name: 'pcfr', label: 'PCFR / Fire Service' },
  { name: 'research', label: 'Research' }, { name: 'insight_business', label: 'Insight Business' }, { name: 'local_system', label: 'Local Systems' },
]
function loadMessages(): DisplayMessage[] { try { const value = JSON.parse(localStorage.getItem(MESSAGE_KEY) || '[]'); return Array.isArray(value) ? value.slice(-80) : [] } catch { return [] } }
function sessionId() { const saved = localStorage.getItem(SESSION_KEY); if (saved) return saved; const id = crypto.randomUUID().replaceAll('-', ''); localStorage.setItem(SESSION_KEY, id); return id }

export function AssistantView({ initialPrompt = '', onPromptHandled }: { initialPrompt?: string; onPromptHandled?: () => void }) {
  const prospects=useLeadPipeline()
  const [researchTarget,setResearchTarget]=useState('')
  const [saveNotice,setSaveNotice]=useState('')
  async function saveToProspect(item: DisplayMessage) {
    const lead=prospects.leads.find(l=>l.id===researchTarget);if(!lead)return
    try {await commitWorkspaceMutation(() => researchRepository.create({leadId:lead.id,title:`Assistant research: ${lead.business.name}`,summary:item.content,category:'client-opportunity',status:'reviewing',priority:'normal',tags:[],origin:'gateway',findings:(item.metadata?.sources??[]).filter(source=>source.url&&/^https?:\/\//i.test(source.url)).map(source=>({category:'company',kind:'unverified',text:source.snippet||source.title||'Source requiring review',sourceUrl:source.url}))}), {kind:'research.create-from-assistant',leadId:lead.id});setSaveNotice(`Research saved to ${lead.business.name}. Review claims and sources in the prospect workspace.`)}catch(e){setError(e instanceof Error?e.message:'Research could not be saved.')}
  }
  const [message, setMessage] = useState(initialPrompt)
  const [messages, setMessages] = useState<DisplayMessage[]>(loadMessages)
  const [workers, setWorkers] = useState(defaultWorkers)
  const [workerOverride, setWorkerOverride] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  useEffect(() => { insightGateway.status().then((status) => setWorkers(status.workers)).catch(() => {}) }, [])
  useEffect(() => { if (initialPrompt) { setMessage(initialPrompt); onPromptHandled?.() } }, [initialPrompt, onPromptHandled])
  useEffect(() => { localStorage.setItem(MESSAGE_KEY, JSON.stringify(messages.slice(-80))) }, [messages])
  const conversation = useMemo(() => messages.map(({ role, content }) => ({ role, content })), [messages])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const input = message.trim()
    if (!input || isLoading) return
    const userMessage = { role: 'user' as const, content: input }
    const next = [...conversation, userMessage]
    setMessages((current) => [...current, userMessage])
    setMessage(''); setIsLoading(true); setError('')
    try {
      const response = await insightGateway.chat(next, sessionId(), workerOverride, selectWorkspaceContext(input, workerOverride))
      setMessages((current) => [...current, { ...response.message, metadata: response }])
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The routed assistant could not complete the request.')
    } finally { setIsLoading(false) }
  }
  function newConversation() { localStorage.removeItem(MESSAGE_KEY); localStorage.removeItem(SESSION_KEY); setMessages([]); setError('') }

  return <>
    <ViewHeading eyebrow="CHIEF OF STAFF" title="AI Assistant" description="One persistent conversation, routed automatically across Insight OS workers. Qwen stays local; OpenAI is used only when the gateway needs a fallback." />
    <section className="assistant-workspace">
      <div className="assistant-toolbar">
        <label className="field"><span>Worker</span><select value={workerOverride} onChange={(event) => setWorkerOverride(event.target.value)}><option value="">Automatic routing</option>{workers.map((worker) => <option key={worker.name} value={worker.name}>{worker.label}</option>)}</select></label>
        <button type="button" className="secondary-button" onClick={newConversation}>New conversation</button><label className="field"><span>Save research to prospect</span><select value={researchTarget} onChange={e=>setResearchTarget(e.target.value)}><option value="">Choose prospect</option>{prospects.leads.filter(l=>l.recordOrigin!=='seed').map(l=><option key={l.id} value={l.id}>{l.business.name}</option>)}</select></label>
      </div>
      <div className="assistant-thread panel" aria-live="polite">
        {messages.length === 0 && <div className="assistant-empty"><strong>Ready when you are.</strong><p>Ask about the business, PCFR work, code, local systems, or current information.</p></div>}
        {messages.map((item, index) => <article key={index} className={`assistant-message ${item.role}`}>
          {item.metadata && <div className="assistant-meta"><strong>{item.metadata.worker.label}</strong><span>{item.metadata.provider} · {item.metadata.model}</span><span>{Math.round(item.metadata.route.confidence * 100)}% confidence</span>{item.metadata.worker_handoff && <span>Worker handoff: {item.metadata.worker_handoff.from} → {item.metadata.worker_handoff.to}</span>}{item.metadata.handoff && <span>Paid fallback: {item.metadata.handoff.reason}</span>}</div>}
          <div>{item.content}</div>{item.role==='assistant'&&researchTarget&&<button className="secondary-button" onClick={()=>saveToProspect(item)}>Save this answer to prospect research</button>}
          {item.metadata?.sources?.length ? <div className="assistant-sources">{item.metadata.sources.map((source, sourceIndex) => { const url=safeHttpUrl(source.url); return url ? <a key={`${url}-${source.citation || sourceIndex}`} href={url} target="_blank" rel="noreferrer">{source.citation || source.title || `Source ${sourceIndex + 1}`}</a> : null })}</div> : null}
        </article>)}
        {isLoading && <div className="assistant-message assistant loading">Routing and working…</div>}
      </div>
      {saveNotice&&<p role="status">{saveNotice}</p>}
      {error && <p className="error-banner" role="alert">{error}</p>}
      <form className="assistant-composer" onSubmit={submit}>
        <label className="field"><span>Your message</span><textarea value={message} maxLength={12000} rows={4} onChange={(event) => setMessage(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit() } }} placeholder="What should we work on?" /><small>Relevant workspace summaries may be supplied to the selected worker. Paid fallback activity appears in System & API Usage.</small></label>
        <button className="primary-button" disabled={isLoading || !message.trim()}>{isLoading ? 'Working…' : 'Send'}</button>
      </form>
    </section>
  </>
}
