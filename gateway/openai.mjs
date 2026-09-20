const DEFAULT_MODEL = 'gpt-5.4-mini'
const MAX_BODY_BYTES = 24_000
const MAX_INPUT_CHARACTERS = 8_000
const MAX_INSTRUCTIONS_CHARACTERS = 4_000

function json(statusCode, payload) {
  return {
    statusCode,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
    body: JSON.stringify(payload),
  }
}

function header(headers, name) {
  const target = name.toLowerCase()
  if (headers instanceof Headers) return headers.get(name) ?? ''
  const entry = Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === target)
  return typeof entry?.[1] === 'string' ? entry[1] : ''
}

function outputText(response) {
  if (typeof response?.output_text === 'string' && response.output_text.trim()) return response.output_text.trim()
  if (!Array.isArray(response?.output)) return ''
  return response.output
    .flatMap((item) => Array.isArray(item?.content) ? item.content : [])
    .filter((item) => item?.type === 'output_text' && typeof item.text === 'string')
    .map((item) => item.text)
    .join('\n')
    .trim()
}

async function verifySupabaseUser(request, config, fetchImpl) {
  if (!config.requireAuth) return null
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    return json(503, { error: 'AI access is not configured for authenticated users.' })
  }

  const authorization = header(request.headers, 'authorization')
  if (!authorization.toLowerCase().startsWith('bearer ')) {
    return json(401, { error: 'Sign in before using the AI assistant.' })
  }

  try {
    const response = await fetchImpl(`${config.supabaseUrl.replace(/\/$/, '')}/auth/v1/user`, {
      headers: { apikey: config.supabaseAnonKey, authorization },
    })
    if (!response.ok) return json(401, { error: 'Your sign-in session is no longer valid.' })
    if (config.requireApprovedOwner) {
      const authorizationResponse = await fetchImpl(`${config.supabaseUrl.replace(/\/$/, '')}/rest/v1/rpc/is_approved_workspace_owner`, {
        method: 'POST',
        headers: { apikey: config.supabaseAnonKey, authorization, 'content-type': 'application/json' },
        body: '{}',
      })
      if (!authorizationResponse.ok) return json(503, { error: 'Owner authorization could not be verified.' })
      const approved = await authorizationResponse.json().catch(() => false)
      if (approved !== true) return json(403, { error: 'This account is not approved to use hosted Insight OS services.' })
    }
  } catch {
    return json(503, { error: 'Sign-in could not be verified. Please try again.' })
  }
  return null
}

export async function handleOpenAIRequest(request, config, fetchImpl = fetch) {
  if ((request.method ?? 'GET').toUpperCase() !== 'POST') {
    return json(405, { error: 'Use POST for this endpoint.' })
  }

  const rawBody = request.body ?? ''
  if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
    return json(413, { error: 'The request is too large.' })
  }

  let body
  try {
    body = JSON.parse(rawBody)
  } catch {
    return json(400, { error: 'The request body must be valid JSON.' })
  }

  const input = typeof body?.input === 'string' ? body.input.trim() : ''
  const instructions = typeof body?.instructions === 'string' ? body.instructions.trim() : ''
  if (!input) return json(400, { error: 'Enter a message for the AI assistant.' })
  if (input.length > MAX_INPUT_CHARACTERS) return json(400, { error: 'The message is too long.' })
  if (instructions.length > MAX_INSTRUCTIONS_CHARACTERS) return json(400, { error: 'The instructions are too long.' })

  const authError = await verifySupabaseUser(request, config, fetchImpl)
  if (authError) return authError
  if (!config.apiKey) return json(503, { error: 'The OpenAI API key has not been configured on the server.' })

  let response
  try {
    response = await fetchImpl('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: config.model || DEFAULT_MODEL,
        input,
        ...(instructions ? { instructions } : {}),
        max_output_tokens: 1_200,
        store: false,
      }),
    })
  } catch {
    return json(502, { error: 'The OpenAI service could not be reached.' })
  }

  let payload
  try {
    payload = await response.json()
  } catch {
    return json(502, { error: 'The OpenAI service returned an unreadable response.' })
  }

  if (!response.ok) {
    const message = typeof payload?.error?.message === 'string' ? payload.error.message : 'The OpenAI request failed.'
    return json(response.status >= 500 ? 502 : response.status, { error: message })
  }

  const text = outputText(payload)
  if (!text) return json(502, { error: 'The OpenAI response did not contain any text.' })

  return json(200, {
    text,
    responseId: payload.id,
    model: payload.model,
    usage: payload.usage,
  })
}

