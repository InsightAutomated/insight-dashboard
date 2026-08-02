import { starterLeads } from './lead.seed'
import type { Lead, LeadDraft } from './lead.types'

const STORAGE_KEY = 'insight-os.lead-pipeline.v1'
const STORAGE_VERSION = 1

type StoredLeadPipeline = {
  version: typeof STORAGE_VERSION
  initializedAt: string
  leads: Lead[]
}

export class LeadStorageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LeadStorageError'
  }
}

function createId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }

  return `lead-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function readStoredPipeline(): StoredLeadPipeline | null {
  try {
    const storedValue = window.localStorage.getItem(STORAGE_KEY)

    if (storedValue === null) {
      return null
    }

    const pipeline = JSON.parse(storedValue) as StoredLeadPipeline

    if (
      pipeline.version !== STORAGE_VERSION ||
      !Array.isArray(pipeline.leads) ||
      typeof pipeline.initializedAt !== 'string'
    ) {
      throw new Error('The saved lead pipeline has an unsupported format.')
    }

    return { ...pipeline, leads: pipeline.leads.map(normalizeLead) }
  } catch (error) {
    if (error instanceof LeadStorageError) {
      throw error
    }

    throw new LeadStorageError(
      'The saved lead pipeline could not be read. Your browser storage may be unavailable or corrupted.',
    )
  }
}

function normalizeLead(lead: Lead): Lead {
  const legacyStage = lead.pipeline.stage as string
  const stage = legacyStage === 'qualified'
    ? 'discovery'
    : legacyStage === 'proposal'
      ? 'proposal-sent'
      : legacyStage
  return {
    ...lead,
    business: { ...lead.business },
    primaryContact: { ...lead.primaryContact },
    pipeline: { ...lead.pipeline, stage: stage as Lead['pipeline']['stage'], owner: lead.pipeline.owner ?? 'Steve' },
    provenance: { ...lead.provenance },
  }
}

function writeStoredPipeline(pipeline: StoredLeadPipeline) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pipeline))
  } catch {
    throw new LeadStorageError(
      'The lead pipeline could not be saved. Check that browser storage is available and has free space.',
    )
  }
}

function initializePipeline(): StoredLeadPipeline {
  const pipeline: StoredLeadPipeline = {
    version: STORAGE_VERSION,
    initializedAt: new Date().toISOString(),
    leads: starterLeads.map((lead) => ({
      ...lead,
      business: { ...lead.business },
      primaryContact: { ...lead.primaryContact },
      pipeline: { ...lead.pipeline },
      provenance: { ...lead.provenance },
    })),
  }

  writeStoredPipeline(pipeline)
  return pipeline
}

export const leadRepository = {
  list(): Lead[] {
    const pipeline = readStoredPipeline() ?? initializePipeline()
    return pipeline.leads
  },

  create(draft: LeadDraft): Lead {
    const pipeline = readStoredPipeline() ?? initializePipeline()
    const now = new Date().toISOString()
    const lead: Lead = {
      id: createId(),
      business: draft.business,
      primaryContact: draft.primaryContact,
      pipeline: draft.pipeline,
      provenance: {
        ...draft.provenance,
        capturedAt: draft.provenance.capturedAt ?? now,
      },
      recordOrigin: 'user',
      createdAt: now,
      updatedAt: now,
    }

    writeStoredPipeline({
      ...pipeline,
      leads: [lead, ...pipeline.leads],
    })

    return lead
  },

  update(id: string, draft: LeadDraft): Lead {
    const pipeline = readStoredPipeline() ?? initializePipeline()
    const existing = pipeline.leads.find((lead) => lead.id === id)
    if (!existing) throw new LeadStorageError('The lead could not be found.')
    const updated: Lead = {
      ...existing,
      business: draft.business,
      primaryContact: draft.primaryContact,
      pipeline: draft.pipeline,
      provenance: { ...draft.provenance, capturedAt: draft.provenance.capturedAt ?? existing.provenance.capturedAt },
      updatedAt: new Date().toISOString(),
    }
    writeStoredPipeline({ ...pipeline, leads: pipeline.leads.map((lead) => lead.id === id ? updated : lead) })
    return updated
  },

  remove(id: string) {
    const pipeline = readStoredPipeline() ?? initializePipeline()
    writeStoredPipeline({ ...pipeline, leads: pipeline.leads.filter((lead) => lead.id !== id) })
  },

  importMany(drafts: LeadDraft[]) {
    const pipeline = readStoredPipeline() ?? initializePipeline()
    const now = new Date().toISOString()
    const leads = drafts.map((draft, index): Lead => ({
      id: createId(), business: draft.business, primaryContact: draft.primaryContact,
      pipeline: draft.pipeline,
      provenance: { ...draft.provenance, capturedAt: draft.provenance.capturedAt ?? now },
      recordOrigin: 'user', createdAt: new Date(Date.now() + index).toISOString(), updatedAt: now,
    }))
    writeStoredPipeline({ ...pipeline, leads: [...leads, ...pipeline.leads] })
    return leads
  },
}
