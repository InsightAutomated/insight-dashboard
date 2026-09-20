import { handleOpenAIRequest } from '../../gateway/openai.mjs'

export async function handler(event) {
  return handleOpenAIRequest(
    { method: event.httpMethod, headers: event.headers, body: event.body ?? '' },
    {
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL,
      requireAuth: true,
      requireApprovedOwner: true,
      supabaseUrl: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
      supabaseAnonKey: process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY,
    },
  )
}

