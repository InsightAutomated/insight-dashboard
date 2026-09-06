import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { handleOpenAIRequest } from './gateway/openai.mjs'

function localOpenAIGateway(mode: string): Plugin {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    name: 'local-openai-gateway',
    configureServer(server) {
      server.middlewares.use('/api/openai', async (request, response) => {
        const remoteAddress = request.socket.remoteAddress ?? ''
        if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remoteAddress)) {
          response.statusCode = 403
          response.setHeader('content-type', 'application/json; charset=utf-8')
          response.setHeader('cache-control', 'no-store')
          response.end(JSON.stringify({ error: 'The local AI gateway accepts requests only from this computer.' }))
          return
        }
        const chunks: Buffer[] = []
        for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
        const result = await handleOpenAIRequest(
          { method: request.method, headers: request.headers, body: Buffer.concat(chunks).toString('utf8') },
          { apiKey: env.OPENAI_API_KEY, model: env.OPENAI_MODEL, requireAuth: false },
        )
        response.statusCode = result.statusCode
        for (const [name, value] of Object.entries(result.headers)) response.setHeader(name, value)
        response.end(result.body)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), localOpenAIGateway(mode)],
  cacheDir: '.vite-cache',
  test: {
    include: ['src/**/*.test.ts'],
  },
}))
