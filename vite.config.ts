import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { request as httpRequest } from 'node:http'
import { handleOpenAIRequest } from './gateway/openai.mjs'

function localOpenAIGateway(mode: string): Plugin {
  const env = loadEnv(mode, process.cwd(), '')
  const loopback = (address = '') => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address)
  const rejectRemote = (address: string | undefined, response: import('node:http').ServerResponse) => {
    if (loopback(address)) return false
    response.statusCode = 403
    response.setHeader('content-type', 'application/json; charset=utf-8')
    response.setHeader('cache-control', 'no-store')
    response.end(JSON.stringify({ error: 'The private Insight gateway accepts requests only from this computer.' }))
    return true
  }
  return {
    name: 'local-openai-gateway',
    configureServer(server) {
      server.middlewares.use('/insight-health', (request, response) => {
        if (rejectRemote(request.socket.remoteAddress, response)) return
        response.setHeader('content-type', 'application/json')
        response.setHeader('cache-control', 'no-store')
        response.end(JSON.stringify({ ok: true, service: 'insight-dashboard', version: '0.3.1', build: 'insight-os-dashboard-2026-09-15.1', project: process.cwd(), capabilities: ['revenue-workflow.v1', 'workspace-backup.v2', 'gateway-proxy.v1'] }))
      })
      server.middlewares.use('/api/openai', async (request, response) => {
        const remoteAddress = request.socket.remoteAddress ?? ''
        if (rejectRemote(remoteAddress, response)) return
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
      server.middlewares.use('/api/insight', (request, response) => {
        if (rejectRemote(request.socket.remoteAddress, response)) return
        const path = request.url || '/'
        const headers = { ...request.headers, host: '127.0.0.1:8787' }
        delete headers.origin
        const proxy = httpRequest({ hostname: '127.0.0.1', port: 8787, path, method: request.method, headers }, (upstream) => {
          response.statusCode = upstream.statusCode || 502
          for (const [name, value] of Object.entries(upstream.headers)) if (value !== undefined) response.setHeader(name, value)
          upstream.pipe(response)
        })
        proxy.on('error', () => {
          if (!response.headersSent) {
            response.statusCode = 503
            response.setHeader('content-type', 'application/json; charset=utf-8')
          }
          response.end(JSON.stringify({ ok: false, message: 'The Insight gateway is unavailable. Reopen Insight OS from the desktop shortcut.' }))
        })
        request.pipe(proxy)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), localOpenAIGateway(mode)],
  cacheDir: '.vite-cache',
  build: {
    modulePreload: {
      resolveDependencies(_filename, dependencies, context) {
        return context.hostType === 'html' ? dependencies.filter(dependency => !dependency.includes('/supabase-')) : dependencies
      },
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@supabase/')) return 'supabase'
        },
      },
    },
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
}))
