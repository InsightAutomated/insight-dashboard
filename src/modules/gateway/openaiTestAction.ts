import type { OpenAITestResult } from '../../shared/ai/insightGateway'

type OpenAITestDependencies = {
  request: () => Promise<OpenAITestResult>
  setLoading: (loading: boolean) => void
  setResult: (result: OpenAITestResult) => void
  setError: (message: string) => void
}

export async function runOpenAITestAction({ request, setLoading, setResult, setError }: OpenAITestDependencies) {
  setLoading(true)
  setError('')
  try {
    const result = await request()
    setResult(result)
    return true
  } catch (caught) {
    setError(caught instanceof Error ? caught.message : 'The OpenAI test could not run.')
    return false
  } finally {
    setLoading(false)
  }
}
