import {
  workspaceStorage,
  workspaceTransaction,
  WorkspaceBusyError,
} from '../../../shared/workspaceStorage'
import { finderIdentitySet, hashFinderIdentity } from './finder.identity'
import type { Lead } from '../lead.types'
import { localDate, validDate } from '../lead.rules'
import { normalizeFinderResult } from './finder.contract'
import { analyzeFinderCandidateDuplicates, type FinderDuplicateAssessment } from './finder.duplicates'
import type { FinderReviewBatch, StagedFinderReviewItem } from './finder.import'
import {
  finderReviewItemStatuses,
  type FinderDuplicateSnapshot,
  type FinderReviewAction,
  type FinderReviewItem,
  type FinderReviewSession,
} from './finder.review.types'

export const FINDER_REVIEW_STORAGE_KEY = 'insight-os.finder-reviews.v1'

type FinderReviewStore = {
  version: 1
  initializedAt: string
  sessions: FinderReviewSession[]
}

export class FinderReviewStorageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FinderReviewStorageError'
  }
}

export class DuplicateFinderReviewSessionError extends FinderReviewStorageError {
  existingSession: FinderReviewSession

  constructor(existingSession: FinderReviewSession) {
    super('These results match an existing Prospect Finder review session.')
    this.name = 'DuplicateFinderReviewSessionError'
    this.existingSession = existingSession
  }
}

const object = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const nonempty = (value: unknown): value is string => typeof value === 'string' && Boolean(value.trim())
const timestamp = (value: unknown): value is string => nonempty(value) && Number.isFinite(Date.parse(value))

/** The stored hash is a hint; session matching compares the complete identity set. */
export function fingerprintFinderBatch(batch: Pick<FinderReviewBatch, 'items'>) {
  const identities = finderIdentitySet(batch.items.map(item => item.candidate.result))
  return `finder-identities-v1:${batch.items.length}:${hashFinderIdentity(identities)}`
}

function matchingSession(sessions: FinderReviewSession[], batch: Pick<FinderReviewBatch, 'items'>) {
  const identities = finderIdentitySet(batch.items.map(item => item.candidate.result))
  // Comparing stored prospects also keeps sessions created by earlier hash versions resumable.
  return [...sessions].sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .find(session => finderIdentitySet(session.items.map(item => item.prospect)) === identities)
}

export function snapshotFinderDuplicates(
  assessment: FinderDuplicateAssessment,
  analyzedAt = new Date().toISOString(),
): FinderDuplicateSnapshot {
  return {
    status: assessment.status,
    analyzedAt,
    matches: assessment.matches.map((match) => ({
      leadId: match.lead.id,
      companyName: match.lead.business.name,
      status: match.status,
      reasons: [...match.reasons],
    })),
  }
}

function counts(items: readonly FinderReviewItem[]) {
  return {
    totalCount: items.length,
    pendingCount: items.filter((item) => item.status === 'pending').length,
    importedCount: items.filter((item) => item.status === 'imported').length,
    skippedCount: items.filter((item) => item.status === 'skipped').length,
    duplicateFlaggedCount: items.filter((item) => item.status === 'flagged_duplicate').length,
  }
}

function withCounts(
  session: FinderReviewSession,
  now: string,
): FinderReviewSession {
  const summary = counts(session.items)
  const completed = summary.pendingCount === 0
  return {
    ...session,
    ...summary,
    updatedAt: now,
    status: completed ? 'completed' : 'in_progress',
    completedAt: completed ? session.completedAt ?? now : undefined,
  }
}

function validSnapshot(value: unknown): value is FinderDuplicateSnapshot {
  if (!object(value) || !['EXACT MATCH', 'PROBABLE MATCH', 'POSSIBLE MATCH', 'UNIQUE'].includes(String(value.status)) || !timestamp(value.analyzedAt) || !Array.isArray(value.matches)) return false
  return value.matches.every((match) => object(match)
    && nonempty(match.leadId)
    && typeof match.companyName === 'string'
    && ['EXACT MATCH', 'PROBABLE MATCH', 'POSSIBLE MATCH'].includes(String(match.status))
    && Array.isArray(match.reasons)
    && match.reasons.every((reason) => typeof reason === 'string'))
}

