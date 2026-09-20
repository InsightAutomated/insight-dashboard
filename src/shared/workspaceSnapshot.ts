import { readLegacyStorageItem, workspaceStorage, workspaceTransaction } from './workspaceStorage'
import { validDate as validDateForRestore, validateLead } from '../modules/leads/lead.rules'
import { outreachMethods as outreachMethodsForRestore, type Lead } from '../modules/leads/lead.types'
import { validateFinderReviewSession } from '../modules/leads/finder/finder.review.repository'

export const workspaceSectionCollections = {
  'insight-os.lead-pipeline.v1': 'leads',
  'insight-os.client-directory.v1': 'clients',
  'insight-os.project-portfolio.v1': 'projects',
  'insight-os.proposal-library.v1': 'proposals',
  'insight-os.knowledge-library.v1': 'entries',
  'insight-os.activity-timeline.v1': 'events',
  'insight-os.tasks.v1': 'tasks',
  'insight-os.research.v1': 'records',
  'insight-os.finder-reviews.v1': 'sessions',
} as const

const optionalFullSections = new Set<StorageKey>(['insight-os.finder-reviews.v1'])

export type StorageKey = keyof typeof workspaceSectionCollections
type StoredRecord = Record<string, unknown> & { id: string }
type ParsedSection = { version: 1; initializedAt?: string; [key: string]: unknown }
export type WorkspaceSnapshot = {
  format: 'insight-os-workspace'
  version: 2
  exportedAt: string
  sections: Record<StorageKey, string | null>
}
export type WorkspaceRestoreResult = { mode: 'full' | 'legacy-partial'; sections: string[] }
export type WorkspaceSummary = Record<(typeof workspaceSectionCollections)[StorageKey], number>

export const insightStorageKeys = Object.keys(workspaceSectionCollections) as StorageKey[]
const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const isHttpUrl = (value: unknown) => {
  if (value === undefined) return true
  if (typeof value !== 'string') return false
  try { return ['http:', 'https:'].includes(new URL(value).protocol) } catch { return false }
}
const hasString = (record: Record<string, unknown>, key: string) => typeof record[key] === 'string' && Boolean((record[key] as string).trim())
const isValidDateValue = (value: unknown) => value === undefined || (typeof value === 'string' && validDateForRestore(value))

export function exportLocalWorkspace(): WorkspaceSnapshot {
  const exportedAt = new Date().toISOString()
  return {
    format: 'insight-os-workspace',
    version: 2,
    exportedAt,
    sections: Object.fromEntries(insightStorageKeys.map((key) => {
      const value = workspaceStorage.getItem(key)
      if (value === null && key === 'insight-os.finder-reviews.v1') return [key, JSON.stringify({ version: 1, initializedAt: exportedAt, sessions: [] })]
      return [key, value]
    })) as WorkspaceSnapshot['sections'],
  }
}

function emptySection(key: StorageKey, initializedAt: string) {
  const collection = workspaceSectionCollections[key]
  return JSON.stringify({
    version: 1,
    initializedAt,
    [collection]: [],
    ...(collection === 'proposals' ? { nextProposalSequence: 1 } : {}),
  })
}

export function createEmptyWorkspaceSnapshot(now = new Date().toISOString()): WorkspaceSnapshot {
  return {
    format: 'insight-os-workspace',
    version: 2,
    exportedAt: now,
    sections: Object.fromEntries(insightStorageKeys.map((key) => [key, emptySection(key, now)])) as WorkspaceSnapshot['sections'],
  }
}

/** Reads the pre-cloud, unscoped browser keys without changing or deleting them. */
export function exportLegacyLocalWorkspace(now = new Date().toISOString()): WorkspaceSnapshot {
  const empty = createEmptyWorkspaceSnapshot(now)
  return {
    ...empty,
    sections: Object.fromEntries(insightStorageKeys.map((key) => [key, readLegacyStorageItem(key) ?? empty.sections[key]])) as WorkspaceSnapshot['sections'],
  }
}

export function hasLegacyLocalWorkspace() {
  return insightStorageKeys.some((key) => readLegacyStorageItem(key) !== null)
}

