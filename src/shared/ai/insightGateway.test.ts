import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { insightGateway } from './insightGateway'

beforeEach(() => vi.stubGlobal('location', { hostname: '127.0.0.1' }))
afterEach(() => vi.unstubAllGlobals())

describe('Insight gateway diagnostic request', () => {
  it('uses a unique uncached request for every manual refresh', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify({ checked_at: new Date().toISOString() }), { status: 200, headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)
    await insightGateway.status(true)
    await insightGateway.status(true)
    const [firstUrl, firstInit] = fetchMock.mock.calls[0]
    const [secondUrl, secondInit] = fetchMock.mock.calls[1]
    expect(firstUrl).toContain('/status?refresh=1&request_id=')
    expect(secondUrl).not.toBe(firstUrl)
    expect(firstInit).toMatchObject({ cache: 'no-store', headers: { 'cache-control': 'no-cache', pragma: 'no-cache' } })
    expect(secondInit).toMatchObject({ cache: 'no-store' })
  })

  it('posts the protected OpenAI test request once', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify({ ok: true, status: 'success' }), { status: 200, headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)
    await insightGateway.testOpenAI('test-utility-token')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0]).toEqual([
      '/api/insight/system/test-openai',
      { method: 'POST', headers: { 'content-type': 'application/json', 'x-insight-token': 'test-utility-token' }, body: '{}', cache: 'no-store' },
    ])
  })

  it('explains when the running gateway does not have the OpenAI test endpoint', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: false, message: 'Not found' }), { status: 404, headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(insightGateway.testOpenAI('test-utility-token')).rejects.toThrow(
      'Test endpoint not available — gateway may need to be restarted.',
    )
  })

  it('represents the private Windows gateway as unavailable on a hosted origin', async () => {
    vi.stubGlobal('location', { hostname: 'insight.example.com' })
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(insightGateway.status()).rejects.toThrow(/only on the Windows computer/)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('never interprets a successful SPA HTML response as gateway JSON', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<!doctype html><title>Insight OS</title>', { status: 200, headers: { 'content-type': 'text/html' } })))
    await expect(insightGateway.status()).rejects.toThrow(/non-JSON response/)
  })
})
