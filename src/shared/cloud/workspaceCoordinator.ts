import {
  applyAcknowledgedWorkspace,
  bindWorkspaceStorageScope,
  detachWorkspaceStorageScope,
  isAuthoritativeWorkspaceAttached,
  readAcknowledgedWorkspaceCache,
  stageWorkspaceMutation,
} from '../workspaceStorage'
import {
  insightStorageKeys,
  validateAuthoritativeWorkspace,
  type WorkspaceSnapshot,
} from '../workspaceSnapshot'
import {
  PRIMARY_WORKSPACE_ID,
  WORKSPACE_SCHEMA_VERSION,
  type WorkspaceCloudTransport,
  type WorkspaceBootstrapRequest,
  type WorkspaceCommitRequest,
  type WorkspaceHead,
} from './workspaceCloud'

export class WorkspaceConflictError extends Error {
  readonly currentRevision: number | null
  readonly expectedRevision: number
  readonly operationId: string
  readonly candidate: WorkspaceSnapshot
  constructor(
    currentRevision: number | null,
    expectedRevision: number,
    operationId: string,
    candidate: WorkspaceSnapshot,
  ) {
    super('Another device saved this workspace first. The latest workspace was loaded; review and reapply your unsaved change.')
    this.name = 'WorkspaceConflictError'
    this.currentRevision = currentRevision
    this.expectedRevision = expectedRevision
    this.operationId = operationId
    this.candidate = candidate
  }
}

export class WorkspaceOfflineError extends Error {
  constructor() {
    super('The cached workspace is read-only while offline. Your form remains open; reconnect, refresh, and submit again.')
    this.name = 'WorkspaceOfflineError'
  }
}

export class WorkspaceCommitUncertainError extends Error {
  readonly operationId: string
  constructor(operationId: string) {
    super('The server response was lost. Do not recreate the action; retry this same operation after connectivity returns.')
    this.name = 'WorkspaceCommitUncertainError'
    this.operationId = operationId
  }
}

export type WorkspaceLoadResult =
  | { status: 'ready'; head: WorkspaceHead }
  | { status: 'missing' }
  | { status: 'offline-cache'; head: WorkspaceHead }

type PendingOperation<T = unknown> = { request: WorkspaceCommitRequest; result: T }

async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function likelyNetworkFailure(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return (typeof navigator !== 'undefined' && navigator.onLine === false) || /fetch|network|offline|timeout|timed out/i.test(message)
}

export class WorkspaceSaveCoordinator {
  private transport: WorkspaceCloudTransport | null = null
  private ownerId: string | null = null
  private workspaceId = PRIMARY_WORKSPACE_ID
  private head: WorkspaceHead | null = null
  private offline = false
  private lastCacheError: Error | null = null
  private pending = new Map<string, PendingOperation>()
  private pendingBootstrap = new Map<string, WorkspaceBootstrapRequest>()
  private uncertain = new Set<string>()
  private queue: Promise<unknown> = Promise.resolve()
  private channel: BroadcastChannel | null = null
  private storageListener: ((event: StorageEvent) => void) | null = null
  private listeners = new Set<() => void>()

  get revision() { return this.head?.revision ?? null }
  get currentHead() { return this.head }
  get isOfflineReadOnly() { return this.offline }
  get cacheWarning() { return this.lastCacheError }
  get uncertainOperationIds() { return [...this.uncertain] }

  subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  async initialize(ownerId: string, transport: WorkspaceCloudTransport, workspaceId = PRIMARY_WORKSPACE_ID): Promise<WorkspaceLoadResult> {
    this.detach()
    this.transport = transport
    this.ownerId = ownerId
    this.workspaceId = workspaceId
    bindWorkspaceStorageScope(ownerId, workspaceId)
    this.openChannel()
    try {
      const head = await transport.fetchHead(workspaceId)
      if (!head) return { status: 'missing' }
      this.applyHead(head, true)
      return { status: 'ready', head: this.head! }
    } catch (error) {
      if (!likelyNetworkFailure(error)) throw error
      const cached = readAcknowledgedWorkspaceCache(ownerId, workspaceId, insightStorageKeys)
      if (!cached) throw error
      const payload = validateAuthoritativeWorkspace({
        format: 'insight-os-workspace',
        version: 2,
        ...cached.snapshot,
      })
      const head: WorkspaceHead = {
        ownerId,
        workspaceId,
        revision: cached.revision,
        schemaVersion: WORKSPACE_SCHEMA_VERSION,
        payload,
        committedAt: cached.committedAt,
      }
      this.offline = true
      this.applyHead(head, true)
      return { status: 'offline-cache', head }
    }
  }

