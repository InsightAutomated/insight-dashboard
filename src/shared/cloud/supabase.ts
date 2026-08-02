import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const isSupabaseConfigured = Boolean(url && anonKey)
export const supabase = isSupabaseConfigured ? createClient(url!, anonKey!, { auth: { persistSession: true, autoRefreshToken: true } }) : null
export const insightStorageKeys = ['insight-os.lead-pipeline.v1', 'insight-os.client-directory.v1', 'insight-os.project-portfolio.v1', 'insight-os.proposal-library.v1', 'insight-os.knowledge-library.v1', 'insight-os.activity-timeline.v1', 'insight-os.tasks.v1', 'insight-os.research.v1']
export function exportLocalWorkspace() { return Object.fromEntries(insightStorageKeys.map((key) => [key, localStorage.getItem(key)]).filter(([, value]) => value !== null)) }
export function importLocalWorkspace(snapshot: Record<string, string>) { for (const key of insightStorageKeys) { const value = snapshot[key]; if (typeof value === 'string') { JSON.parse(value); localStorage.setItem(key, value) } } }