function extractSections(input: unknown): { mode: WorkspaceRestoreResult['mode']; sections: Partial<Record<StorageKey, string | null>> } {
  if (!isObject(input)) throw new Error('This file is not an Insight OS workspace backup.')
  if (input.format === 'insight-os-workspace') {
    if (input.version !== 2 || typeof input.exportedAt !== 'string' || !isObject(input.sections)) throw new Error('This Insight OS backup version is not supported.')
    const unknown = Object.keys(input.sections).filter((key) => !insightStorageKeys.includes(key as StorageKey))
    if (unknown.length) throw new Error(`Unknown backup section: ${unknown[0]}.`)
    const sections = { ...input.sections } as Partial<Record<StorageKey, string | null>>
    for (const key of insightStorageKeys) {
      if (key in sections) continue
      if (optionalFullSections.has(key)) sections[key] = null
      else throw new Error(`Full backup is missing section: ${workspaceSectionCollections[key]}.`)
    }
    return { mode: 'full', sections: sections as Record<StorageKey, string | null> }
  }
  const sections: Partial<Record<StorageKey, string | null>> = {}
  for (const key of insightStorageKeys) if (key in input) sections[key] = input[key] as string | null
  return { mode: 'legacy-partial', sections }
}

function parseSection(key: StorageKey, raw: unknown): { raw: string; store: ParsedSection; records: StoredRecord[] } | null {
  const name = workspaceSectionCollections[key]
  if (raw === null) return null
  if (typeof raw !== 'string') throw new Error(`Invalid backup section: ${name}.`)
  let store: ParsedSection
  try {
    store = JSON.parse(raw) as ParsedSection
  } catch {
    throw new Error(`Invalid JSON in backup section: ${name}.`)
  }
  if (!isObject(store) || store.version !== 1 || !Array.isArray(store[name])) throw new Error(`Unsupported backup format: ${name}.`)
  const records = store[name] as StoredRecord[]
  if (records.some((record) => !isObject(record) || typeof record.id !== 'string' || !record.id) || new Set(records.map((record) => record.id)).size !== records.length) throw new Error(`Invalid or duplicate record IDs: ${name}.`)
  if (!['tasks', 'records'].includes(name) && typeof store.initializedAt !== 'string') throw new Error(`Missing backup initialization date: ${name}.`)
  if (name === 'proposals' && (!Number.isSafeInteger(store.nextProposalSequence) || (store.nextProposalSequence as number) < 1)) throw new Error('Invalid proposal number sequence.')
  validateRecords(name, records)
  return { raw, store, records }
}

