export const clientStatuses = ['active', 'inactive', 'former', 'archived'] as const

export type ClientStatus = (typeof clientStatuses)[number]

export const clientHealthOptions = [
  'excellent',
  'healthy',
  'needs-attention',
  'at-risk',
] as const

export type ClientHealth = (typeof clientHealthOptions)[number]

export const preferredContactMethods = [
  'email',
  'text',
  'cell-phone',
  'office-phone',
  'in-person',
  'video-call',
  'other',
] as const

export type PreferredContactMethod = (typeof preferredContactMethods)[number]

export type ClientCompany = {
  name: string
  dba?: string
  industry?: string
  website?: string
  address?: string
  city?: string
  state?: string
  zip?: string
  serviceArea?: string
  timeZone?: string
  yearsInBusiness?: number
}

export type ClientContact = {
  firstName: string
  lastName: string
  preferredName?: string
  position?: string
  cellPhone?: string
  officePhone?: string
  email?: string
  birthday?: string
  anniversary?: string
  preferredContactMethod?: PreferredContactMethod
  bestTimeToContact?: string
  communicationFrequency?: string
  preferredMeetingLocation?: string
}

export type ClientRelationshipProfile = {
  about?: string
  serveBetter?: string
  communicationStyle?: string
  favoriteTopics?: string
  thingsToRemember?: string
  thingsToAvoid?: string
}

export type ClientPersonalProfile = {
  spouseOrPartner?: string
  children?: string
  childrensBirthdays?: string
  pets?: string
  petNames?: string
  favoriteSportsTeams?: string
  favoriteRestaurants?: string
  favoriteCoffee?: string
  hobbies?: string
  militaryService?: string
  communityOrganizations?: string
  importantDates?: string
}

export type ClientBusinessProfile = {
  businessGoals?: string
  currentChallenges?: string
  shortTermGoals?: string
  longTermGoals?: string
  biggestBottleneck?: string
  growthPriorities?: string
  technologyComfortLevel?: string
}

export type ClientInsightRelationship = {
  referredBy?: string
  referralSource?: string
  introducedBy?: string
  clientSince?: string
  firstMeeting?: string
  lastMeeting?: string
  lastFollowUp?: string
  notes?: string
}

export type ClientProvenance = {
  kind: 'manual'
  capturedAt: string
  sourceLabel?: string
  externalId?: string
  metadata?: Record<string, string>
}

export type Client = {
  id: string
  company: ClientCompany
  primaryContact: ClientContact
  relationshipProfile: ClientRelationshipProfile
  personalProfile: ClientPersonalProfile
  businessProfile: ClientBusinessProfile
  insightRelationship: ClientInsightRelationship
  status: ClientStatus
  health?: ClientHealth
  provenance: ClientProvenance
  recordOrigin: 'user'
  createdAt: string
  updatedAt: string
}

export type ClientDraft = Omit<
  Client,
  'id' | 'recordOrigin' | 'createdAt' | 'updatedAt' | 'provenance'
> & {
  provenance?: Omit<ClientProvenance, 'capturedAt'> & { capturedAt?: string }
}

export const clientStatusLabels: Record<ClientStatus, string> = {
  active: 'Active',
  inactive: 'Inactive',
  former: 'Former',
  archived: 'Archived',
}

export const clientHealthLabels: Record<ClientHealth, string> = {
  excellent: 'Excellent',
  healthy: 'Healthy',
  'needs-attention': 'Needs Attention',
  'at-risk': 'At Risk',
}

export const preferredContactMethodLabels: Record<PreferredContactMethod, string> = {
  email: 'Email',
  text: 'Text',
  'cell-phone': 'Cell phone',
  'office-phone': 'Office phone',
  'in-person': 'In person',
  'video-call': 'Video call',
  other: 'Other',
}
