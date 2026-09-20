import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { activityRepository } from '../activity/activity.repository'
import { leadRepository } from '../../modules/leads/lead.repository'
import { researchRepository } from '../../modules/research/research.repository'
import { taskRepository } from '../../modules/tasks/task.repository'
import { clientRepository } from '../../modules/clients/client.repository'
import { projectRepository } from '../../modules/projects/project.repository'
import { proposalRepository } from '../../modules/proposals/proposal.repository'
import type { ProposalDraft } from '../../modules/proposals/proposal.types'
import { knowledgeRepository } from '../../modules/knowledge/knowledge.repository'
import { saveFinderResult } from '../../modules/leads/finder/finder.service'
import { createFinderReviewSession, importFinderReviewItem, prepareFinderReview } from '../../modules/leads/finder/finder.review.service'
import { createEmptyWorkspaceSnapshot, exportLegacyLocalWorkspace, importLocalWorkspace, insightStorageKeys, summarizeWorkspace, validateAuthoritativeWorkspace } from '../workspaceSnapshot'
import { detachWorkspaceStorageScope } from '../workspaceStorage'
import { WORKSPACE_SCHEMA_VERSION, type WorkspaceCloudTransport, type WorkspaceCommitRequest, type WorkspaceHead } from './workspaceCloud'
import { WorkspaceCommitUncertainError, WorkspaceConflictError, WorkspaceSaveCoordinator } from './workspaceCoordinator'

class MemoryStorage implements Storage {
  data = new Map<string, string>()
  failCacheWrites = false
  get length() { return this.data.size }
  clear() { this.data.clear() }
  getItem(key: string) { return this.data.get(key) ?? null }
  key(index: number) { return [...this.data.keys()][index] ?? null }
  removeItem(key: string) { this.data.delete(key) }
  setItem(key: string, value: string) {
    if (this.failCacheWrites && key.startsWith('insight-os.ack-cache.v1')) throw new Error('quota')
    this.data.set(key, value)
  }
}

class Authority implements WorkspaceCloudTransport {
  readonly ownerId: string
  head: WorkspaceHead | null
  receipts = new Map<string, { request: WorkspaceCommitRequest; head: WorkspaceHead }>()
  history = new Map<number, WorkspaceHead>()
  commits = 0
  bootstraps = 0
  loseNextResponse = false
  failFetch = false
  constructor(ownerId: string, revision = 1, existing = true) {
    this.ownerId = ownerId
    this.head = existing ? { ownerId, workspaceId: 'primary', revision, schemaVersion: WORKSPACE_SCHEMA_VERSION, payload: createEmptyWorkspaceSnapshot('2026-09-15T00:00:00.000Z'), committedAt: '2026-09-15T00:00:00.000Z' } : null
    if (this.head) this.history.set(revision, structuredClone(this.head))
  }
  async fetchHead() { if (this.failFetch) throw new TypeError('Failed to fetch'); return structuredClone(this.head) }
  async bootstrap(request: Omit<WorkspaceCommitRequest, 'expectedRevision'>) {
    if (this.head) return { status: 'conflict' as const, currentRevision: this.head.revision }
    this.bootstraps += 1
    this.head = { ownerId: this.ownerId, workspaceId: request.workspaceId, revision: 1, schemaVersion: request.schemaVersion, payload: structuredClone(request.payload), committedAt: new Date().toISOString(), operationId: request.operationId }
    this.history.set(1, structuredClone(this.head))
    return { status: 'ok' as const, head: structuredClone(this.head) }
  }
  async commit(request: WorkspaceCommitRequest) {
    const receipt = this.receipts.get(request.operationId)
    if (receipt) {
      if (receipt.request.requestHash !== request.requestHash) throw new Error('operation mismatch')
      return { status: 'ok' as const, head: structuredClone(receipt.head) }
    }
    if (!this.head || this.head.revision !== request.expectedRevision) return { status: 'conflict' as const, currentRevision: this.head?.revision ?? null, committedAt: this.head?.committedAt }
    this.commits += 1
    this.head = { ownerId: this.ownerId, workspaceId: request.workspaceId, revision: request.expectedRevision + 1, schemaVersion: request.schemaVersion, payload: structuredClone(request.payload), committedAt: new Date().toISOString(), operationId: request.operationId }
    this.history.set(this.head.revision, structuredClone(this.head))
    this.receipts.set(request.operationId, { request: structuredClone(request), head: structuredClone(this.head) })
    if (this.loseNextResponse) { this.loseNextResponse = false; throw new TypeError('Failed to fetch') }
    return { status: 'ok' as const, head: structuredClone(this.head) }
  }
  externalActivity(title: string) {
    if (!this.head) throw new Error('missing')
    const section = JSON.parse(this.head.payload.sections['insight-os.activity-timeline.v1']!)
    section.events.unshift({ id: crypto.randomUUID(), title, eventType: 'external.updated', module: 'test', action: 'updated', occurredAt: new Date().toISOString() })
    this.head = { ...this.head, revision: this.head.revision + 1, payload: { ...this.head.payload, exportedAt: new Date().toISOString(), sections: { ...this.head.payload.sections, 'insight-os.activity-timeline.v1': JSON.stringify(section) } }, committedAt: new Date().toISOString() }
    this.history.set(this.head.revision, structuredClone(this.head))
  }
}

