import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { exportLocalWorkspace, importLocalWorkspace } from '../../../shared/workspaceSnapshot'
import { leadRepository } from '../lead.repository'
import { normalizeFinderResult, type RawFinderResult } from './finder.contract'
import { finderReviewRepository, DuplicateFinderReviewSessionError } from './finder.review.repository'
import {
  filterFinderReviewItems,
  getFinderDailySummary,
  groupFinderSessions,
} from './finder.review.selectors'
import {
  createFinderReviewSession,
  importFinderReviewItem,
  prepareFinderReview,
  reopenFinderReviewSession,
  resolveFinderReviewItem,
} from './finder.review.service'
import { taskRepository } from '../../tasks/task.repository'
import { researchRepository } from '../../research/research.repository'

let data: Map<string, string>
let storage: {
  getItem: (key: string) => string | null
  setItem: ReturnType<typeof vi.fn>
  removeItem: (key: string) => void
}

beforeEach(() => {
  data = new Map()
  storage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => data.set(key, value)),
    removeItem: (key) => { data.delete(key) },
  }
  vi.stubGlobal('window', { localStorage: storage, dispatchEvent: vi.fn() })
  vi.stubGlobal('localStorage', storage)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const result = (id: string, companyName: string, overrides: Partial<RawFinderResult> = {}): RawFinderResult => ({
  id,
  companyName,
  website: `https://${id}.example/`,
  industry: 'Field services',
  location: 'Tampa, Florida',
  researchSummary: `${companyName} has a published workflow to review.`,
  painPoints: 'Manual handoffs may slow response time.',
  automationOpportunities: 'A structured intake could reduce re-entry.',
  recommendedService: 'Intake workflow assessment',
  outreachAngle: 'Ask how the team handles missing information.',
  sources: [{ url: `https://${id}.example/process`, title: 'Published process' }],
  ...overrides,
})

const currentReport = (...results: RawFinderResult[]) => JSON.stringify({
  format: 'insight-prospect-finder',
  version: 1,
  results,
})

function start(raw: string) {
  return createFinderReviewSession(prepareFinderReview(raw))
}

