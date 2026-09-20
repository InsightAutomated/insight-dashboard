import type { GatewayStatus, UsageSummary } from '../../shared/ai/insightGateway'

type RefreshDependencies = {
  loadStatus: () => Promise<GatewayStatus>
  loadUsage: () => Promise<UsageSummary>
  setLoading: (loading: boolean) => void
  setResult: (status: GatewayStatus, usage: UsageSummary) => void
  setError: (message: string) => void
}

export async function runDiagnosticRefresh({ loadStatus, loadUsage, setLoading, setResult, setError }: RefreshDependencies) {
  setLoading(true)
  setError('')
  try {
    const [status, usage] = await Promise.all([loadStatus(), loadUsage()])
    setResult(status, usage)
    return true
  } catch (caught) {
    setError(caught instanceof Error ? caught.message : 'System status is unavailable.')
    return false
  } finally {
    setLoading(false)
  }
}