export function validateFinderReviewSession(value: unknown): FinderReviewSession {
  if (!object(value)
    || !nonempty(value.id)
    || value.sourceType !== 'prospect-finder'
    || typeof value.sourceLabel !== 'string'
    || !nonempty(value.discoveredDate)
    || !validDate(value.discoveredDate)
    || !['current-v1', 'legacy-json', 'historical-report'].includes(String(value.originalFormat))
    || !nonempty(value.fingerprint)
    || !Array.isArray(value.items)
    || value.items.length < 1 || value.items.length > 50
    || !timestamp(value.createdAt)
    || !timestamp(value.updatedAt)
    || (value.sourceMetadata !== undefined && (!object(value.sourceMetadata) || (value.sourceMetadata.normalizationMessage !== undefined && typeof value.sourceMetadata.normalizationMessage !== 'string')))) {
    throw new Error('Invalid Finder review session.')
  }
  const items = value.items as unknown[]
  const ids = new Set<string>()
  const resultIds = new Set<string>()
  for (const itemValue of items) {
    if (!object(itemValue)
      || !nonempty(itemValue.id)
      || ids.has(itemValue.id)
      || !nonempty(itemValue.finderResultId)
      || resultIds.has(itemValue.finderResultId)
      || !finderReviewItemStatuses.includes(itemValue.status as FinderReviewItem['status'])
      || !['current-v1', 'legacy-json', 'historical-report'].includes(String(itemValue.sourceFormat))
      || !['Current Finder V1', 'Legacy Finder JSON', 'Historical human-readable report'].includes(String(itemValue.sourceLabel))
      || typeof itemValue.normalizedFromHistorical !== 'boolean'
      || !Array.isArray(itemValue.transformedFields)
      || itemValue.transformedFields.some((field) => typeof field !== 'string')
      || (itemValue.historicalContext !== undefined && (!object(itemValue.historicalContext) || (itemValue.historicalContext.estimatedInsightValue !== undefined && typeof itemValue.historicalContext.estimatedInsightValue !== 'string')))
      || !validSnapshot(itemValue.initialDuplicateAnalysis)
      || !validSnapshot(itemValue.currentDuplicateAnalysis)) {
      throw new Error('Invalid Finder review item.')
    }
    const candidate = normalizeFinderResult(itemValue.prospect)
    if (candidate.result.id !== itemValue.finderResultId) throw new Error('Finder review result identity changed.')
    if (itemValue.status === 'pending' && (itemValue.reviewAction !== undefined || itemValue.reviewedAt !== undefined || itemValue.linkedLeadId !== undefined)) throw new Error('Invalid pending Finder review item.')
    if (itemValue.status !== 'pending' && (itemValue.reviewAction !== itemValue.status || !timestamp(itemValue.reviewedAt))) throw new Error('Invalid completed Finder review item.')
    if (itemValue.status === 'imported' && (!nonempty(itemValue.linkedLeadId) || !['saved', 'updated', 'already-saved'].includes(String(itemValue.importOutcome)))) throw new Error('Imported Finder review items require a linked prospect and outcome.')
    if (itemValue.status !== 'imported' && (itemValue.linkedLeadId !== undefined || itemValue.importOutcome !== undefined)) throw new Error('Non-imported Finder review items cannot link a prospect.')
    ids.add(itemValue.id)
    resultIds.add(itemValue.finderResultId)
  }
  const session = value as unknown as FinderReviewSession
  const summary = counts(session.items)
  if (session.totalCount !== summary.totalCount
    || session.pendingCount !== summary.pendingCount
    || session.importedCount !== summary.importedCount
    || session.skippedCount !== summary.skippedCount
    || session.duplicateFlaggedCount !== summary.duplicateFlaggedCount
    || session.status !== (summary.pendingCount === 0 ? 'completed' : 'in_progress')
    || (session.status === 'completed' && !timestamp(session.completedAt))
    || (session.status === 'in_progress' && session.completedAt !== undefined)) {
    throw new Error('Finder review session counts are inconsistent.')
  }
  return session
}

function read(): FinderReviewStore {
  try {
    const raw = workspaceStorage.getItem(FINDER_REVIEW_STORAGE_KEY)
    if (raw === null) return { version: 1, initializedAt: new Date().toISOString(), sessions: [] }
    const data = JSON.parse(raw) as FinderReviewStore
    if (data.version !== 1 || typeof data.initializedAt !== 'string' || !Array.isArray(data.sessions)) throw new Error('Unsupported format.')
    const sessions = data.sessions.map(validateFinderReviewSession)
    if (new Set(sessions.map((session) => session.id)).size !== sessions.length) throw new Error('Duplicate Finder review session IDs.')
    return { ...data, sessions }
  } catch (error) {
    if (error instanceof WorkspaceBusyError) throw error
    throw new FinderReviewStorageError('Prospect Finder reviews could not be read. Existing workspace data was preserved.')
  }
}

function write(store: FinderReviewStore) {
  store.sessions.forEach(validateFinderReviewSession)
  if (new Set(store.sessions.map(session => session.id)).size !== store.sessions.length) throw new FinderReviewStorageError('Duplicate Finder review session IDs.')
  workspaceStorage.setItem(FINDER_REVIEW_STORAGE_KEY, JSON.stringify(store))
}

