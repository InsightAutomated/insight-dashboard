import type { FireServiceLibrary } from './fireService.types'

export async function loadFireServiceLibrary(): Promise<FireServiceLibrary> {
  const response = await fetch('/api/insight/v1/fire-service/library', { cache: 'no-store' })
  const payload = await response.json().catch(() => null) as FireServiceLibrary | { message?: string } | null
  if (!response.ok || !payload || !('requirements' in payload)) {
    const message = payload && 'message' in payload ? payload.message : ''
    throw new Error(message || 'The Fire Service compliance library is unavailable. Start or restart the local Insight service.')
  }
  return payload
}
