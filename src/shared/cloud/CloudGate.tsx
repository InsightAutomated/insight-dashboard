import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  createEmptyWorkspaceSnapshot,
  exportLegacyLocalWorkspace,
  hasLegacyLocalWorkspace,
  summarizeWorkspace,
  type WorkspaceSummary,
} from '../workspaceSnapshot'
import { WorkspaceCommitUncertainError, workspaceCoordinator, type WorkspaceLoadResult } from './workspaceCoordinator'
import { createSupabaseWorkspaceTransport, PRIMARY_WORKSPACE_ID } from './workspaceCloud'
import { supabase } from './supabase'

type GateState =
  | { kind: 'loading' }
  | { kind: 'signed-out' }
  | { kind: 'error'; message: string }
  | { kind: 'onboarding'; user: User; summary: WorkspaceSummary | null; legacyError?: string }
  | { kind: 'ready'; user: User; load: WorkspaceLoadResult }

export function CloudGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GateState>({ kind: 'loading' })
  const [message, setMessage] = useState('')
  const [, setCoordinatorVersion] = useState(0)
  const generation = useRef(0)

  useEffect(() => workspaceCoordinator.subscribe(() => setCoordinatorVersion((value) => value + 1)), [])

  useEffect(() => {
    if (!supabase) {
      setState({ kind: 'error', message: 'Authenticated cloud storage is unavailable.' })
      return
    }
    const transport = createSupabaseWorkspaceTransport(supabase)
    const loadUser = async (user: User | null) => {
      const current = ++generation.current
      workspaceCoordinator.detach()
      setMessage('')
      if (!user) {
        setState({ kind: 'signed-out' })
        return
      }
      setState({ kind: 'loading' })
      try {
        const load = await workspaceCoordinator.initialize(user.id, transport)
        if (current !== generation.current) return
        if (load.status === 'missing') {
          let summary: WorkspaceSummary | null = null
          let legacyError: string | undefined
          if (hasLegacyLocalWorkspace()) {
            try { summary = summarizeWorkspace(exportLegacyLocalWorkspace()) }
            catch (error) { legacyError = error instanceof Error ? error.message : 'The local workspace could not be validated.' }
          }
          setState({ kind: 'onboarding', user, summary, legacyError })
        } else {
          setState({ kind: 'ready', user, load })
        }
      } catch (error) {
        if (current === generation.current) setState({ kind: 'error', message: error instanceof Error ? error.message : 'The authoritative workspace could not be loaded.' })
      }
    }
    void supabase.auth.getUser().then(({ data, error }) => {
      if (error) throw error
      return loadUser(data.user)
    }).catch((error) => setState({ kind: 'error', message: error instanceof Error ? error.message : 'Cloud authentication is unavailable.' }))
    const { data } = supabase.auth.onAuthStateChange((_event, session) => { void loadUser(session?.user ?? null) })
    return () => {
      generation.current += 1
      data.subscription.unsubscribe()
      workspaceCoordinator.detach()
    }
  }, [])

  useEffect(() => {
    if (state.kind !== 'ready') return
    let refreshing = false
    const refresh = () => {
      if (document.visibilityState !== 'visible' || refreshing) return
      refreshing = true
      void workspaceCoordinator.refresh()
        .then(() => setMessage(''))
        .catch(() => setMessage('The cloud workspace could not be refreshed. Cached data remains read-only if offline.'))
        .finally(() => { refreshing = false })
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [state.kind])

  if (state.kind === 'loading') return <div className="auth-screen"><p>Opening your private Insight OS workspace…</p></div>
  if (state.kind === 'signed-out') return <Login />
  if (state.kind === 'error') return <main className="auth-screen"><section className="panel auth-card"><h1>Workspace unavailable</h1><p role="alert">{state.message}</p><button className="secondary-button" onClick={() => location.reload()}>Retry</button><button className="secondary-button" onClick={() => supabase?.auth.signOut()}>Sign out</button></section></main>
  if (state.kind === 'onboarding') return <Onboarding state={state} onReady={(load) => setState({ kind: 'ready', user: state.user, load })} />

  const revision = workspaceCoordinator.revision
  const uncertainOperationId = workspaceCoordinator.uncertainOperationIds[0]
  return <>
    <div className="cloud-bar">
      <span>Cloud workspace · revision {revision}</span>
      {state.load.status === 'offline-cache' && <strong>Offline — read only</strong>}
      {workspaceCoordinator.cacheWarning && <small>Cloud save succeeded; this device cache will repair on refresh.</small>}
      {uncertainOperationId && <button className="secondary-button" onClick={() => { setMessage('Checking the original save…'); void workspaceCoordinator.retry(uncertainOperationId).then(() => setMessage('The original save is acknowledged.')).catch((error) => setMessage(error instanceof Error ? error.message : 'The original save could not be checked.')) }}>Retry same save</button>}
      <button onClick={() => { workspaceCoordinator.detach(); void supabase?.auth.signOut() }}>Sign out</button>
      {message && <small>{message}</small>}
    </div>
    {children}
  </>
}

function Onboarding({ state, onReady }: { state: Extract<GateState, { kind: 'onboarding' }>; onReady: (load: Extract<WorkspaceLoadResult, { status: 'ready' }>) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(state.legacyError ?? '')
  const [uncertainOperationId, setUncertainOperationId] = useState<string>()
  const summaryEntries = state.summary ? Object.entries(state.summary) : []

  async function create(source: 'legacy-local' | 'empty') {
    setBusy(true)
    setError('')
    setUncertainOperationId(undefined)
    try {
      const payload = source === 'legacy-local' ? exportLegacyLocalWorkspace() : createEmptyWorkspaceSnapshot()
      const summary = summarizeWorkspace(payload)
      if (source === 'legacy-local') {
        localStorage.setItem(`insight-os.migration-summary.v1.${encodeURIComponent(state.user.id)}.${PRIMARY_WORKSPACE_ID}`, JSON.stringify({ recordedAt: new Date().toISOString(), summary }))
      }
      const head = await workspaceCoordinator.bootstrap(payload, { kind: source === 'legacy-local' ? 'initial-local-migration' : 'explicit-empty-onboarding' })
      onReady({ status: 'ready', head })
    } catch (cause) {
      if (cause instanceof WorkspaceCommitUncertainError) setUncertainOperationId(cause.operationId)
      setError(cause instanceof Error ? cause.message : 'The workspace could not be created. No local data was changed.')
    } finally {
      setBusy(false)
    }
  }

  return <main className="auth-screen"><section className="panel auth-card">
    <p className="eyebrow">AUTHORITATIVE WORKSPACE</p>
    <h1>Choose the first cloud workspace</h1>
    <p>No authoritative workspace exists for this approved account. Nothing will upload until you explicitly choose an option.</p>
    {summaryEntries.length > 0 && <div><h2>Validated local workspace</h2><p>This preview is read-only. Existing local keys and identifiers will be preserved.</p><ul>{summaryEntries.map(([name, count]) => <li key={name}>{name}: {count}</li>)}</ul><button className="primary-button" disabled={busy} onClick={() => void create('legacy-local')}>Migrate this local workspace once</button></div>}
    {!state.summary && !state.legacyError && <p>No legacy local business records were detected.</p>}
    <button className="secondary-button" disabled={busy} onClick={() => { if (confirm('Create an empty authoritative workspace? This does not delete any legacy browser data.')) void create('empty') }}>Start with an empty workspace</button>
    {uncertainOperationId && <button className="primary-button" disabled={busy} onClick={async () => { setBusy(true); try { const head=await workspaceCoordinator.retryBootstrap(uncertainOperationId); onReady({status:'ready',head}) } catch(cause) { setError(cause instanceof Error?cause.message:'The same migration operation could not be checked.') } finally { setBusy(false) } }}>Retry the same migration operation</button>}
    <button className="secondary-button" disabled={busy} onClick={() => supabase?.auth.signOut()}>Sign out</button>
    {error && <p role="alert">{error}</p>}
  </section></main>
}

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return
    const result = await supabase.auth.signInWithPassword({ email, password })
    setMessage(result.error?.message ?? 'Signed in.')
  }
  return <main className="auth-screen"><form className="panel auth-card" onSubmit={submit}><p className="eyebrow">INSIGHT AUTOMATED</p><h1>Sign in to Insight OS</h1><p>Only approved owner accounts can open the shared workspace.</p><label className="field"><span>Email</span><input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label><label className="field"><span>Password</span><input type="password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /></label><button className="primary-button">Sign in</button>{message && <p role="status">{message}</p>}</form></main>
}