function acceptedProposal(leadId: string, company: string): ProposalDraft {
  return {
    identity: { title: 'Intake automation', proposalVersion: '1', relatedRecord: { type: 'lead', id: leadId }, businessOrOrganization: company, preparedBy: 'Steve', issueDate: '2026-09-15' },
    narrative: { executiveSummary: 'Simplify intake', clientSituation: 'Manual intake', desiredOutcome: 'Less administration', recommendedApproach: 'Automate the workflow', howInsightWillServe: 'Build and test the intake', howThisHelpsTheClient: 'Saves time' },
    scopeItems: [{ id: 'scope-1', title: 'Intake', description: 'Build the intake workflow' }],
    pricing: { items: [{ id: 'price-1', name: 'Implementation', description: 'Defined scope', quantityMilliunits: 1000, unitPriceCents: 300000 }] },
    terms: { paymentTerms: 'On acceptance' },
    workflow: { status: 'accepted', probability: 100 },
    internal: {},
  }
}

let storage: MemoryStorage
let originalWindow: typeof globalThis.window | undefined
let originalBroadcastChannel: typeof globalThis.BroadcastChannel | undefined

beforeEach(() => {
  storage = new MemoryStorage()
  originalWindow = globalThis.window
  originalBroadcastChannel = globalThis.BroadcastChannel
  const events = new EventTarget()
  Object.defineProperty(globalThis, 'window', { configurable: true, value: Object.assign(events, { localStorage: storage }) })
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })
  Object.defineProperty(globalThis, 'BroadcastChannel', { configurable: true, value: undefined })
})

afterEach(() => {
  detachWorkspaceStorageScope()
  Object.defineProperty(globalThis, 'window', { configurable: true, value: originalWindow })
  Object.defineProperty(globalThis, 'BroadcastChannel', { configurable: true, value: originalBroadcastChannel })
})

