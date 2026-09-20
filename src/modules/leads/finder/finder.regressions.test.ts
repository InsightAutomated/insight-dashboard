import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { exportLocalWorkspace, importLocalWorkspace } from '../../../shared/workspaceSnapshot'
import { leadRepository } from '../lead.repository'
import { taskRepository } from '../../tasks/task.repository'
import { researchRepository } from '../../research/research.repository'
import { normalizeFinderResult, parseFinderReport, type RawFinderResult } from './finder.contract'
import { stageFinderReport } from './finder.import'
import { buildProspectFinderResponse, normalizeProspectFinderResults, serializeFinderV1, validateFinderV1Report } from './finder.output'
import { FINDER_REVIEW_STORAGE_KEY, finderReviewRepository } from './finder.review.repository'
import { createFinderReviewSession, importFinderReviewItem, listFinderReviewSessions, prepareFinderReview, reopenFinderReviewSession, resolveFinderReviewItem } from './finder.review.service'
import { saveFinderResult } from './finder.service'

let data: Map<string, string>
let storage: { getItem: (key: string) => string | null; setItem: ReturnType<typeof vi.fn>; removeItem: (key: string) => void }
beforeEach(() => {
  data = new Map()
  storage = {
    getItem: key => data.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => { data.set(key, value) }),
    removeItem: key => { data.delete(key) },
  }
  vi.stubGlobal('window', { localStorage: storage, dispatchEvent: vi.fn() })
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

const prospect = (id: string, extra: Partial<RawFinderResult> = {}): RawFinderResult => ({
  id, companyName: `Company ${id}`, website: `https://${id}.example/`, researchSummary: 'Published research for review.', ...extra,
})
const report = (...results: RawFinderResult[]) => JSON.stringify({ format: 'insight-prospect-finder', version: 1, results })
const start = (...results: RawFinderResult[]) => createFinderReviewSession(prepareFinderReview(report(...results)))

describe('Finder review regression coverage', () => {
  it('preserves machine identifiers and contact URLs in producer and historical normalization', () => {
    const input = prospect('source_id~1', { email: 'first_last@example.com', socialUrls: ['https://social.example/A_B~C'] })
    const produced = normalizeProspectFinderResults([input])[0].importResult
    const historical = stageFinderReport(JSON.stringify([input]), []).items[0].candidate.result
    for (const result of [produced, historical]) {
      expect(result.id).toBe(input.id)
      expect(result.email).toBe(input.email)
      expect(result.socialUrls).toEqual(input.socialUrls)
    }
    expect(() => normalizeProspectFinderResults([{ ...input, id: 'a'.repeat(201) }])).toThrow()
  })

  it('rejects normalized duplicate output IDs at the producer boundary', () => {
    expect(() => validateFinderV1Report(JSON.parse(report(prospect('same'), prospect('other', { id: ' same ' }))))).toThrow('duplicate result IDs')
  })

  it('rejects producer output that exceeds the importer report limit', () => {
    const normalized = normalizeProspectFinderResults(Array.from({ length: 20 }, (_, index) => prospect(`large-${index}`, { researchSummary: 'x'.repeat(19_000) })))
    expect(() => serializeFinderV1(normalized)).toThrow('250,000')
  })

  it('does not mistake absent websites for a shared domain', () => {
    expect(saveFinderResult(prospect('alpha', { website: undefined })).status).toBe('saved')
    const next = prospect('bravo', { website: undefined })
    expect(stageFinderReport(report(next), leadRepository.list()).items[0].duplicate.status).toBe('UNIQUE')
    expect(saveFinderResult(next).status).toBe('saved')
  })

  it('does not turn names with no compact identity into a duplicate match', () => {
    expect(saveFinderResult(prospect('alpha', { companyName: '東京', website: undefined })).status).toBe('saved')
    const next = prospect('bravo', { companyName: '大阪', website: undefined })
    expect(stageFinderReport(report(next), leadRepository.list()).items[0].duplicate.status).toBe('UNIQUE')
    expect(saveFinderResult(next).status).toBe('saved')
  })

  it('imports valid short V1 research without failing the internal research model', () => {
    const input = prospect('short', { companyName: 'AB', researchSummary: 'OK' })
    const saved = saveFinderResult(input)
    expect(saved.status).toBe('saved')
    if (!('lead' in saved)) throw new Error('Expected a saved prospect')
    expect(saveFinderResult(input, { existingLeadId: saved.lead.id }).status).toBe('already-saved')
    expect(researchRepository.list()).toHaveLength(1)
  })

  it('deduplicates identical evidence across regenerated IDs and property ordering', () => {
    const input = prospect('alpha', { findings: [{ kind: 'inference', category: 'company', text: 'Review the workflow.' }] })
    const first = saveFinderResult(input)
    if (!('lead' in first)) throw new Error('Expected a saved prospect')
    const before = new Map(data)
    const repeated = { ...input, id: 'regenerated-id', findings: [{ text: 'Review the workflow.', category: 'company' as const, kind: 'inference' as const }] }
    expect(saveFinderResult(repeated, { existingLeadId: first.lead.id }).status).toBe('already-saved')
    expect(data).toEqual(before)
  })

  it('fills newly supplied contact details without duplicating already attached research', () => {
    const input = prospect('alpha')
    const first = saveFinderResult(input)
    if (!('lead' in first)) throw new Error('Expected a saved prospect')
    const outcome = saveFinderResult({ ...input, email: 'owner@alpha.example' }, { existingLeadId: first.lead.id })
    expect(outcome.status).toBe('updated')
    expect('lead' in outcome && outcome.lead.primaryContact.email).toBe('owner@alpha.example')
    expect(researchRepository.list()).toHaveLength(1)
    expect(taskRepository.list()).toHaveLength(1)
  })

  it('accepts a complete historical single record and still rejects unsupported fields', () => {
    const input = { companyName: 'Historical One', summary: 'Historical summary', website: 'https://history.example/' }
    expect(stageFinderReport(JSON.stringify(input), []).items[0].candidate.result.researchSummary).toBe(input.summary)
    expect(() => stageFinderReport(JSON.stringify({ ...input, privateToken: 'bad' }), [])).toThrow('unsupported field')
  })

  it('uses the same stable generated identities across producer and historical normalization', () => {
    const input = { companyName: ' Branch   Services ', website: 'https://www.branch.example/', city: 'Tampa', state: 'FL' }
    const produced = normalizeProspectFinderResults([input])[0].importResult.id
    const imported = stageFinderReport(JSON.stringify([input]), []).items[0].candidate.result.id
    expect(produced).toBe(imported)
    const other = normalizeProspectFinderResults([{ ...input, city: 'Orlando' }])[0].importResult.id
    expect(other).not.toBe(produced)
  })

  it('does not lose prospects, contact details, or sources under human report subsections', () => {
    const inputs = [prospect('alpha', { email: 'first_last@alpha.example', sources: [{ url: 'https://alpha.example/source' }], painPoints: 'Manual requests.', automationOpportunities: 'Organize requests.', recommendedService: 'Intake assessment' }), prospect('bravo')]
    const human = buildProspectFinderResponse(inputs).split('## INSIGHT OS IMPORT')[0]
    const candidates = parseFinderReport(human)
    expect(candidates.map(candidate => candidate.result.companyName)).toEqual(inputs.map(input => input.companyName))
    expect(candidates[0].result.email).toBe(inputs[0].email)
    expect(candidates[0].result.sources?.[0].url).toBe('https://alpha.example/source')
    expect(candidates[0].summary).toContain(inputs[0].researchSummary)
    expect(candidates[0].result).toMatchObject({ painPoints: 'Manual requests.', automationOpportunities: 'Organize requests.', recommendedService: 'Intake assessment' })
  })

  it('does not collapse historical company names sharing the first 100 characters', () => {
    const prefix = 'Long Company '.repeat(9)
    const candidates = parseFinderReport(`## 1. ${prefix}Alpha\nLocation: Tampa\n## 2. ${prefix}Bravo\nLocation: Orlando`)
    expect(candidates).toHaveLength(2)
    expect(candidates[0].result.id).not.toBe(candidates[1].result.id)
  })

  it('compares complete session identities even if stored fingerprints collide', () => {
    const first = start(prospect('alpha'))
    const other = prepareFinderReview(report(prospect('bravo')))
    const store = JSON.parse(data.get(FINDER_REVIEW_STORAGE_KEY)!)
    store.sessions[0].fingerprint = other.fingerprint
    data.set(FINDER_REVIEW_STORAGE_KEY, JSON.stringify(store))
    expect(prepareFinderReview(report(prospect('bravo'))).existingSession).toBeUndefined()
    expect(prepareFinderReview(report(prospect('alpha'))).existingSession?.id).toBe(first.id)
  })

  it('does not persist review transitions that its reader cannot load', () => {
    const session = start(prospect('alpha'))
    const before = new Map(data)
    expect(() => finderReviewRepository.resolveItem(session.id, session.items[0].id, 'imported', { linkedLeadId: 'lead' })).toThrow()
    expect(data).toEqual(before)
    expect(finderReviewRepository.get(session.id)?.items[0].status).toBe('pending')
  })

  it('rejects malformed review timestamps during restore before any writes', () => {
    start(prospect('alpha'))
    const backup = exportLocalWorkspace()
    const store = JSON.parse(backup.sections[FINDER_REVIEW_STORAGE_KEY]!)
    store.sessions[0].createdAt = 0
    const before = new Map(data)
    backup.sections[FINDER_REVIEW_STORAGE_KEY] = JSON.stringify(store)
    expect(() => importLocalWorkspace(backup)).toThrow()
    expect(data).toEqual(before)
  })

  it('preserves a corrupt empty queue value instead of overwriting it on create', () => {
    data.set(FINDER_REVIEW_STORAGE_KEY, '')
    expect(() => start(prospect('alpha'))).toThrow('could not be read')
    expect(data.get(FINDER_REVIEW_STORAGE_KEY)).toBe('')
  })

  it('records fresh duplicate evidence when resolving an item after the lead changed', () => {
    const input = prospect('alpha')
    const session = start(input)
    const lead = leadRepository.create(normalizeFinderResult(input).draft)
    const resolved = resolveFinderReviewItem(session.id, session.items[0].id, 'flagged_duplicate')
    expect(resolved.items[0].initialDuplicateAnalysis.status).toBe('UNIQUE')
    expect(resolved.items[0].currentDuplicateAnalysis.matches[0].leadId).toBe(lead.id)
  })

  it('refreshes an open queue without writes and saves creation-time evidence after delayed preparation', () => {
    const input = prospect('alpha')
    const prepared = prepareFinderReview(report(input))
    const lead = leadRepository.create(normalizeFinderResult(input).draft)
    const session = createFinderReviewSession(prepared)
    expect(session.items[0].initialDuplicateAnalysis.matches[0].leadId).toBe(lead.id)
    leadRepository.update(lead.id, { ...lead, business: { name: 'A different business', website: 'https://different.example/' } })
    const before = new Map(data)
    expect(listFinderReviewSessions()[0].items[0].currentDuplicateAnalysis.status).toBe('UNIQUE')
    expect(data).toEqual(before)
    expect(reopenFinderReviewSession(session.id).items[0].currentDuplicateAnalysis.status).toBe('UNIQUE')
    const reopened = new Map(data)
    reopenFinderReviewSession(session.id)
    expect(data).toEqual(reopened)
  })

  it('rechecks stale weak-duplicate approval after a stronger collision appears', () => {
    const input = prospect('alpha')
    const existing = leadRepository.create(normalizeFinderResult({ ...input, website: 'https://different.example/' }).draft)
    const session = start(input)
    expect(importFinderReviewItem(session.id, session.items[0].id).result.status).toBe('possible-match')
    leadRepository.update(existing.id, { ...existing, business: { ...existing.business, website: input.website } })
    const outcome = importFinderReviewItem(session.id, session.items[0].id, { reviewedWeakIds: [existing.id] })
    expect(outcome.result.status).toBe('strong-match')
    expect(outcome.session.items[0].status).toBe('pending')
    expect(researchRepository.list()).toHaveLength(0)
  })

  it('reopens the same managed follow-up when rescheduled with its completed title and date', () => {
    const session = start(prospect('alpha'))
    const imported = importFinderReviewItem(session.id, session.items[0].id)
    if (!('lead' in imported.result)) throw new Error('Expected a saved prospect')
    const task = taskRepository.list()[0]
    taskRepository.update(task.id, { ...task, status: 'completed' })
    const leadId = imported.result.lead.id
    const lead = leadRepository.list().find(item => item.id === leadId)!
    leadRepository.update(lead.id, { ...lead, pipeline: { ...lead.pipeline, nextFollowUpDate: task.dueDate, nextAction: task.title } })
    expect(taskRepository.list()).toHaveLength(1)
    expect(taskRepository.list()[0]).toMatchObject({ id: task.id, status: 'open', dueDate: task.dueDate })
  })

  it.each(['insight-os.lead-pipeline.v1', 'insight-os.tasks.v1', 'insight-os.research.v1', 'insight-os.activity-timeline.v1', FINDER_REVIEW_STORAGE_KEY])('rolls back %s failure with existing records and permits exactly one retry', failKey => {
    const old = start(prospect('existing'))
    importFinderReviewItem(old.id, old.items[0].id)
    const session = start(prospect('alpha'))
    const before = new Map(data)
    let failed = false
    storage.setItem.mockImplementation((key: string, value: string) => {
      if (key === failKey && !failed) { failed = true; throw new Error('Injected persistence failure') }
      data.set(key, value)
    })
    expect(() => importFinderReviewItem(session.id, session.items[0].id)).toThrow()
    expect(data).toEqual(before)
    expect(importFinderReviewItem(session.id, session.items[0].id).result.status).toBe('saved')
    expect(taskRepository.list()).toHaveLength(2)
    expect(researchRepository.list()).toHaveLength(2)
    expect(() => importFinderReviewItem(session.id, session.items[0].id)).toThrow('already been reviewed')
  })

  it('rejects a legacy partial restore that would orphan an imported Finder review', () => {
    const session = start(prospect('alpha'))
    importFinderReviewItem(session.id, session.items[0].id)
    const before = new Map(data)
    expect(() => importLocalWorkspace({
      'insight-os.lead-pipeline.v1': JSON.stringify({ version: 1, initializedAt: new Date().toISOString(), leads: [] }),
      'insight-os.tasks.v1': JSON.stringify({ version: 1, tasks: [] }),
      'insight-os.research.v1': JSON.stringify({ version: 1, records: [] }),
    })).toThrow('Finder-review-to-prospect')
    expect(data).toEqual(before)
  })

  it('round-trips all review decisions and resumes pending imports without duplicate tasks', () => {
    const session = start(prospect('alpha'), prospect('bravo'), prospect('charlie'), prospect('delta'))
    importFinderReviewItem(session.id, session.items[0].id)
    resolveFinderReviewItem(session.id, session.items[1].id, 'skipped')
    resolveFinderReviewItem(session.id, session.items[2].id, 'flagged_duplicate')
    const snapshot = exportLocalWorkspace()
    data.clear()
    importLocalWorkspace(snapshot)
    expect(exportLocalWorkspace().sections).toEqual(snapshot.sections)
    expect(reopenFinderReviewSession(session.id).items.map(item => item.status)).toEqual(['imported', 'skipped', 'flagged_duplicate', 'pending'])
    expect(importFinderReviewItem(session.id, session.items[3].id).result.status).toBe('saved')
    expect(taskRepository.list()).toHaveLength(2)
  })

  it('preserves stored queues and backups with unsupported future versions', () => {
    start(prospect('alpha'))
    const snapshot = exportLocalWorkspace()
    const before = new Map(data)
    expect(() => importLocalWorkspace({ ...snapshot, version: 3 })).toThrow('version')
    expect(data).toEqual(before)
    const store = JSON.parse(data.get(FINDER_REVIEW_STORAGE_KEY)!)
    store.version = 2
    data.set(FINDER_REVIEW_STORAGE_KEY, JSON.stringify(store))
    const corrupt = new Map(data)
    expect(() => start(prospect('bravo'))).toThrow('could not be read')
    expect(data).toEqual(corrupt)
    expect(() => importLocalWorkspace({ ...snapshot, sections: { ...snapshot.sections, [FINDER_REVIEW_STORAGE_KEY]: JSON.stringify(store) } })).toThrow('Unsupported backup format')
    expect(data).toEqual(corrupt)
  })
})
