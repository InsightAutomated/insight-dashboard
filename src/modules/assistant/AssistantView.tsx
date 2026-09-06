import { useState, type FormEvent } from 'react'
import { askOpenAI } from '../../shared/ai/openai'
import { ViewHeading } from '../../shared/components/ViewHeading'

export function AssistantView() {
  const [message, setMessage] = useState('')
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const input = message.trim()
    if (!input || isLoading) return
    setIsLoading(true)
    setError('')
    setAnswer('')
    try {
      const response = await askOpenAI(input, 'You are the private Insight OS business assistant. Give concise, practical guidance. Do not claim access to workspace records unless the user included them in the message.')
      setAnswer(response.text)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The AI assistant could not complete the request.')
    } finally {
      setIsLoading(false)
    }
  }

  return <>
    <ViewHeading eyebrow="PRIVATE AI" title="Assistant" description="Ask for practical help without exposing your OpenAI key to the browser." />
    <section className="panel assistant-panel">
      <form onSubmit={submit}>
        <label className="field">
          <span>What would you like help with?</span>
          <textarea value={message} maxLength={8000} rows={6} onChange={(event) => setMessage(event.target.value)} placeholder="Draft a follow-up plan, improve an offer, or think through a business decision…" />
          <small>Only the text you submit here is sent to OpenAI. Workspace records are not attached automatically.</small>
        </label>
        <button className="primary-button" disabled={isLoading || !message.trim()}>{isLoading ? 'Thinking…' : 'Ask assistant'}</button>
      </form>
      {error && <p className="error-banner" role="alert">{error}</p>}
      {answer && <article className="assistant-answer" aria-live="polite"><p className="eyebrow">RESPONSE</p><div>{answer}</div></article>}
    </section>
  </>
}