function validateRecords(name: (typeof workspaceSectionCollections)[StorageKey], records: StoredRecord[]) {
  for (const record of records) {
    if (name === 'leads') {
      const lead = record as unknown as Lead
      validateLead({ ...lead, pipeline: { ...lead.pipeline, stage: (lead.pipeline.stage as string) === 'proposal' ? 'proposal-sent' : lead.pipeline.stage } })
      if (!['seed', 'user'].includes(lead.recordOrigin) || typeof lead.createdAt !== 'string' || typeof lead.updatedAt !== 'string') throw new Error('Invalid prospect in backup.')
      if (lead.revenue && ((lead.revenue.history !== undefined && !Array.isArray(lead.revenue.history)) || (lead.revenue.outreach !== undefined && !Array.isArray(lead.revenue.outreach)) || (lead.revenue.reviewedDuplicateIds !== undefined && !Array.isArray(lead.revenue.reviewedDuplicateIds)))) throw new Error('Invalid prospect history or outreach in backup.')
      for (const event of lead.revenue?.history ?? []) if (!event.id || !event.description || Number.isNaN(Date.parse(event.at))) throw new Error('Invalid prospect history in backup.')
      for (const outreach of lead.revenue?.outreach ?? []) if (!outreach.id || !outreachMethodsForRestore.includes(outreach.method) || !['draft','sent','replied'].includes(outreach.status) || !outreach.message || Number.isNaN(Date.parse(outreach.createdAt))) throw new Error('Invalid prospect outreach in backup.')
    }
    if (name === 'clients') {
      if (!isObject(record.company) || !hasString(record.company, 'name') || !isObject(record.primaryContact) || !isObject(record.relationshipProfile) || !isObject(record.personalProfile) || !isObject(record.businessProfile) || !isObject(record.insightRelationship) || !isObject(record.provenance) || !['active', 'inactive', 'former', 'archived'].includes(String(record.status)) || !isHttpUrl(record.company.website) || (record.primaryContact.email !== undefined && (typeof record.primaryContact.email !== 'string' || !/^\S+@\S+\.\S+$/.test(record.primaryContact.email)))) throw new Error('Invalid client in backup.')
    }
    if (name === 'projects') {
      if (!hasString(record, 'name') || typeof record.description !== 'string' || !['client', 'internal', 'training', 'personal', 'product', 'other'].includes(String(record.type)) || !['planned', 'active', 'on-hold', 'completed', 'cancelled'].includes(String(record.status)) || !['low', 'medium', 'high', 'critical'].includes(String(record.priority)) || !isObject(record.schedule) || !hasString(record.schedule, 'startDate') || !isValidDateValue(record.schedule.startDate) || !isValidDateValue(record.schedule.targetDate) || !Array.isArray(record.tags) || (record.valueCents !== undefined && (!Number.isSafeInteger(record.valueCents) || (record.valueCents as number) < 0))) throw new Error('Invalid project in backup.')
    }
    if (name === 'proposals') {
      if (!isObject(record.identity) || !hasString(record.identity, 'title') || !isObject(record.identity.relatedRecord) || !['none', 'lead', 'client', 'project'].includes(String(record.identity.relatedRecord.type)) || !hasString(record, 'proposalNumber') || !isObject(record.narrative) || !Array.isArray(record.scopeItems) || !isObject(record.pricing) || !Array.isArray(record.pricing.items) || !isObject(record.terms) || !isObject(record.workflow) || !['draft', 'ready', 'sent', 'accepted', 'declined', 'expired'].includes(String(record.workflow.status)) || !isObject(record.internal)) throw new Error('Invalid proposal in backup.')
      for (const item of record.pricing.items as Record<string, unknown>[]) if (!isObject(item) || !hasString(item, 'name') || !Number.isSafeInteger(item.quantityMilliunits) || (item.quantityMilliunits as number) <= 0 || !Number.isSafeInteger(item.unitPriceCents) || (item.unitPriceCents as number) < 0) throw new Error('Invalid proposal pricing in backup.')
    }
    if (name === 'entries') {
      if (!isObject(record.content) || !hasString(record.content, 'title') || !Array.isArray(record.content.tags) || !isObject(record.provenance) || !isHttpUrl(record.provenance.sourceUrl) || !isObject(record.processing)) throw new Error('Invalid knowledge entry in backup.')
    }
    if (name === 'tasks' && (!hasString(record, 'title') || !['open', 'in-progress', 'waiting', 'completed', 'cancelled'].includes(String(record.status)) || !['none', 'lead', 'client', 'project', 'proposal'].includes(String(record.relatedType)) || !isValidDateValue(record.dueDate) || (record.relatedType !== 'none' && !hasString(record,'relatedId')) || (record.managedLeadId !== undefined && (record.relatedType !== 'lead' || record.managedLeadId !== record.relatedId)))) throw new Error('Invalid task in backup.')
    if (name === 'records' && (!hasString(record, 'title') || typeof record.summary !== 'string' || !Array.isArray(record.tags) || !hasString(record, 'category') || !hasString(record, 'status') || !isHttpUrl(record.sourceUrl) || (record.findings !== undefined && !Array.isArray(record.findings)))) throw new Error('Invalid research in backup.')
    if (name === 'records') for (const finding of (record.findings ?? []) as Record<string,unknown>[]) if (!isObject(finding) || !hasString(finding,'text') || !['fact','inference','unverified'].includes(String(finding.kind)) || !isHttpUrl(finding.sourceUrl)) throw new Error('Invalid research finding in backup.')
    if (name === 'events' && (!hasString(record, 'title') || !hasString(record, 'eventType') || !hasString(record, 'module') || !hasString(record, 'action') || !hasString(record, 'occurredAt') || Number.isNaN(Date.parse(record.occurredAt as string)))) throw new Error('Invalid activity in backup.')
    if (name === 'sessions') validateFinderReviewSession(record)
  }
}

