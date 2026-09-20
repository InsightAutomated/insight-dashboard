import { describe, expect, it, vi } from 'vitest'
import type { GatewayStatus, UsageSummary } from '../../shared/ai/insightGateway'
import { runDiagnosticRefresh } from './diagnosticRefresh'

const status = (checked_at: string, external = 'Blocked') => ({ checked_at, external } as GatewayStatus)
const usage = { calls: {}, ratio: {}, tokens: {}, estimated_cost: {}, budget: {}, recent: [] } as unknown as UsageSummary

describe('diagnostic refresh state', () => {
  it('awaits sequential runs and replaces the previous result and timestamp', async () => {
    const results = [status('2026-09-11T10:00:00Z'), status('2026-09-11T10:01:00Z')]
    let current = status('2026-09-11T09:59:00Z')
    const loading: boolean[] = []
    const loadStatus = vi.fn(async () => results.shift()!)
    const dependencies = { loadStatus, loadUsage: async () => usage, setLoading: (value: boolean) => loading.push(value), setResult: (next: GatewayStatus) => { current = next }, setError: vi.fn() }
    await runDiagnosticRefresh(dependencies)
    await runDiagnosticRefresh(dependencies)
    expect(loadStatus).toHaveBeenCalledTimes(2)
    expect(current.checked_at).toBe('2026-09-11T10:01:00Z')
    expect(loading).toEqual([true, false, true, false])
  })

  it('surfaces backend failures and restores the button state', async () => {
    const errors: string[] = []
    const loading: boolean[] = []
    const ok = await runDiagnosticRefresh({ loadStatus: async () => { throw new Error('Gateway unavailable') }, loadUsage: async () => usage, setLoading: (value) => loading.push(value), setResult: vi.fn(), setError: (message) => errors.push(message) })
    expect(ok).toBe(false)
    expect(errors.at(-1)).toBe('Gateway unavailable')
    expect(loading).toEqual([true, false])
  })

  it('replaces a blocked network result after the mocked network changes', async () => {
    const networks = [status('2026-09-11T10:00:00Z', 'Proxy/network policy blocked request'), status('2026-09-11T10:02:00Z', 'Healthy')]
    let displayed = networks[0]
    const dependencies = { loadStatus: async () => networks.shift()!, loadUsage: async () => usage, setLoading: vi.fn(), setResult: (next: GatewayStatus) => { displayed = next }, setError: vi.fn() }
    await runDiagnosticRefresh(dependencies)
    expect(displayed.external).toContain('blocked')
    await runDiagnosticRefresh(dependencies)
    expect(displayed.external).toBe('Healthy')
    expect(displayed.checked_at).toBe('2026-09-11T10:02:00Z')
  })
})
