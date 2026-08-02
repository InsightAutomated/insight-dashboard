export const leadStages = [
  'new',
  'researching',
  'ready-for-outreach',
  'contacted',
  'follow-up',
  'discovery',
  'proposal-sent',
  'negotiation',
  'won',
  'lost',
  'inactive',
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
  estimatedValueCents?: number
  lastContactDate?: string
  nextFollowUpDate?: string
  nextAction?: string
  owner?: string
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
  'ready-for-outreach': 'Ready for Outreach',
  contacted: 'Contacted',
  'follow-up': 'Follow-up',
  discovery: 'Discovery',
  'proposal-sent': 'Proposal Sent',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
  inactive: 'Inactive',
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
