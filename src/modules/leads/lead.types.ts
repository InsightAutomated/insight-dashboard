export const leadStages = [
  'new',
  'researching',
  'qualified',
  'ready-for-outreach',
  'contacted',
  'follow-up',
  'replied',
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
  role?: string
  socialLinks?: string[]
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
  estimatedMonthlyCents?: number
  probability?: number
  expectedCloseDate?: string
  meetingDate?: string
  recommendedService?: string
  lossReason?: string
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
  revenue?: LeadRevenue
  recordOrigin: 'seed' | 'user'
  createdAt: string
  updatedAt: string
}

export type LeadDraft = {
  revenue?: LeadRevenue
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
  qualified: 'Qualified',
  replied: 'Replied',
  'ready-for-outreach': 'Ready for Outreach',
  contacted: 'Contacted',
  'follow-up': 'Follow-up',
  discovery: 'Meeting / Discovery',
  'proposal-sent': 'Proposal Sent',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
  inactive: 'Nurture',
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

export type ScoreComponent = { points: number; evidence: string }
export type LeadScore = { total: number; components: Record<string, ScoreComponent>; adjustment: number; explanation: string }
export type LeadEvent = { id: string; at: string; description: string; fromStage?: LeadStage; toStage?: LeadStage }
export const outreachMethods = ['email', 'phone', 'in-person', 'referral', 'social'] as const
export type Outreach = { id: string; method: typeof outreachMethods[number]; status: 'draft' | 'sent' | 'replied'; message: string; createdAt: string; sentDate?: string; response?: string; responseHandled?: boolean; followUpDate?: string }
export type LeadRevenue = {
  score?: LeadScore
  history?: LeadEvent[]
  outreach?: Outreach[]
  lastResearchedDate?: string
  researchSummary?: string
  painPoints?: string
  opportunities?: string
  clientId?: string
  projectId?: string
  reviewedDuplicateIds?: string[]
}
