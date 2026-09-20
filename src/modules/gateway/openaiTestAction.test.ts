import { describe, expect, it, vi } from 'vitest'
import type { OpenAITestResult } from '../../shared/ai/insightGateway'
import { runOpenAITestAction } from './openaiTestAction'

const result = { ok: true, status: 'success', response: 'INSIGHT_OPENAI_TEST_OK' } as OpenAITestResult

describe('OpenAI test action', () => {
  it('shows loading until the request is awaited and stores the result', async () => {
    let resolveRequest!: (value: OpenAITestResult) => void
    const request = vi.fn(() => new Promise<OpenAITestResult>((resolve) => { resolveRequest = resolve }))
    const loading: boolean[] = []
    let displayed: OpenAITestResult | null = null
    const pending = runOpenAITestAction({ request, setLoading: (value) => loading.push(value), setResult: (value) => { displayed = value }, setError: vi.fn() })
    expect(loading).toEqual([true])
    expect(displayed).toBeNull()
    resolveRequest(result)
    await pending
    expect(request).toHaveBeenCalledTimes(1)
    expect(displayed).toBe(result)
    expect(loading).toEqual([true, false])
  })

  it('surfaces request failures and always clears loading', async () => {
    const errors: string[] = []
    const loading: boolean[] = []
    const ok = await runOpenAITestAction({ request: async () => { throw new Error('Gateway unavailable') }, setLoading: (value) => loading.push(value), setResult: vi.fn(), setError: (message) => errors.push(message) })
    expect(ok).toBe(false)
    expect(errors.at(-1)).toBe('Gateway unavailable')
    expect(loading).toEqual([true, false])
  })
})
