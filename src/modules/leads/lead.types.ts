export const leadStages = [
  'new',
  'researching',
  'contacted',
  'qualified',
  'proposal',
  'won',
  'lost',
] as const

export type LeadStage = (typeof leadStages)[number]

export const leadStatuses = ['active', 'on-hold', 'archived'] as const

export type LeadStatus = (typeof leadStatuses)[number]

export const leadSourceKinds = [
  'manual',
  'referral',
  'website',
  'email',
  'event',
  'social',
  'other',
] as const

export type LeadSourceKind = (typeof leadSourceKinds)[number]

export type LeadBusiness = {
  name: string
  website?: string
  city?: string
  state?: string
  industry?: string
  notes?: string
}

export type LeadContact = {
  name?: string
  email?: string
  phone?: string
}

export type LeadProvenance = {
  kind: LeadSourceKind
  sourceLabel?: string
  capturedAt: string
  externalId?: string
  metadata?: Record<string, string>
}

export type LeadPipeline = {
  stage: LeadStage
  status: LeadStatus
}

export type Lead = {
  id: string
  business: LeadBusiness
  primaryContact: LeadContact
  pipeline: LeadPipeline
  provenance: LeadProvenance
  recordOrigin: 'seed' | 'user'
  createdAt: string
  updatedAt: string
}

export type LeadDraft = {
  business: LeadBusiness
  primaryContact: LeadContact
  pipeline: LeadPipeline
  provenance: Omit<LeadProvenance, 'capturedAt'> & {
    capturedAt?: string
  }
}

export const leadStageLabels: Record<LeadStage, string> = {
  new: 'New',
  researching: 'Researching',
  contacted: 'Contacted',
  qualified: 'Qualified',
  proposal: 'Proposal',
  won: 'Won',
  lost: 'Lost',
}

export const leadStatusLabels: Record<LeadStatus, string> = {
  active: 'Active',
  'on-hold': 'On hold',
  archived: 'Archived',
}

export const leadSourceKindLabels: Record<LeadSourceKind, string> = {
  manual: 'Manual',
  referral: 'Referral',
  website: 'Website',
  email: 'Email',
  event: 'Event',
  social: 'Social',
  other: 'Other',
}
