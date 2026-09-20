import type { SupabaseClient } from '@supabase/supabase-js'
import type { WorkspaceSnapshot } from '../workspaceSnapshot'

export const PRIMARY_WORKSPACE_ID = 'primary'
export const WORKSPACE_SCHEMA_VERSION = 2

export type WorkspaceHead = {
  ownerId: string
  workspaceId: string
  revision: number
  schemaVersion: number
  payload: WorkspaceSnapshot
  committedAt: string
  operationId?: string
  idempotent?: boolean
}

export type WorkspaceConflict = {
  status: 'conflict'
  currentRevision: number | null
  committedAt?: string
}

export type WorkspaceCommitResponse = { status: 'ok'; head: WorkspaceHead } | WorkspaceConflict

export type WorkspaceCommitRequest = {
  workspaceId: string
  expectedRevision: number
  operationId: string
  schemaVersion: number
  payload: WorkspaceSnapshot
  requestHash: string
  metadata?: Record<string, unknown>
}

export type WorkspaceBootstrapRequest = Omit<WorkspaceCommitRequest, 'expectedRevision'>

export interface WorkspaceCloudTransport {
  fetchHead(workspaceId: string): Promise<WorkspaceHead | null>
  commit(request: WorkspaceCommitRequest): Promise<WorkspaceCommitResponse>
  bootstrap(request: WorkspaceBootstrapRequest): Promise<WorkspaceCommitResponse>
}

function object(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function parseResponse(value: unknown): WorkspaceCommitResponse {
  if (!object(value)) throw new Error('The workspace service returned an unreadable response.')
  if (value.status === 'conflict') {
    const revision = value.currentRevision
    if (revision !== null && (!Number.isSafeInteger(revision) || Number(revision) < 1)) throw new Error('The workspace conflict response is invalid.')
    return { status: 'conflict', currentRevision: revision as number | null, committedAt: typeof value.committedAt === 'string' ? value.committedAt : undefined }
  }
  if (value.status !== 'ok' || !object(value.head)) throw new Error('The workspace service returned an unreadable response.')
  return { status: 'ok', head: parseHead(value.head) }
}

function parseHead(value: unknown): WorkspaceHead {
  if (!object(value)) throw new Error('The workspace head is invalid.')
  if (
    typeof value.ownerId !== 'string' ||
    typeof value.workspaceId !== 'string' ||
    !Number.isSafeInteger(value.revision) || Number(value.revision) < 1 ||
    !Number.isSafeInteger(value.schemaVersion) || Number(value.schemaVersion) < 1 ||
    typeof value.committedAt !== 'string' ||
    !object(value.payload)
  ) throw new Error('The workspace head is invalid.')
  return value as unknown as WorkspaceHead
}

function unwrapRpc(data: unknown) {
  if (Array.isArray(data)) return data[0] ?? null
  return data
}

export function createSupabaseWorkspaceTransport(client: SupabaseClient): WorkspaceCloudTransport {
  return {
    async fetchHead(workspaceId) {
      const { data, error } = await client.rpc('get_workspace_head', { p_workspace_id: workspaceId })
      if (error) throw new Error(error.message)
      const value = unwrapRpc(data)
      return value === null ? null : parseHead(value)
    },
    async commit(request) {
      const { data, error } = await client.rpc('commit_workspace', {
        p_workspace_id: request.workspaceId,
        p_expected_revision: request.expectedRevision,
        p_operation_id: request.operationId,
        p_schema_version: request.schemaVersion,
        p_payload: request.payload,
        p_request_hash: request.requestHash,
        p_metadata: request.metadata ?? {},
      })
      if (error) throw new Error(error.message)
      return parseResponse(unwrapRpc(data))
    },
    async bootstrap(request) {
      const { data, error } = await client.rpc('initialize_workspace', {
        p_workspace_id: request.workspaceId,
        p_operation_id: request.operationId,
        p_schema_version: request.schemaVersion,
        p_payload: request.payload,
        p_request_hash: request.requestHash,
        p_metadata: request.metadata ?? {},
      })
      if (error) throw new Error(error.message)
      return parseResponse(unwrapRpc(data))
    },
  }
}