/** Read-only refresh for mounted views; completed decisions retain their original evidence. */
export function refreshFinderReviewDuplicates(session: FinderReviewSession, leads: readonly Lead[], now = new Date().toISOString()) {
  let changed = false
  const items = session.items.map(item => {
    if (item.status !== 'pending') return item
    const snapshot = snapshotFinderDuplicates(analyzeFinderCandidateDuplicates(normalizeFinderResult(item.prospect), leads), now)
    if (snapshot.status === item.currentDuplicateAnalysis.status && JSON.stringify(snapshot.matches) === JSON.stringify(item.currentDuplicateAnalysis.matches)) return item
    changed = true
    return { ...item, currentDuplicateAnalysis: snapshot }
  })
  return changed ? { ...session, items } : session
}

function stagedItem(item: StagedFinderReviewItem, now: string): FinderReviewItem {
  const duplicate = snapshotFinderDuplicates(item.duplicate, now)
  return {
    id: crypto.randomUUID(),
    finderResultId: item.candidate.result.id,
    prospect: item.candidate.result,
    sourceFormat: item.sourceFormat,
    sourceLabel: item.sourceLabel,
    normalizedFromHistorical: item.normalizedFromHistorical,
    transformedFields: [...item.transformedFields],
    historicalContext: item.historicalContext,
    status: 'pending',
    initialDuplicateAnalysis: duplicate,
    currentDuplicateAnalysis: duplicate,
  }
}

export const finderReviewRepository = {
  list(): FinderReviewSession[] {
    return [...read().sessions].sort((left, right) => right.createdAt.localeCompare(left.createdAt))
  },

  get(id: string): FinderReviewSession | undefined {
    return read().sessions.find((session) => session.id === id)
  },

  findMatchingBatch(batch: Pick<FinderReviewBatch, 'items'>): FinderReviewSession | undefined {
    return matchingSession(this.list(), batch)
  },

  create(batch: FinderReviewBatch, options: { allowDuplicate?: boolean } = {}): FinderReviewSession {
    return workspaceTransaction(() => {
      const store = read()
      const fingerprint = fingerprintFinderBatch(batch)
      const existing = matchingSession(store.sessions, batch)
      if (existing && !options.allowDuplicate) throw new DuplicateFinderReviewSessionError(existing)
      const now = new Date().toISOString()
      const items = batch.items.map((item) => stagedItem(item, now))
      const discoveredDate = batch.items
        .map((item) => item.candidate.result.discoveredAt?.slice(0, 10))
        .find(Boolean) ?? localDate(new Date(now))
      const sourceLabel = batch.items[0]?.sourceLabel ?? 'Prospect Finder'
      const session = withCounts({
        id: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
        sourceType: 'prospect-finder',
        sourceLabel,
        discoveredDate,
        originalFormat: batch.format,
        fingerprint,
        totalCount: items.length,
        pendingCount: items.length,
        importedCount: 0,
        skippedCount: 0,
        duplicateFlaggedCount: 0,
        status: 'in_progress',
        sourceMetadata: { normalizationMessage: batch.message },
        items,
      }, now)
      write({ ...store, sessions: [session, ...store.sessions] })
      return session
    })
  },

  resolveItem(
    sessionId: string,
    itemId: string,
    action: FinderReviewAction,
    detail: { linkedLeadId?: string; importOutcome?: FinderReviewItem['importOutcome'] } = {},
  ): FinderReviewSession {
    return workspaceTransaction(() => {
      const store = read()
      const existing = store.sessions.find((session) => session.id === sessionId)
      if (!existing) throw new FinderReviewStorageError('Finder review session not found.')
      const current = existing.items.find((item) => item.id === itemId)
      if (!current) throw new FinderReviewStorageError('Finder review item not found.')
      if (current.status !== 'pending') throw new FinderReviewStorageError('This Finder prospect has already been reviewed. Previous actions are preserved.')
      if (action === 'imported' && !detail.linkedLeadId) throw new FinderReviewStorageError('Imported Finder prospects require a linked lead.')
      if (action !== 'imported' && (detail.linkedLeadId || detail.importOutcome)) throw new FinderReviewStorageError('Only imported Finder prospects can link a lead.')
      const now = new Date().toISOString()
      const items = existing.items.map((item): FinderReviewItem => item.id === itemId ? {
        ...item,
        status: action,
        reviewAction: action,
        reviewedAt: now,
        linkedLeadId: detail.linkedLeadId,
        importOutcome: detail.importOutcome,
      } : item)
      const session = withCounts({ ...existing, items }, now)
      write({ ...store, sessions: store.sessions.map((item) => item.id === sessionId ? session : item) })
      return session
    })
  },

  refreshPendingDuplicates(sessionId: string, leads: readonly Lead[]): FinderReviewSession {
    return workspaceTransaction(() => {
      const store = read()
      const existing = store.sessions.find((session) => session.id === sessionId)
      if (!existing) throw new FinderReviewStorageError('Finder review session not found.')
      const now = new Date().toISOString()
      const refreshed = refreshFinderReviewDuplicates(existing, leads, now)
      if (refreshed === existing) return existing
      const session = withCounts(refreshed, now)
      write({ ...store, sessions: store.sessions.map((item) => item.id === sessionId ? session : item) })
      return session
    })
  },
}