describe('cloud-authoritative workspace coordinator', () => {
  it('does not publish defaults when the authenticated owner has no authority', async () => {
    const authority = new Authority('owner-a', 1, false)
    const coordinator = new WorkspaceSaveCoordinator()
    await expect(coordinator.initialize('owner-a', authority)).resolves.toEqual({ status: 'missing' })
    expect(authority.head).toBeNull()
    expect(authority.bootstraps).toBe(0)
    expect(authority.commits).toBe(0)
    coordinator.detach()
  })

  it('commits an immutable candidate at the acknowledged revision and publishes only after acknowledgement', async () => {
    const authority = new Authority('owner-a')
    const coordinator = new WorkspaceSaveCoordinator()
    await coordinator.initialize('owner-a', authority)
    const pending = coordinator.mutate(() => activityRepository.append({ eventType: 'task.created', module: 'tasks', action: 'created', title: 'Committed' }), { kind: 'test' })
    expect(activityRepository.listNewest()).toHaveLength(0)
    await pending
    expect(coordinator.revision).toBe(2)
    expect(activityRepository.listNewest()[0].title).toBe('Committed')
    coordinator.detach()
  })

  it('rejects a stale draft, keeps the newer authority, and never overwrites it', async () => {
    const authority = new Authority('owner-a')
    const coordinator = new WorkspaceSaveCoordinator()
    await coordinator.initialize('owner-a', authority)
    authority.externalActivity('Other device')
    await expect(coordinator.mutate(() => activityRepository.append({ eventType: 'task.created', module: 'tasks', action: 'created', title: 'Stale draft' }))).rejects.toBeInstanceOf(WorkspaceConflictError)
    expect(coordinator.revision).toBe(2)
    expect(activityRepository.listNewest().map((event) => event.title)).toEqual(['Other device'])
    coordinator.detach()
  })

  it('returns one receipt for a lost response retried with the same operation id', async () => {
    const authority = new Authority('owner-a')
    const coordinator = new WorkspaceSaveCoordinator()
    await coordinator.initialize('owner-a', authority)
    authority.loseNextResponse = true
    await expect(coordinator.mutate(() => activityRepository.append({ eventType: 'task.created', module: 'tasks', action: 'created', title: 'Once' }), {}, '11111111-1111-4111-8111-111111111111')).rejects.toBeInstanceOf(WorkspaceCommitUncertainError)
    expect(coordinator.uncertainOperationIds).toEqual(['11111111-1111-4111-8111-111111111111'])
    await coordinator.retry('11111111-1111-4111-8111-111111111111')
    expect(coordinator.uncertainOperationIds).toEqual([])
    expect(authority.commits).toBe(1)
    expect(activityRepository.listNewest().filter((event) => event.title === 'Once')).toHaveLength(1)
    coordinator.detach()
  })

  it('retries a complete Finder candidate without duplicating its linked records', async () => {
    const authority = new Authority('owner-a')
    const coordinator = new WorkspaceSaveCoordinator()
    await coordinator.initialize('owner-a', authority)
    authority.loseNextResponse = true
    const finder = { id: 'finder-authority-1', companyName: 'Authority Marine', website: 'https://authority-marine.example', researchSummary: 'Published intake details require owner review.', sources: [{ url: 'https://authority-marine.example/intake' }] }
    const operationId = '22222222-2222-4222-8222-222222222222'
    await expect(coordinator.mutate(() => saveFinderResult(finder), {kind:'finder.import'}, operationId)).rejects.toBeInstanceOf(WorkspaceCommitUncertainError)
    await coordinator.retry(operationId)
    expect(leadRepository.list()).toHaveLength(1)
    expect(researchRepository.list()).toHaveLength(1)
    expect(taskRepository.list()).toHaveLength(1)
    expect(authority.commits).toBe(1)
    coordinator.detach()
  })

  it('retries an accepted proposal conversion without duplicating its proposal, client, or project', async () => {
    const authority = new Authority('owner-a')
    const coordinator = new WorkspaceSaveCoordinator()
    await coordinator.initialize('owner-a', authority)
    await coordinator.mutate(() => saveFinderResult({ id: 'finder-proposal-1', companyName: 'Proposal Marine', website: 'https://proposal-marine.example', researchSummary: 'Owner-reviewed proposal intake.', sources: [{ url: 'https://proposal-marine.example/intake' }] }))
    const lead = leadRepository.list()[0]!
    authority.loseNextResponse = true
    const operationId = '33333333-3333-4333-8333-333333333333'
    await expect(coordinator.mutate(() => proposalRepository.create(acceptedProposal(lead.id, lead.business.name)), { kind: 'proposal.accept' }, operationId)).rejects.toBeInstanceOf(WorkspaceCommitUncertainError)
    await coordinator.retry(operationId)
    expect(proposalRepository.list()).toHaveLength(1)
    expect(clientRepository.list()).toHaveLength(1)
    expect(projectRepository.list()).toHaveLength(1)
    expect(authority.commits).toBe(2)
    coordinator.detach()
  })

  it('does not report business-save failure when the acknowledged cache write fails', async () => {
    const authority = new Authority('owner-a')
    const coordinator = new WorkspaceSaveCoordinator()
    await coordinator.initialize('owner-a', authority)
    storage.failCacheWrites = true
    await expect(coordinator.mutate(() => activityRepository.append({ eventType: 'task.created', module: 'tasks', action: 'created', title: 'Cloud safe' }))).resolves.toBeTruthy()
    expect(coordinator.cacheWarning).toBeInstanceOf(Error)
    expect(activityRepository.listNewest()[0].title).toBe('Cloud safe')
    const cachedEnvelope = [...storage.data.entries()].find(([key]) => key.endsWith('.snapshot'))?.[1]
    expect(JSON.parse(cachedEnvelope!).revision).toBe(1)
    coordinator.detach()
  })

  it('reconstructs an acknowledged workspace from the owner-scoped cache while offline', async () => {
    const authority = new Authority('owner-a')
    const online = new WorkspaceSaveCoordinator()
    await online.initialize('owner-a', authority)
    await online.mutate(() => activityRepository.append({ eventType: 'task.created', module: 'tasks', action: 'created', title: 'Cached acknowledgement' }))
    online.detach()
    authority.failFetch = true
    const offline = new WorkspaceSaveCoordinator()
    const load = await offline.initialize('owner-a', authority)
    expect(load.status).toBe('offline-cache')
    expect(offline.revision).toBe(2)
    expect(activityRepository.listNewest()[0].title).toBe('Cached acknowledgement')
    offline.detach()
  })

  it('binds acknowledged caches to owner identity and detaches the prior account', async () => {
    const coordinator = new WorkspaceSaveCoordinator()
    const a = new Authority('owner-a'); a.externalActivity('Owner A')
    await coordinator.initialize('owner-a', a)
    expect(activityRepository.listNewest()[0].title).toBe('Owner A')
    const b = new Authority('owner-b'); b.externalActivity('Owner B')
    await coordinator.initialize('owner-b', b)
    expect(activityRepository.listNewest().map((event) => event.title)).toEqual(['Owner B'])
    const cacheKeys = [...storage.data.keys()].filter((key) => key.startsWith('insight-os.ack-cache.v1'))
    expect(cacheKeys.some((key) => key.includes('owner-a'))).toBe(true)
    expect(cacheKeys.some((key) => key.includes('owner-b'))).toBe(true)
    coordinator.detach()
  })

  it('rejects a server response for another owner', async () => {
    const coordinator = new WorkspaceSaveCoordinator()
    await expect(coordinator.initialize('owner-a', new Authority('owner-b'))).rejects.toThrow(/another account/)
    coordinator.detach()
  })

  it('preserves all nine legacy sections, identifiers, links, history, origin flags, and decisions while preparing migration', () => {
    const empty = createEmptyWorkspaceSnapshot()
    for (const key of insightStorageKeys) storage.setItem(key, empty.sections[key]!)
    const report = JSON.stringify({ format: 'insight-prospect-finder', version: 1, results: [{ id: 'finder-preserved', companyName: 'Preserved Company', website: 'https://preserved.example', researchSummary: 'Published workflow details preserved for review.', sources: [{ url: 'https://preserved.example/workflow', title: 'Workflow' }] }] })
    const session = createFinderReviewSession(prepareFinderReview(report))
    const imported = importFinderReviewItem(session.id, session.items[0].id).session
    const lead = leadRepository.list()[0]!
    const proposal = proposalRepository.create(acceptedProposal(lead.id, lead.business.name))
    const knowledge = knowledgeRepository.create({ content: { title: 'Preserved knowledge', summary: 'Migration evidence', tags: ['migration'] }, provenance: { kind: 'manual', sourceLabel: 'Desktop' }, processingStatus: 'ready' })
    const client = clientRepository.list()[0]!
    const project = projectRepository.list()[0]!
    const task = taskRepository.list()[0]!
    const research = researchRepository.list()[0]!
    const activity = activityRepository.listNewest()[0]!
    const migration = validateAuthoritativeWorkspace(exportLegacyLocalWorkspace())
    const section = (key: typeof insightStorageKeys[number], collection: string) => JSON.parse(migration.sections[key]!)[collection]
    expect(section('insight-os.lead-pipeline.v1', 'leads')[0]).toMatchObject({ id: lead.id, recordOrigin: 'user', revenue: { clientId: client.id, projectId: project.id } })
    expect(section('insight-os.lead-pipeline.v1', 'leads')[0].revenue.history.length).toBeGreaterThan(1)
    expect(section('insight-os.client-directory.v1', 'clients')[0].id).toBe(client.id)
    expect(section('insight-os.project-portfolio.v1', 'projects')[0]).toMatchObject({ id: project.id, leadId: lead.id, clientId: client.id })
    expect(section('insight-os.proposal-library.v1', 'proposals')[0].id).toBe(proposal.id)
    expect(JSON.parse(migration.sections['insight-os.proposal-library.v1']!).nextProposalSequence).toBe(2)
    expect(section('insight-os.knowledge-library.v1', 'entries')[0].id).toBe(knowledge.id)
    expect(section('insight-os.activity-timeline.v1', 'events')[0].id).toBe(activity.id)
    expect(section('insight-os.tasks.v1', 'tasks')[0].id).toBe(task.id)
    expect(section('insight-os.research.v1', 'records')[0]).toMatchObject({ id: research.id, leadId: lead.id })
    expect(section('insight-os.finder-reviews.v1', 'sessions')[0]).toMatchObject({ id: imported.id, items: [{ status: 'imported', linkedLeadId: lead.id, initialDuplicateAnalysis: { status: 'UNIQUE' } }] })
    expect(Object.keys(summarizeWorkspace(migration))).toHaveLength(9)
  })

  it('allows only one of two simultaneous compare-and-swap requests', async () => {
    const authority = new Authority('owner-a')
    const base = createEmptyWorkspaceSnapshot()
    const request = (id: string): WorkspaceCommitRequest => ({ workspaceId: 'primary', expectedRevision: 1, operationId: id, schemaVersion: 2, payload: base, requestHash: id.replaceAll('-', '').padEnd(64, '0').slice(0, 64) })
    const [first, second] = await Promise.all([authority.commit(request('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')), authority.commit(request('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'))])
    expect([first.status, second.status].sort()).toEqual(['conflict', 'ok'])
    expect(authority.commits).toBe(1)
  })

  it('restores against the acknowledged revision and preserves the prior version', async () => {
    const authority = new Authority('owner-a')
    const coordinator = new WorkspaceSaveCoordinator()
    await coordinator.initialize('owner-a', authority)
    const replacement = createEmptyWorkspaceSnapshot()
    const activity = JSON.parse(replacement.sections['insight-os.activity-timeline.v1']!)
    activity.events.push({ id: 'restored-event', title: 'Restored', eventType: 'workspace.restored', module: 'workspace', action: 'restored', occurredAt: '2026-09-15T12:00:00.000Z' })
    replacement.sections['insight-os.activity-timeline.v1'] = JSON.stringify(activity)
    await coordinator.mutate(() => importLocalWorkspace(replacement), { kind: 'workspace.restore' })
    expect(coordinator.revision).toBe(2)
    expect(activityRepository.listNewest()[0].id).toBe('restored-event')
    expect(authority.history.get(1)?.revision).toBe(1)
    expect(authority.history.get(2)?.revision).toBe(2)
    coordinator.detach()
  })

  it('rejects a stale restore while retaining both the previous and newer authoritative versions', async () => {
    const authority = new Authority('owner-a')
    const coordinator = new WorkspaceSaveCoordinator()
    await coordinator.initialize('owner-a', authority)
    const replacement = createEmptyWorkspaceSnapshot()
    authority.externalActivity('Newer device save')
    await expect(coordinator.mutate(() => importLocalWorkspace(replacement), { kind: 'workspace.restore' })).rejects.toBeInstanceOf(WorkspaceConflictError)
    expect(coordinator.revision).toBe(2)
    expect(activityRepository.listNewest()[0].title).toBe('Newer device save')
    expect(authority.history.get(1)?.revision).toBe(1)
    expect(authority.history.get(2)?.revision).toBe(2)
    coordinator.detach()
  })
})
