// Local-only mode keeps the existing synchronous journaled storage behavior.
// Cloud mode binds these logical keys to an authenticated owner/workspace cache.
// Business writes in cloud mode are allowed only inside stageWorkspaceMutation;
// the resulting candidate is published after the server acknowledges it.
const JOURNAL = 'insight-os.pending-transaction.v1'
const LOCK = 'insight-os.transaction-lock.v1'
const LOCK_TIMEOUT_MS = 15_000
const CACHE_PREFIX = 'insight-os.ack-cache.v1'

type JournalEntry = [string, string | null]
type LockRecord = { owner: string; acquiredAt: number }
type WorkspaceScope = { ownerId: string; workspaceId: string; authoritative: boolean }
type SnapshotLike = { exportedAt: string; sections: Record<string, string | null> }

let staged: Map<string, string | null> | null = null
let lockOwner: string | null = null
let scope: WorkspaceScope | null = null
let acknowledged = new Map<string, string | null>()

export class WorkspaceBusyError extends Error {
  constructor() {
    super('Another Insight OS tab is saving workspace data. Wait a moment and try again.')
    this.name = 'WorkspaceBusyError'
  }
}

export class AuthoritativeMutationRequiredError extends Error {
  constructor() {
    super('This workspace is cloud-authoritative. Save through the workspace coordinator.')
    this.name = 'AuthoritativeMutationRequiredError'
  }
}

function cacheNamespace(target = scope) {
  if (!target) throw new Error('No authenticated workspace cache is attached.')
  return `${CACHE_PREFIX}.${encodeURIComponent(target.ownerId)}.${encodeURIComponent(target.workspaceId)}`
}

function cacheKey(key: string, target = scope) {
  return `${cacheNamespace(target)}.${key}`
}

function cacheHeadKey(target = scope) {
  return `${cacheNamespace(target)}.head`
}

function cacheSnapshotKey(target = scope) {
  return `${cacheNamespace(target)}.snapshot`
}

function readLock(): LockRecord | null {
  const raw = window.localStorage.getItem(LOCK)
  if (!raw) return null
  try {
    const lock = JSON.parse(raw) as LockRecord
    return typeof lock.owner === 'string' && Number.isFinite(lock.acquiredAt) ? lock : null
  } catch {
    return null
  }
}

function activeForeignLock() {
  const lock = readLock()
  return lock && lock.owner !== lockOwner && Date.now() - lock.acquiredAt < LOCK_TIMEOUT_MS
}

function clearStaleLock() {
  const lock = readLock()
  if (!lock || Date.now() - lock.acquiredAt >= LOCK_TIMEOUT_MS) window.localStorage.removeItem(LOCK)
}

function recover() {
  if (activeForeignLock()) throw new WorkspaceBusyError()
  const raw = window.localStorage.getItem(JOURNAL)
  if (!raw) {
    clearStaleLock()
    return
  }
  let entries: JournalEntry[]
  try {
    entries = JSON.parse(raw) as JournalEntry[]
  } catch {
    throw new Error('Workspace recovery journal is invalid. Preserve browser data and restore a backup.')
  }
  if (
    !Array.isArray(entries) ||
    entries.some(
      (entry) =>
        !Array.isArray(entry) ||
        entry.length !== 2 ||
        typeof entry[0] !== 'string' ||
        !entry[0].startsWith('insight-os.') ||
        [JOURNAL, LOCK].includes(entry[0]) ||
        (entry[1] !== null && typeof entry[1] !== 'string'),
    )
  ) {
    throw new Error('Workspace recovery journal is invalid. Preserve browser data and restore a backup.')
  }
  for (const [key, value] of entries) {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  }
  window.localStorage.removeItem(JOURNAL)
  clearStaleLock()
}

function acquireLock() {
  const existing = readLock()
  if (existing && Date.now() - existing.acquiredAt < LOCK_TIMEOUT_MS) throw new WorkspaceBusyError()
  const owner = crypto.randomUUID()
  window.localStorage.setItem(LOCK, JSON.stringify({ owner, acquiredAt: Date.now() }))
  if (readLock()?.owner !== owner) throw new WorkspaceBusyError()
  lockOwner = owner
  return owner
}

function assertLock(owner: string) {
  if (readLock()?.owner !== owner) throw new WorkspaceBusyError()
}

function releaseLock(owner: string) {
  if (readLock()?.owner === owner) window.localStorage.removeItem(LOCK)
  if (lockOwner === owner) lockOwner = null
}

export const workspaceStorage = {
  getItem(key: string): string | null {
    if (staged?.has(key)) return staged.get(key)!
    if (scope) {
      if (acknowledged.has(key)) return acknowledged.get(key)!
      return window.localStorage.getItem(cacheKey(key))
    }
    recover()
    return window.localStorage.getItem(key)
  },
  setItem(key: string, value: string) {
    if (staged) {
      staged.set(key, value)
      return
    }
    if (scope?.authoritative) throw new AuthoritativeMutationRequiredError()
    workspaceTransaction(() => workspaceStorage.setItem(key, value))
  },
  removeItem(key: string) {
    if (staged) {
      staged.set(key, null)
      return
    }
    if (scope?.authoritative) throw new AuthoritativeMutationRequiredError()
    workspaceTransaction(() => workspaceStorage.removeItem(key))
  },
}

