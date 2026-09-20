export type GatewayRequest = {
  method?: string
  headers?: Headers | Record<string, string | string[] | undefined>
  body?: string
}

export type GatewayConfig = {
  apiKey?: string
  model?: string
  requireAuth?: boolean
  requireApprovedOwner?: boolean
  supabaseUrl?: string
  supabaseAnonKey?: string
}

export type GatewayResponse = {
  statusCode: number
  headers: Record<string, string>
  body: string
}

export function handleOpenAIRequest(
  request: GatewayRequest,
  config: GatewayConfig,
  fetchImpl?: typeof fetch,
): Promise<GatewayResponse>

