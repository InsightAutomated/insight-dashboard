export type RuntimeMode =
  | { mode: 'cloud' }
  | { mode: 'local-development' }
  | { mode: 'configuration-error'; message: string }

export function resolveRuntimeMode(input: {
  production: boolean
  supabaseUrl?: string
  supabaseAnonKey?: string
  localOnly?: string
}): RuntimeMode {
  const hasUrl = Boolean(input.supabaseUrl?.trim())
  const hasKey = Boolean(input.supabaseAnonKey?.trim())
  if (hasUrl && hasKey) return { mode: 'cloud' }
  if (hasUrl !== hasKey) return { mode: 'configuration-error', message: 'Insight OS cloud configuration is incomplete.' }
  if (!input.production && input.localOnly === 'true') return { mode: 'local-development' }
  return {
    mode: 'configuration-error',
    message: input.production
      ? 'Insight OS is unavailable because authenticated cloud storage is not configured.'
      : 'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, or explicitly set VITE_INSIGHT_LOCAL_ONLY=true for local development.',
  }
}