export function bindWorkspaceStorageScope(ownerId: string, workspaceId = 'primary') {
  staged = null
  acknowledged = new Map()
  scope = { ownerId, workspaceId, authoritative: true }
}

export function detachWorkspaceStorageScope() {
  staged = null
  acknowledged = new Map()
  scope = null
}

export function isAuthoritativeWorkspaceAttached() {
  return Boolean(scope?.authoritative)
}

export function getAttachedWorkspaceIdentity() {
  return scope ? { ownerId: scope.ownerId, workspaceId: scope.workspaceId } : null
}

export function readLegacyStorageItem(key: string) {
  return window.localStorage.getItem(key)
}

export function readAcknowledgedWorkspaceCache(
  ownerId: string,
  workspaceId: string,
  keys: readonly string[],
): { revision: number; committedAt: string; snapshot: SnapshotLike } | null {
  const target = { ownerId, workspaceId, authoritative: true }
  try {
    const snapshotRaw = window.localStorage.getItem(cacheSnapshotKey(target))
    if (snapshotRaw) {
      const envelope = JSON.parse(snapshotRaw) as { revision?: unknown; committedAt?: unknown; snapshot?: SnapshotLike }
      if (
        Number.isSafeInteger(envelope.revision) && (envelope.revision as number) >= 1 &&
        typeof envelope.committedAt === 'string' &&
        envelope.snapshot && typeof envelope.snapshot.exportedAt === 'string' &&
        keys.every((key) => typeof envelope.snapshot!.sections?.[key] === 'string')
      ) return { revision: envelope.revision as number, committedAt: envelope.committedAt, snapshot: envelope.snapshot }
    }
    // Compatibility with an early Phase-1 cache shape. New writes use the
    // single snapshot envelope above so partial section writes cannot be read.
    const headRaw = window.localStorage.getItem(cacheHeadKey(target))
    if (!headRaw) return null
    const head = JSON.parse(headRaw) as { revision?: unknown; committedAt?: unknown; exportedAt?: unknown }
    if (!Number.isSafeInteger(head.revision) || (head.revision as number) < 1 || typeof head.committedAt !== 'string' || typeof head.exportedAt !== 'string') return null
    const sections = Object.fromEntries(keys.map((key) => [key, window.localStorage.getItem(cacheKey(key, target))]))
    if (Object.values(sections).some((value) => value === null)) return null
    return {
      revision: head.revision as number,
      committedAt: head.committedAt,
      snapshot: { exportedAt: head.exportedAt, sections },
    }
  } catch {
    return null
  }
}

export function applyAcknowledgedWorkspace(
  snapshot: SnapshotLike,
  revision: number,
  committedAt: string,
) {
  if (!scope) throw new Error('Cannot hydrate a workspace before attaching its authenticated cache.')
  acknowledged = new Map(Object.entries(snapshot.sections))
  let cacheError: Error | null = null
  try {
    for (const [key, value] of Object.entries(snapshot.sections)) {
      if (value === null) window.localStorage.removeItem(cacheKey(key))
      else window.localStorage.setItem(cacheKey(key), value)
    }
    window.localStorage.setItem(cacheSnapshotKey(), JSON.stringify({ revision, committedAt, snapshot }))
  } catch (error) {
    cacheError = error instanceof Error ? error : new Error('The acknowledged workspace cache could not be updated.')
  }
  window.dispatchEvent?.(new Event('insight-workspace-changed'))
  return { cacheError }
}

export function stageWorkspaceMutation<T>(base: SnapshotLike, operation: () => T) {
  if (staged) throw new WorkspaceBusyError()
  staged = new Map(Object.entries(base.sections))
  try {
    const result = operation()
    const sections = Object.fromEntries([...staged.entries()])
    return {
      result,
      snapshot: { ...base, exportedAt: new Date().toISOString(), sections },
    }
  } finally {
    staged = null
  }
}

export function workspaceTransaction<T>(operation: () => T): T {
  if (staged) return operation()
  if (scope?.authoritative) throw new AuthoritativeMutationRequiredError()
  recover()
  const owner = acquireLock()
  staged = new Map()
  try {
    const result = operation()
    const changes = [...staged]
    if (changes.length) {
      const before: JournalEntry[] = changes.map(([key]) => [key, window.localStorage.getItem(key)])
      assertLock(owner)
      window.localStorage.setItem(JOURNAL, JSON.stringify(before))
      try {
        for (const [key, value] of changes) {
          assertLock(owner)
          if (value === null) window.localStorage.removeItem(key)
          else window.localStorage.setItem(key, value)
        }
        assertLock(owner)
        window.localStorage.removeItem(JOURNAL)
      } catch (error) {
        recover()
        throw error
      }
    }
    if (changes.length) queueMicrotask(() => window.dispatchEvent?.(new Event('insight-workspace-changed')))
    return result
  } finally {
    staged = null
    releaseLock(owner)
  }
}