  detach() {
    this.channel?.close()
    this.channel = null
    if (this.storageListener && typeof window !== 'undefined') window.removeEventListener('storage', this.storageListener)
    this.storageListener = null
    this.transport = null
    this.ownerId = null
    this.head = null
    this.offline = false
    this.lastCacheError = null
    this.pending.clear()
    this.pendingBootstrap.clear()
    this.uncertain.clear()
    this.queue = Promise.resolve()
    detachWorkspaceStorageScope()
    this.notify()
  }

  async bootstrap(payload: WorkspaceSnapshot, metadata: Record<string, unknown>) {
    if (!this.transport || !this.ownerId) throw new Error('Sign in before creating the authoritative workspace.')
    const candidate = validateAuthoritativeWorkspace(payload)
    const operationId = crypto.randomUUID()
    const requestHash = await sha256(JSON.stringify(candidate))
    const request: WorkspaceBootstrapRequest = {
      workspaceId: this.workspaceId,
      operationId,
      schemaVersion: WORKSPACE_SCHEMA_VERSION,
      payload: candidate,
      requestHash,
      metadata,
    }
    this.pendingBootstrap.set(operationId, request)
    return this.sendBootstrap(operationId)
  }

  async retryBootstrap(operationId: string) {
    return this.sendBootstrap(operationId)
  }

  mutate<T>(operation: () => T, metadata: Record<string, unknown> = {}, operationId: string = crypto.randomUUID()): Promise<T> {
    if (!isAuthoritativeWorkspaceAttached()) return Promise.resolve().then(operation)
    const task = async () => {
      if (this.offline) throw new WorkspaceOfflineError()
      if (!this.transport || !this.head) throw new Error('The authoritative workspace has not finished loading.')
      const expectedRevision = this.head.revision
      const staged = stageWorkspaceMutation(this.head.payload, operation)
      const candidate = validateAuthoritativeWorkspace(staged.snapshot)
      const request: WorkspaceCommitRequest = {
        workspaceId: this.workspaceId,
        expectedRevision,
        operationId,
        schemaVersion: WORKSPACE_SCHEMA_VERSION,
        payload: candidate,
        requestHash: await sha256(JSON.stringify(candidate)),
        metadata,
      }
      this.pending.set(operationId, { request, result: staged.result })
      return this.sendPending<T>(operationId)
    }
    const running = this.queue.then(task, task)
    this.queue = running.then(() => undefined, () => undefined)
    return running
  }

  async retry(operationId: string) {
    return this.sendPending(operationId)
  }

  async refresh() {
    if (!this.transport || !this.ownerId) return this.head
    const latest = await this.transport.fetchHead(this.workspaceId)
    if (latest && (!this.head || latest.revision > this.head.revision)) this.applyHead(latest)
    this.offline = false
    return this.head
  }

