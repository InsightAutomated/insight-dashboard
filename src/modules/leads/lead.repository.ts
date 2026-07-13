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

    return pipeline
  } catch (error) {
    if (error instanceof LeadStorageError) {
      throw error
    }

    throw new LeadStorageError(
      'The saved lead pipeline could not be read. Your browser storage may be unavailable or corrupted.',
    )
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
}
