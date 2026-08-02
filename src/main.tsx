import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './app/App.tsx'
import { CloudGate } from './shared/cloud/CloudGate.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CloudGate><App /></CloudGate>
  </StrictMode>,
)
