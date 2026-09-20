import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const migrationUrl = new URL('../supabase/migrations/202609150001_authoritative_workspace.sql', import.meta.url)

test('authoritative migration contains protected head, history, receipt, CAS, and idempotency contracts', async () => {
  const sql = await readFile(migrationUrl, 'utf8')
  for (const fragment of [
    'create table public.workspace_heads',
    'create table public.workspace_versions',
    'create table public.workspace_mutation_receipts',
    'create table public.approved_workspace_owners',
    'alter table public.workspace_heads enable row level security',
    'auth.uid() = owner_id',
    'create or replace function public.commit_workspace',
    'revision = p_expected_revision',
    'operation_id = p_operation_id',
    "return jsonb_build_object('status', 'conflict'",
    'revoke all on public.approved_workspace_owners',
    'grant execute on function public.commit_workspace',
  ]) assert.ok(sql.toLowerCase().includes(fragment.toLowerCase()), `missing SQL contract: ${fragment}`)
  assert.doesNotMatch(sql, /service_role|secret_key|password\s*=/i)
})

test('hosted redirects route APIs before the SPA fallback', async () => {
  const redirects = await readFile(new URL('../public/_redirects', import.meta.url), 'utf8')
  const lines = redirects.split(/\r?\n/).filter(Boolean)
  assert.match(lines[0], /^\/api\/openai /)
  assert.match(lines[1], /^\/api\/insight\/\* /)
  assert.match(lines.at(-1), /^\/\* \/index\.html 200/)
})

test('hosted local-only endpoint returns JSON instead of SPA HTML', async () => {
  const { handler } = await import('../netlify/functions/local-unavailable.mjs')
  const response = await handler()
  assert.equal(response.statusCode, 404)
  assert.match(response.headers['content-type'], /application\/json/)
  assert.match(JSON.parse(response.body).message, /Windows host/)
})

test('the development gateway proxy remains loopback-only', async () => {
  const vite = await readFile(new URL('../vite.config.ts', import.meta.url), 'utf8')
  assert.match(vite, /127\.0\.0\.1/)
  assert.match(vite, /::1/)
  assert.match(vite, /statusCode = 403/)
})
