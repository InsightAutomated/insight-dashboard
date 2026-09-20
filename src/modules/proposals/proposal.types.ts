export const proposalStatuses = [
  'draft',
  'ready',
  'sent',
  'accepted',
  'declined',
  'expired',
] as const

export type ProposalStatus = (typeof proposalStatuses)[number]

export const proposalRelatedRecordTypes = [
  'none',
  'lead',
  'client',
  'project',
] as const

export type ProposalRelatedRecordType =
  (typeof proposalRelatedRecordTypes)[number]

export const proposalConfidenceOptions = ['high', 'medium', 'low'] as const
export type ProposalConfidence = (typeof proposalConfidenceOptions)[number]

export const proposalLossReasons = [
  'too-expensive',
  'no-budget',
  'competitor',
  'timing',
  'no-decision',
  'other',
] as const
export type ProposalLossReason = (typeof proposalLossReasons)[number]

export type ProposalIdentity = {
  title: string
  proposalVersion: string
  proposalTemplate?: string
  relatedRecord: {
    type: ProposalRelatedRecordType
    id?: string
    relatedProjectId?: string
  }
  businessOrOrganization: string
  primaryContactName?: string
  contactEmail?: string
  preparedBy: string
  issueDate: string
  expirationDate?: string
}

export type ProposalNarrative = {
  executiveSummary: string
  clientSituation: string
  desiredOutcome: string
  recommendedApproach: string
  howInsightWillServe: string
  howThisHelpsTheClient: string
}

export type ProposalScopeItem = {
  id: string
  title: string
  description: string
  deliverables?: string
  estimatedTimeline?: string
  estimatedHoursMilliunits?: number
}

export type ProposalPricingItem = {
  id: string
  name: string
  description: string
  quantityMilliunits: number
  unitPriceCents: number
}

export type ProposalPricing = {
  items: ProposalPricingItem[]
  discountCents?: number
  taxRateBasisPoints?: number
  recurringMonthlyCents?: number
}

export type ProposalTerms = {
  paymentTerms: string
  projectAssumptions?: string
  clientResponsibilities?: string
  exclusions?: string
  additionalTerms?: string
}

export type ProposalWorkflow = {
  probability?: number
  expectedCloseDate?: string
  status: ProposalStatus
  sentDate?: string
  decisionDate?: string
  followUpDate?: string
  internalNotes?: string
}

export type ProposalInternal = {
  internalCostCents?: number
  confidence?: ProposalConfidence
  lossReason?: ProposalLossReason
}

export type Proposal = {
  id: string
  proposalNumber: string
  identity: ProposalIdentity
  narrative: ProposalNarrative
  scopeItems: ProposalScopeItem[]
  pricing: ProposalPricing
  terms: ProposalTerms
  workflow: ProposalWorkflow
  internal: ProposalInternal
  recordOrigin: 'user'
  createdAt: string
  updatedAt: string
}

export type ProposalDraft = Omit<
  Proposal,
  'id' | 'proposalNumber' | 'recordOrigin' | 'createdAt' | 'updatedAt'
>

export const proposalStatusLabels: Record<ProposalStatus, string> = {
  draft: 'Draft',
  ready: 'Ready',
  sent: 'Sent',
  accepted: 'Accepted',
  declined: 'Declined',
  expired: 'Expired',
}

export const proposalRelatedRecordTypeLabels: Record<
  ProposalRelatedRecordType,
  string
> = {
  none: 'None',
  lead: 'Lead',
  client: 'Client',
  project: 'Project',
}

export const proposalConfidenceLabels: Record<ProposalConfidence, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

export const proposalLossReasonLabels: Record<ProposalLossReason, string> = {
  'too-expensive': 'Too Expensive',
  'no-budget': 'No Budget',
  competitor: 'Competitor',
  timing: 'Timing',
  'no-decision': 'No Decision',
  other: 'Other',
}