describe('persistent Prospect Finder review queue', () => {
  it('creates a persistent current V1 review session without importing leads', () => {
    const session = start(currentReport(result('alpha', 'Alpha Services')))
    expect(session).toMatchObject({ originalFormat: 'current-v1', sourceType: 'prospect-finder', totalCount: 1, pendingCount: 1, status: 'in_progress' })
    expect(session.items[0]).toMatchObject({ status: 'pending', finderResultId: 'alpha' })
    expect(session.items[0].linkedLeadId).toBeUndefined()
    expect(leadRepository.list().filter((lead) => lead.recordOrigin === 'user')).toHaveLength(0)
    expect(finderReviewRepository.list()[0]).toEqual(session)
  })

  it('creates the same persistent review model for historical Finder JSON', () => {
    const historical = JSON.stringify({ prospects: [{ companyName: 'Historical HVAC', website: 'https://historical.example', summary: 'A historical summary.', opportunities: ['Dispatch intake'], estimatedInsightValue: '$2,000' }] })
    const session = start(historical)
    expect(session.originalFormat).toBe('legacy-json')
    expect(session.items[0]).toMatchObject({ normalizedFromHistorical: true, status: 'pending', historicalContext: { estimatedInsightValue: '$2,000' } })
    expect(session.items[0].transformedFields).toContain('summary → researchSummary')
  })

  it('survives repository reloads and preserves pending records until actioned', () => {
    const session = start(currentReport(result('alpha', 'Alpha Services'), result('bravo', 'Bravo Electric')))
    const reloaded = finderReviewRepository.get(session.id)!
    expect(reloaded.items.map((item) => item.status)).toEqual(['pending', 'pending'])
    expect(reloaded.pendingCount).toBe(2)
    expect(reloaded.fingerprint).toBe(session.fingerprint)
  })

  it('records import state, linked lead ID, history, and one managed follow-up atomically', () => {
    const session = start(currentReport(result('alpha', 'Alpha Services')))
    const outcome = importFinderReviewItem(session.id, session.items[0].id)
    expect(outcome.result.status).toBe('saved')
    expect(outcome.session.items[0]).toMatchObject({ status: 'imported', reviewAction: 'imported', importOutcome: 'saved' })
    expect(outcome.session.items[0].linkedLeadId).toBe('lead' in outcome.result ? outcome.result.lead.id : undefined)
    expect(outcome.session.status).toBe('completed')
    expect(outcome.session.completedAt).toBeTruthy()
    expect(leadRepository.list().find((lead) => lead.id === outcome.session.items[0].linkedLeadId)?.revenue?.history?.some((event) => event.description.includes(session.id))).toBe(true)
    expect(taskRepository.list()).toHaveLength(1)
    expect(researchRepository.list()).toHaveLength(1)
    expect(() => importFinderReviewItem(session.id, session.items[0].id)).toThrow('already been reviewed')
    expect(taskRepository.list()).toHaveLength(1)
  })

  it('persists skipped and duplicate-flagged actions and auto-completes at zero pending', () => {
    let session = start(currentReport(result('alpha', 'Alpha Services'), result('bravo', 'Bravo Electric')))
    session = resolveFinderReviewItem(session.id, session.items[0].id, 'skipped')
    expect(session).toMatchObject({ pendingCount: 1, skippedCount: 1, status: 'in_progress' })
    expect(session.items[0].reviewedAt).toBeTruthy()
    session = resolveFinderReviewItem(session.id, session.items[1].id, 'flagged_duplicate')
    expect(session).toMatchObject({ pendingCount: 0, skippedCount: 1, duplicateFlaggedCount: 1, status: 'completed' })
    expect(session.items[1]).toMatchObject({ status: 'flagged_duplicate', reviewAction: 'flagged_duplicate' })
  })

  it('reopens incomplete sessions and refreshes duplicate evidence only for pending items', () => {
    let session = start(currentReport(result('alpha', 'Alpha Services'), result('bravo', 'Bravo Electric')))
    session = resolveFinderReviewItem(session.id, session.items[0].id, 'skipped')
    const frozen = structuredClone(session.items[0].currentDuplicateAnalysis)
    const candidate = normalizeFinderResult(session.items[1].prospect)
    const matchingLead = leadRepository.create(candidate.draft)
    const reopened = reopenFinderReviewSession(session.id)
    expect(reopened.status).toBe('in_progress')
    expect(reopened.items[1].currentDuplicateAnalysis.matches.map((match) => match.leadId)).toContain(matchingLead.id)
    expect(reopened.items[1].initialDuplicateAnalysis.status).toBe('UNIQUE')
    expect(reopened.items[0].status).toBe('skipped')
    expect(reopened.items[0].currentDuplicateAnalysis).toEqual(frozen)
  })

  it('computes today totals, recent date groups, and pending-only filters', () => {
    let current = start(currentReport(result('alpha', 'Alpha Services'), result('bravo', 'Bravo Electric'), result('charlie', 'Charlie Plumbing')))
    current = resolveFinderReviewItem(current.id, current.items[0].id, 'skipped')
    current = resolveFinderReviewItem(current.id, current.items[1].id, 'flagged_duplicate')
    const imported = importFinderReviewItem(current.id, current.items[2].id).session
    const date = new Date(imported.createdAt)
    const today = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    expect(getFinderDailySummary([imported], today)).toMatchObject({ sessionCount: 1, totalCount: 3, pendingCount: 0, importedCount: 1, skippedCount: 1, duplicateFlaggedCount: 1, complete: true })
    const yesterday = structuredClone(imported)
    yesterday.id = 'yesterday'
    const prior = new Date(date); prior.setDate(prior.getDate() - 1); yesterday.createdAt = prior.toISOString()
    const olderRecent = structuredClone(imported)
    olderRecent.id = 'recent'
    prior.setDate(prior.getDate() - 2); olderRecent.createdAt = prior.toISOString()
    expect(groupFinderSessions([olderRecent, yesterday, imported], date).map((group) => group.label)).toEqual(['Today', 'Yesterday', 'Previous 7 days'])
    expect(filterFinderReviewItems(current.items, 'pending')).toHaveLength(1)
    expect(filterFinderReviewItems(current.items, 'pending')[0].finderResultId).toBe('charlie')
  })

  it('detects the same normalized identity set regardless of result order and supports intentional duplicate sessions', () => {
    const alpha = result('alpha-run-1', 'Alpha Services', { phone: '(813) 555-0100' })
    const bravo = result('bravo-run-1', 'Bravo Electric')
    const first = start(currentReport(alpha, bravo))
    const repeated = prepareFinderReview(currentReport({ ...bravo, id: 'new-bravo-id' }, { ...alpha, id: 'new-alpha-id', phone: '+1 813-555-0100' }))
    expect(repeated.existingSession?.id).toBe(first.id)
    expect(() => createFinderReviewSession(repeated)).toThrow(DuplicateFinderReviewSessionError)
    const separate = createFinderReviewSession(repeated, { allowDuplicate: true })
    expect(separate.id).not.toBe(first.id)
    expect(finderReviewRepository.list()).toHaveLength(2)
  })

  it('review-state changes never overwrite current lead data', () => {
    const existing = leadRepository.create(normalizeFinderResult(result('existing', 'Existing Company')).draft)
    const session = start(currentReport(result('alpha', 'Alpha Services')))
    const before = structuredClone(leadRepository.list().find((lead) => lead.id === existing.id))
    resolveFinderReviewItem(session.id, session.items[0].id, 'flagged_duplicate')
    expect(leadRepository.list().find((lead) => lead.id === existing.id)).toEqual(before)
  })

  it('rolls back lead and queue writes together when import persistence fails', () => {
    const session = start(currentReport(result('alpha', 'Alpha Services')))
    storage.setItem.mockImplementation((key: string, value: string) => {
      if (key === 'insight-os.finder-reviews.v1') throw new Error('Injected queue write failure')
      data.set(key, value)
    })
    expect(() => importFinderReviewItem(session.id, session.items[0].id)).toThrow()
    storage.setItem.mockImplementation((key: string, value: string) => { data.set(key, value) })
    expect(finderReviewRepository.get(session.id)?.items[0].status).toBe('pending')
    expect(leadRepository.list().filter((lead) => lead.recordOrigin === 'user')).toHaveLength(0)
    expect(taskRepository.list()).toHaveLength(0)
  })

  it('backs up and restores review sessions and accepts older V2 backups without the additive section', () => {
    const session = start(currentReport(result('alpha', 'Alpha Services')))
    const snapshot = exportLocalWorkspace()
    expect(snapshot.sections['insight-os.finder-reviews.v1']).toContain(session.id)
    data.clear()
    importLocalWorkspace(snapshot)
    expect(finderReviewRepository.get(session.id)?.pendingCount).toBe(1)
    const oldSnapshot = structuredClone(snapshot) as unknown as { format: 'insight-os-workspace'; version: 2; exportedAt: string; sections: Record<string, string | null> }
    delete oldSnapshot.sections['insight-os.finder-reviews.v1']
    importLocalWorkspace(oldSnapshot)
    expect(finderReviewRepository.list()).toHaveLength(0)
  })
})
