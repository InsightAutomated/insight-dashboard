import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './app/App.tsx'
import { runtimeMode } from './shared/cloud/supabase.ts'

const CloudGate = lazy(() => import('./shared/cloud/CloudGate.tsx').then(module => ({ default: module.CloudGate })))
export function Root() {
  if (runtimeMode.mode === 'configuration-error') return <main className="auth-screen"><section className="panel auth-card"><h1>Insight OS configuration required</h1><p role="alert">{runtimeMode.message}</p></section></main>
  return runtimeMode.mode === 'cloud'
    ? <Suspense fallback={<div className="auth-screen"><p>Opening your private Insight OS workspace…</p></div>}><CloudGate><App /></CloudGate></Suspense>
    : <App />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