  private async sendPending<T>(operationId: string): Promise<T> {
    const pending = this.pending.get(operationId) as PendingOperation<T> | undefined
    if (!pending || !this.transport) throw new Error('That pending workspace operation is no longer available.')
    try {
      const response = await this.transport.commit(pending.request)
      if (response.status === 'conflict') {
        const latest = await this.transport.fetchHead(this.workspaceId)
        if (latest) this.applyHead(latest, true)
        this.pending.delete(operationId)
        this.uncertain.delete(operationId)
        this.notify()
        throw new WorkspaceConflictError(response.currentRevision, pending.request.expectedRevision, operationId, pending.request.payload)
      }
      this.applyHead(response.head)
      this.pending.delete(operationId)
      this.uncertain.delete(operationId)
      this.notify()
      this.broadcast()
      return pending.result
    } catch (error) {
      if (error instanceof WorkspaceConflictError) throw error
      if (likelyNetworkFailure(error)) {
        this.uncertain.add(operationId)
        this.notify()
        throw new WorkspaceCommitUncertainError(operationId)
      }
      this.pending.delete(operationId)
      this.uncertain.delete(operationId)
      this.notify()
      throw error
    }
  }

  private async sendBootstrap(operationId: string) {
    const request = this.pendingBootstrap.get(operationId)
    if (!request || !this.transport) throw new Error('That initial workspace operation is no longer available.')
    try {
      const response = await this.transport.bootstrap(request)
      if (response.status === 'conflict') {
        this.pendingBootstrap.delete(operationId)
        this.uncertain.delete(operationId)
        this.notify()
        throw new WorkspaceConflictError(response.currentRevision, 0, operationId, request.payload)
      }
      this.pendingBootstrap.delete(operationId)
      this.uncertain.delete(operationId)
      this.applyHead(response.head, true)
      this.notify()
      this.broadcast()
      return response.head
    } catch (error) {
      if (error instanceof WorkspaceConflictError) throw error
      if (likelyNetworkFailure(error)) {
        this.uncertain.add(operationId)
        this.notify()
        throw new WorkspaceCommitUncertainError(operationId)
      }
      this.pendingBootstrap.delete(operationId)
      this.uncertain.delete(operationId)
      this.notify()
      throw error
    }
  }

  private applyHead(head: WorkspaceHead, force = false) {
    if (!this.ownerId || head.ownerId !== this.ownerId || head.workspaceId !== this.workspaceId) throw new Error('The server returned a workspace owned by another account.')
    if (head.schemaVersion !== WORKSPACE_SCHEMA_VERSION) throw new Error('This workspace schema version is not supported by this Insight OS build.')
    if (!force && this.head && head.revision < this.head.revision) return
    const payload = validateAuthoritativeWorkspace(head.payload)
    this.head = { ...head, payload }
    const { cacheError } = applyAcknowledgedWorkspace(payload, head.revision, head.committedAt)
    this.lastCacheError = cacheError
    this.notify()
  }

  private openChannel() {
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel('insight-os-workspace.v1')
      this.channel.addEventListener('message', (event) => {
        const value = event.data as { ownerId?: unknown; workspaceId?: unknown; revision?: unknown }
        if (value?.ownerId === this.ownerId && value.workspaceId === this.workspaceId && Number(value.revision) > (this.head?.revision ?? 0)) {
          void this.refresh().catch(() => undefined)
        }
      })
    }
    if (typeof window !== 'undefined') {
      this.storageListener = (event) => {
        const expectedSnapshot = `insight-os.ack-cache.v1.${encodeURIComponent(this.ownerId ?? '')}.${encodeURIComponent(this.workspaceId)}.snapshot`
        if (event.key !== expectedSnapshot || !event.newValue) return
        try {
          const cached = JSON.parse(event.newValue) as { revision?: unknown }
          if (Number(cached.revision) > (this.head?.revision ?? 0)) void this.refresh().catch(() => undefined)
        } catch { /* Ignore unrelated or corrupt device cache notices. */ }
      }
      window.addEventListener('storage', this.storageListener)
    }
  }

  private broadcast() {
    if (!this.head) return
    this.channel?.postMessage({ ownerId: this.ownerId, workspaceId: this.workspaceId, revision: this.head.revision })
  }

  private notify() {
    for (const listener of this.listeners) listener()
  }
}

export const workspaceCoordinator = new WorkspaceSaveCoordinator()

export function commitWorkspaceMutation<T>(operation: () => T, metadata: Record<string, unknown> = {}, operationId?: string) {
  return workspaceCoordinator.mutate(operation, metadata, operationId)
}