function validateRelationships(parsed: Map<StorageKey, ReturnType<typeof parseSection>>) {
  const ids = (key: StorageKey) => new Set(parsed.get(key)?.records.map((record) => record.id) ?? [])
  const leads = ids('insight-os.lead-pipeline.v1'), clients = ids('insight-os.client-directory.v1'), projects = ids('insight-os.project-portfolio.v1'), proposals = ids('insight-os.proposal-library.v1')
  const requireId = (exists: Set<string>, id: unknown, label: string) => { if (typeof id === 'string' && id && !exists.has(id)) throw new Error(`Backup contains a broken ${label} relationship.`) }
  for (const lead of parsed.get('insight-os.lead-pipeline.v1')?.records ?? []) if (isObject(lead.revenue)) { requireId(clients, lead.revenue.clientId, 'prospect-to-client'); requireId(projects, lead.revenue.projectId, 'prospect-to-project') }
  for (const project of parsed.get('insight-os.project-portfolio.v1')?.records ?? []) { requireId(leads, project.leadId, 'project-to-prospect'); requireId(clients, project.clientId, 'project-to-client') }
  for (const proposal of parsed.get('insight-os.proposal-library.v1')?.records ?? []) {
    const related = isObject(proposal.identity) && isObject(proposal.identity.relatedRecord) ? proposal.identity.relatedRecord : {}
    if (related.type === 'lead') requireId(leads, related.id, 'proposal-to-prospect')
    if (related.type === 'client') requireId(clients, related.id, 'proposal-to-client')
    if (related.type === 'project') requireId(projects, related.id, 'proposal-to-project')
  }
  for (const task of parsed.get('insight-os.tasks.v1')?.records ?? []) {
    if (task.relatedType === 'lead') requireId(leads, task.relatedId, 'task-to-prospect')
    if (task.relatedType === 'client') requireId(clients, task.relatedId, 'task-to-client')
    if (task.relatedType === 'project') requireId(projects, task.relatedId, 'task-to-project')
    if (task.relatedType === 'proposal') requireId(proposals, task.relatedId, 'task-to-proposal')
  }
  for (const research of parsed.get('insight-os.research.v1')?.records ?? []) requireId(leads, research.leadId, 'research-to-prospect')
  for (const session of parsed.get('insight-os.finder-reviews.v1')?.records ?? []) {
    for (const item of Array.isArray(session.items) ? session.items as Record<string, unknown>[] : []) requireId(leads, item.linkedLeadId, 'Finder-review-to-prospect')
  }
}

export function importLocalWorkspace(input: unknown): WorkspaceRestoreResult {
  const extracted = extractSections(input)
  const parsed = new Map<StorageKey, ReturnType<typeof parseSection>>()
  for (const key of insightStorageKeys) if (key in extracted.sections) parsed.set(key, parseSection(key, extracted.sections[key]))
  if (!parsed.size) throw new Error('No supported workspace sections were found.')
  if (extracted.mode === 'full') validateRelationships(parsed)
  workspaceTransaction(() => {
    if (extracted.mode === 'legacy-partial') {
      // Partial backups retain omitted sections. Validate the resulting workspace,
      // including Finder review links, before replacing any of its records.
      const combined = new Map(parsed)
      for (const key of insightStorageKeys) if (!combined.has(key)) combined.set(key, parseSection(key, workspaceStorage.getItem(key)))
      validateRelationships(combined)
    }
    for (const [key, section] of parsed) {
      if (section) workspaceStorage.setItem(key, section.raw)
      else workspaceStorage.removeItem(key)
    }
  })
  return { mode: extracted.mode, sections: [...parsed.keys()].map((key) => workspaceSectionCollections[key]) }
}

/** Validates and materializes all nine sections for cloud authority/cache use. */
export function validateAuthoritativeWorkspace(input: unknown): WorkspaceSnapshot {
  const extracted = extractSections(input)
  if (extracted.mode !== 'full') throw new Error('An authoritative workspace must contain all nine sections.')
  const source = input as WorkspaceSnapshot
  const initializedAt = typeof source.exportedAt === 'string' ? source.exportedAt : new Date().toISOString()
  const sections = Object.fromEntries(insightStorageKeys.map((key) => [key, extracted.sections[key] ?? emptySection(key, initializedAt)])) as WorkspaceSnapshot['sections']
  const parsed = new Map<StorageKey, ReturnType<typeof parseSection>>()
  for (const key of insightStorageKeys) parsed.set(key, parseSection(key, sections[key]))
  validateRelationships(parsed)
  return {
    format: 'insight-os-workspace',
    version: 2,
    exportedAt: initializedAt,
    sections,
  }
}

export function summarizeWorkspace(input: unknown): WorkspaceSummary {
  const snapshot = validateAuthoritativeWorkspace(input)
  return Object.fromEntries(insightStorageKeys.map((key) => {
    const parsed = parseSection(key, snapshot.sections[key])
    return [workspaceSectionCollections[key], parsed?.records.length ?? 0]
  })) as WorkspaceSummary
}
