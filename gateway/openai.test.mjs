import assert from 'node:assert/strict'
import test from 'node:test'
import { handleOpenAIRequest } from './openai.mjs'

test('rejects requests when the server key is missing', async () => {
  const response = await handleOpenAIRequest({ method: 'POST', body: JSON.stringify({ input: 'Hello' }) }, {})
  assert.equal(response.statusCode, 503)
  assert.match(JSON.parse(response.body).error, /server/)
})

test('keeps the key server-side and returns only useful response fields', async () => {
  let request
  const fetchImpl = async (url, init) => {
    request = { url, init }
    return new Response(JSON.stringify({
      id: 'resp_test',
      model: 'test-model',
      output: [{ type: 'message', content: [{ type: 'output_text', text: 'Safe answer' }] }],
      usage: { total_tokens: 9 },
    }), { status: 200, headers: { 'content-type': 'application/json' } })
  }

  const response = await handleOpenAIRequest(
    { method: 'POST', body: JSON.stringify({ input: 'Hello' }) },
    { apiKey: 'server-secret', model: 'test-model' },
    fetchImpl,
  )

  assert.equal(response.statusCode, 200)
  assert.equal(request.url, 'https://api.openai.com/v1/responses')
  assert.equal(request.init.headers.authorization, 'Bearer server-secret')
  assert.equal(JSON.parse(response.body).text, 'Safe answer')
  assert.equal(response.body.includes('server-secret'), false)
})

test('requires a valid Supabase session when authentication is enabled', async () => {
  const response = await handleOpenAIRequest(
    { method: 'POST', body: JSON.stringify({ input: 'Hello' }) },
    { apiKey: 'server-secret', requireAuth: true, supabaseUrl: 'https://example.supabase.co', supabaseAnonKey: 'anon' },
  )
  assert.equal(response.statusCode, 401)
})

test('denies authenticated but unapproved accounts before paid API use', async () => {
  const calls = []
  const response = await handleOpenAIRequest(
    { method: 'POST', headers: { authorization: 'Bearer user-token' }, body: JSON.stringify({ input: 'Hello' }) },
    { apiKey: 'server-secret', requireAuth: true, requireApprovedOwner: true, supabaseUrl: 'https://example.supabase.co', supabaseAnonKey: 'anon' },
    async (url) => {
      calls.push(url)
      if (url.endsWith('/auth/v1/user')) return new Response(JSON.stringify({ id: 'user-a' }), { status: 200, headers: { 'content-type': 'application/json' } })
      if (url.endsWith('/rest/v1/rpc/is_approved_workspace_owner')) return new Response('false', { status: 200, headers: { 'content-type': 'application/json' } })
      throw new Error('Paid API must not be called')
    },
  )
  assert.equal(response.statusCode, 403)
  assert.equal(calls.some((url) => url.includes('api.openai.com')), false)
})

