import { createClient } from '@supabase/supabase-js'
import { resolveRuntimeMode } from './runtimeMode'
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const runtimeMode = resolveRuntimeMode({
  production: import.meta.env.PROD,
  supabaseUrl: url,
  supabaseAnonKey: anonKey,
  localOnly: import.meta.env.VITE_INSIGHT_LOCAL_ONLY,
})
export const isSupabaseConfigured = runtimeMode.mode === 'cloud'
export const supabase = isSupabaseConfigured ? createClient(url!, anonKey!, { auth: { persistSession: true, autoRefreshToken: true } }) : null
export { insightStorageKeys, exportLocalWorkspace, importLocalWorkspace } from '../workspaceSnapshot'
