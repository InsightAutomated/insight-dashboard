import { askOpenAI } from './openai'

export type Worker = { name: string; label: string }
export type DiagnosticLayer = { state?: string; label?: string; detail?: string; failure_class?: string; http_status?: number | null; exception_type?: string; timeout?: boolean; configured?: boolean; tls_version?: string }
export type ConnectivityDiagnostic = { endpoint_category?: string; failure_class?: string; http_status?: number | null; exception_type?: string; timeout?: boolean; credential_present?: boolean; checked_at?: string; layers?: Record<string, DiagnosticLayer> }
export type GatewayStatus = { gateway: string; router: string; ollama: string; qwen: string; external: string; external_state: string; external_detail: string; external_diagnostics?: ConnectivityDiagnostic; usage?: string; usage_state?: string; usage_detail?: string; usage_diagnostics?: ConnectivityDiagnostic; checked_at?: string; diagnostic_run_id?: string; capture: string; capture_detail: string; model: string; workers: Worker[]; utility_token: string }
export type UsageTotals = { input_tokens: number; output_tokens: number; total_tokens: number }
export type OpenAITestResult = { ok: boolean; api_healthy: boolean; status: string; label: string; detail: string; response: string; model: string; checked_at: string; latency_ms: number; http_status: number | null; tokens: UsageTotals | null; estimated_cost_usd: number | null; cost_basis: string }
export type UsageEntry = { timestamp: string; worker: string; worker_label: string; paid: boolean; provider: string; model: string; local_usage: UsageTotals; paid_usage: UsageTotals; estimated_cost_usd: number | null; cost_basis: string; fallback_reason: string; success: boolean; search_used: boolean }
export type UsageSummary = { source: string; calls: { paid_today: number; paid_month: number; local_today: number; fallback_month: number }; ratio: { local: number; paid: number }; tokens: { paid_today: UsageTotals; paid_month: UsageTotals; local_today: UsageTotals }; estimated_cost: { today_usd: number; month_usd: number; basis: string }; budget: { configured_monthly_usd: number | null; estimated_remaining_usd: number | null; source: string }; last_paid: UsageEntry | null; recent: UsageEntry[]; official: { available: boolean; source: string; reason?: string; today?: number; month?: number; currency?: string } }
export type RoutedMessage = { role: 'user' | 'assistant'; content: string }
export type RoutedResponse = { ok: boolean; message: RoutedMessage; provider: string; model: string; worker: Worker; route: { route: string; confidence: number; reason: string; method: string }; handoff: { reason: string } | null; worker_handoff?: { from: string; to: string; reason: string } | null; sources: Array<{ title?: string; url?: string; snippet?: string; citation?: string; authority_level?: string }>; search_used: boolean; usage_entry: UsageEntry }

type RequestErrorMessages = { notFound?: string }

export class LocalGatewayUnavailableError extends Error {
  constructor() {
    super('This capability is available only on the Windows computer running the private Insight gateway.')
    this.name = 'LocalGatewayUnavailableError'
  }
}

export function isLocalGatewayHost() {
  return typeof location !== 'undefined' && ['127.0.0.1', 'localhost'].includes(location.hostname)
}

async function json<T>(path: string, init?: RequestInit, errorMessages?: RequestErrorMessages): Promise<T> {
  if (!isLocalGatewayHost()) throw new LocalGatewayUnavailableError()
  const response = await fetch(`/api/insight${path}`, { ...init, cache: 'no-store' })
  const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''
  if (!contentType.includes('application/json')) throw new Error('The local Insight gateway returned a non-JSON response. The hosted SPA cannot provide Windows-only capabilities.')
  const payload = await response.json().catch(() => null) as T | { message?: string } | null
  if (!response.ok) {
    const serverMessage = payload && typeof payload === 'object' && 'message' in payload && payload.message
    const message = response.status === 404 && errorMessages?.notFound
      ? errorMessages.notFound
      : serverMessage || 'The local Insight service could not complete the request.'
    throw new Error(message)
  }
  if (payload === null) throw new Error('The local Insight gateway returned an unreadable response.')
  return payload as T
}

async function chat(messages: RoutedMessage[], sessionId: string, workerOverride: string, workspaceContext?: object, signal?: AbortSignal) {
  try {
    return await json<RoutedResponse>('/v1/chat/completions', { signal, method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages, session_id: sessionId, worker_override: workerOverride || undefined, workspace_context: workspaceContext }) })
  } catch (error) {
    if (signal?.aborted) throw new Error('Research timed out. Retry or enter research manually.')
    if (isLocalGatewayHost()) throw error
    const latest = [...messages].reverse().find((message) => message.role === 'user')?.content || ''
    const result = await askOpenAI(latest, 'You are the Insight OS business assistant. Give a clear, concise, actionable response.')
    return {
      ok: true,
      message: { role: 'assistant', content: result.text },
      provider: 'chatgpt',
      model: result.model || 'configured OpenAI model',
      worker: { name: 'general', label: 'General' },
      route: { route: 'general', confidence: 1, reason: 'Hosted Insight OS assistant', method: 'deployed_gateway' },
      handoff: { reason: 'The hosted dashboard uses its authenticated OpenAI gateway.' },
      sources: [],
      search_used: false,
      usage_entry: {
        timestamp: new Date().toISOString(), worker: 'general', worker_label: 'General', paid: true, provider: 'chatgpt', model: result.model || 'configured OpenAI model',
        local_usage: { input_tokens: 0, output_tokens: 0, total_tokens: 0 }, paid_usage: { input_tokens: 0, output_tokens: 0, total_tokens: result.usage?.total_tokens || 0 },
        estimated_cost_usd: null, cost_basis: 'Hosted API usage; see provider billing', fallback_reason: 'Hosted deployment', success: true, search_used: false,
      },
    } satisfies RoutedResponse
  }
}

export const insightGateway = {
  status: (refresh = false) => {
    const requestId = refresh ? (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`) : ''
    return json<GatewayStatus>(`/status${refresh ? `?refresh=1&request_id=${encodeURIComponent(requestId)}` : ''}`, refresh ? { headers: { 'cache-control': 'no-cache', pragma: 'no-cache' } } : undefined)
  },
  usage: () => json<UsageSummary>('/usage'),
  testOpenAI: (token: string) => json<OpenAITestResult>(
    '/system/test-openai',
    { method: 'POST', headers: { 'content-type': 'application/json', 'x-insight-token': token }, body: '{}' },
    { notFound: 'Test endpoint not available — gateway may need to be restarted.' },
  ),
  chat,
  restart: (token: string) => json<{ ok: boolean }>('/system/restart', { method: 'POST', headers: { 'content-type': 'application/json', 'x-insight-token': token }, body: '{}' }),
  openProject: (token: string) => json<{ ok: boolean }>('/system/open-project', { method: 'POST', headers: { 'content-type': 'application/json', 'x-insight-token': token }, body: '{}' }),
  captureStatus: () => json<{ ready: boolean; busy: boolean; max_bytes: number; message: string; token: string }>('/capture/status'),
  transcribe: (file: File, token: string) => json<{ id: string; state: string }>('/capture/transcribe', { method: 'POST', headers: { 'content-type': 'application/octet-stream', 'x-insight-token': token }, body: file }),
  captureJob: (id: string) => json<{ id: string; state: string; message?: string; result?: { text?: string; language?: string; duration?: number } }>(`/capture/jobs/${id}`),
}
