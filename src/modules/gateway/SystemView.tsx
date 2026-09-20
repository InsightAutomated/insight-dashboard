import { useCallback, useEffect, useRef, useState } from 'react'
import { insightGateway, type GatewayStatus, type OpenAITestResult, type UsageSummary } from '../../shared/ai/insightGateway'
import { supabase } from '../../shared/cloud/supabase'
import { ViewHeading } from '../../shared/components/ViewHeading'
import { runDiagnosticRefresh } from './diagnosticRefresh'
import { runOpenAITestAction } from './openaiTestAction'

function state(value = '', external = false) {
  const normalized = value.toLowerCase()
  if ((external && normalized === 'ready') || ['ready', 'configured and ready'].includes(normalized)) return 'healthy'
  if (['busy', 'checking', 'rate_limited', 'usage_scope_unavailable'].some((part) => normalized.includes(part))) return 'degraded'
  return 'failed'
}
const money = (value: number | null | undefined) => value == null ? 'Unavailable' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(value)
const testCost = (value: number | null | undefined) => value == null ? 'Unavailable' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 6 }).format(value)
const number = (value: number) => new Intl.NumberFormat('en-US').format(value)

export function SystemView() {
  const [status, setStatus] = useState<GatewayStatus | null>(null)
  const [usage, setUsage] = useState<UsageSummary | null>(null)
  const [error, setError] = useState('')
  const [action, setAction] = useState('')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isTestingOpenAI, setIsTestingOpenAI] = useState(false)
  const [openaiTest, setOpenaiTest] = useState<OpenAITestResult | null>(null)
  const refreshSequence = useRef(0)
  const manualRefreshInFlight = useRef(false)
  const openaiTestInFlight = useRef(false)
  const refresh = useCallback(async (force = false) => {
    if (manualRefreshInFlight.current) return
    if (force) manualRefreshInFlight.current = true
    const sequence = ++refreshSequence.current
    try {
      await runDiagnosticRefresh({
        loadStatus: () => insightGateway.status(force),
        loadUsage: insightGateway.usage,
        setLoading: force ? setIsRefreshing : () => undefined,
        setResult: (nextStatus, nextUsage) => { if (sequence === refreshSequence.current) { setStatus(nextStatus); setUsage(nextUsage) } },
        setError: (message) => { if (sequence === refreshSequence.current) setError(message) },
      })
    } finally {
      if (force) manualRefreshInFlight.current = false
    }
  }, [])
  async function testOpenAI() {
    if (!status || openaiTestInFlight.current) return
    openaiTestInFlight.current = true
    console.info('[Insight OS OpenAI test] button click', new Date().toISOString())
    try {
      await runOpenAITestAction({ request: () => insightGateway.testOpenAI(status.utility_token), setLoading: setIsTestingOpenAI, setResult: setOpenaiTest, setError })
    } finally {
      openaiTestInFlight.current = false
    }
  }
  useEffect(() => { refresh(false); const timer = window.setInterval(() => refresh(false), 15000); return () => window.clearInterval(timer) }, [refresh])
  async function run(kind: 'restart' | 'open') {
    if (!status) return
    setAction(kind)
    try { if (kind === 'restart') await insightGateway.restart(status.utility_token); else await insightGateway.openProject(status.utility_token); if (kind === 'restart') window.setTimeout(refresh, 2500) }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'The system action failed.') }
    finally { setAction('') }
  }
  const services = status ? [
    ['Dashboard', 'Ready', 'healthy'], ['Gateway', status.gateway, state(status.gateway)], ['Router', status.router, state(status.router)],
    ['Ollama', status.ollama, state(status.ollama)], ['Qwen', status.qwen, state(status.qwen)], ['OpenAI/API', status.external, state(status.external_state, true)],
    ['Usage/Billing', status.usage || 'Checking', state(status.usage_state || 'checking')],
    ['Whisper/Capture', status.capture, state(status.capture)], ['Supabase', supabase ? 'Configured' : 'Local mode', supabase ? 'healthy' : 'degraded'],
  ] : []
  const totalToday = (usage?.ratio.local || 0) + (usage?.ratio.paid || 0)
  const localPercent = totalToday ? Math.round((usage!.ratio.local / totalToday) * 100) : 0
  return <>
    <ViewHeading eyebrow="SYSTEM" title="AI Health & API Usage" description="Live local service health, request routing, and transparent paid fallback accounting." />
    {error && <p className="error-banner" role="alert">{error}</p>}
    <section className="health-grid" aria-label="System health">{services.map(([label, value, kind]) => <article className="health-card" key={label}><span className={`health-indicator ${kind}`} /><div><strong>{label}</strong><span>{value}</span></div></article>)}</section>
    <div className="system-actions"><button className="secondary-button" disabled={isRefreshing || isTestingOpenAI} onClick={() => { console.info('[Insight OS diagnostics] refresh button click', new Date().toISOString()); void refresh(true) }}>{isRefreshing ? 'Refreshing…' : 'Refresh Diagnostics'}</button><button className="secondary-button" disabled={!status || isTestingOpenAI || isRefreshing} onClick={() => void testOpenAI()}>{isTestingOpenAI ? 'Testing…' : 'Test OpenAI'}</button><button className="secondary-button" disabled={!status || Boolean(action)} onClick={() => run('restart')}>{action === 'restart' ? 'Restarting…' : 'Restart gateway services'}</button><button className="secondary-button" disabled={!status || Boolean(action)} onClick={() => run('open')}>Open project folder</button><span className="diagnostics-checked-at" aria-live="polite">Last checked: {formatCheckedAt(status?.checked_at)}</span></div>
    {openaiTest && <section className="panel openai-test-result" aria-live="polite"><div className="panel-heading"><p className="eyebrow">LAST OPENAI TEST</p><h3>{openaiTest.label}</h3></div><p>{openaiTest.detail}</p><div className="openai-test-facts"><span><strong>Model:</strong> {openaiTest.model}</span><span><strong>Status:</strong> {openaiTest.status.replaceAll('_', ' ')}{openaiTest.http_status ? ` · HTTP ${openaiTest.http_status}` : ''}</span><span><strong>Response:</strong> {openaiTest.response || 'No response returned'}</span><span><strong>Tokens:</strong> {openaiTest.tokens ? `${number(openaiTest.tokens.total_tokens)} total · ${number(openaiTest.tokens.input_tokens)} input · ${number(openaiTest.tokens.output_tokens)} output` : 'Unavailable'}</span><span><strong>Latency:</strong> {number(openaiTest.latency_ms)} ms</span><span><strong>Estimated cost:</strong> {testCost(openaiTest.estimated_cost_usd)}{openaiTest.estimated_cost_usd == null ? '' : ' · local pricing metadata'}</span><span><strong>Timestamp:</strong> {formatCheckedAt(openaiTest.checked_at)}</span></div></section>}
    {status && <details className="panel diagnostics-details"><summary>OpenAI diagnostics</summary><div className="diagnostics-grid"><article><strong>API</strong><span>{status.external_detail}</span><small>{diagnosticLine(status.external_diagnostics)}</small></article><article><strong>Usage/Billing</strong><span>{status.usage_detail || 'Refresh diagnostics to check usage access.'}</span><small>{diagnosticLine(status.usage_diagnostics)}</small></article></div></details>}
    <section className="usage-grid">
      <article className="panel usage-summary"><p className="eyebrow">REQUEST MIX · TODAY</p><strong>{localPercent}% local</strong><div><span>{usage?.calls.local_today ?? 0} Qwen</span><span>{usage?.calls.paid_today ?? 0} paid API</span></div></article>
      <article className="panel usage-summary"><p className="eyebrow">LOCAL TOKENS · TODAY</p><strong>{number(usage?.tokens.local_today.total_tokens ?? 0)}</strong><span>Reported by Ollama</span></article>
      <article className="panel usage-summary"><p className="eyebrow">PAID TOKENS · MONTH</p><strong>{number(usage?.tokens.paid_month.total_tokens ?? 0)}</strong><span>{usage?.calls.fallback_month ?? 0} fallbacks</span></article>
      <article className="panel usage-summary"><p className="eyebrow">LOCAL COST ESTIMATE</p><strong>{money(usage?.estimated_cost.month_usd)}</strong><span>This month</span></article>
      <article className="panel usage-summary"><p className="eyebrow">MONTHLY BUDGET</p><strong>{money(usage?.budget.configured_monthly_usd)}</strong><span>{usage?.budget.configured_monthly_usd == null ? 'Set INSIGHT_MONTHLY_API_BUDGET in the gateway .env' : `${money(usage.budget.estimated_remaining_usd)} estimated remaining`}</span></article>
      <article className="panel usage-summary"><p className="eyebrow">OFFICIAL OPENAI COST</p><strong>{usage?.official.available ? money(usage.official.month) : 'Unavailable'}</strong><span>{usage?.official.available ? 'Organization costs API · this month' : usage?.official.reason}</span></article>
    </section>
    <section className="panel telemetry-panel"><div className="panel-heading"><p className="eyebrow">REQUEST LOG</p><h3>Why did this request cost money?</h3></div><p className="usage-note">Estimated costs use response token counts and known model rates. Official account costs require a separately configured OpenAI admin key. Subscription balances and limits are not inferred.</p><div className="table-scroll"><table className="usage-table"><thead><tr><th>Time</th><th>Worker</th><th>Provider</th><th>Tokens</th><th>Estimated cost</th><th>Reason</th></tr></thead><tbody>{usage?.recent.length ? usage.recent.map((item) => <tr key={`${item.timestamp}-${item.worker}`}><td>{new Date(item.timestamp).toLocaleString()}</td><td>{item.worker_label}</td><td><span className={`status-chip ${item.paid ? 'paid' : 'local'}`}>{item.provider} · {item.model}</span></td><td>{number((item.paid ? item.paid_usage : item.local_usage).total_tokens)}</td><td>{item.paid ? money(item.estimated_cost_usd) : '$0 local'}</td><td>{item.fallback_reason || (item.paid ? 'Paid provider selected' : 'Handled locally')}</td></tr>) : <tr><td colSpan={6}>No routed requests logged yet.</td></tr>}</tbody></table></div></section>
  </>
}

function diagnosticLine(value: GatewayStatus['external_diagnostics'] = {}) {
  const parts = [value.endpoint_category && `Endpoint: ${value.endpoint_category.replaceAll('_', ' ')}`, value.failure_class && `Class: ${value.failure_class.replaceAll('_', ' ')}`, value.http_status && `HTTP ${value.http_status}`, value.exception_type && `Exception: ${value.exception_type}`, typeof value.credential_present === 'boolean' && `Credential: ${value.credential_present ? 'present' : 'missing'}`]
  const layers = Object.entries(value.layers || {}).map(([name, result]) => `${name.toUpperCase()}: ${result.label || result.state || 'unknown'}`)
  return [...parts, ...layers].filter(Boolean).join(' · ')
}

function formatCheckedAt(value?: string) {
  if (!value) return 'Not yet'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}
