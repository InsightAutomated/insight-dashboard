import { supabase } from '../cloud/supabase'

type AssistantResponse = {
  text: string
  responseId?: string
  model?: string
  usage?: { total_tokens?: number }
}

export async function askOpenAI(input: string, instructions?: string): Promise<AssistantResponse> {
  const session = supabase ? (await supabase.auth.getSession()).data.session : null
  const response = await fetch('/api/openai', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(session?.access_token ? { authorization: `Bearer ${session.access_token}` } : {}),
    },
    body: JSON.stringify({ input, instructions }),
  })

  const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''
  if (!contentType.includes('application/json')) throw new Error('The hosted AI endpoint returned a non-JSON response. Check API routing before retrying.')
  const payload = await response.json().catch(() => null) as AssistantResponse | { error?: string } | null
  if (!response.ok) {
    throw new Error(payload && 'error' in payload && payload.error ? payload.error : 'The AI assistant could not complete the request.')
  }
  if (!payload || !('text' in payload) || typeof payload.text !== 'string') {
    throw new Error('The AI assistant returned an unreadable response.')
  }
  return payload
}

