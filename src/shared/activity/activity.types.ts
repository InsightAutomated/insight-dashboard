export const activityEventTypes = [
  'knowledge.entry.created',
  'lead.created',
  'project.created',
  'client.created',
  'proposal.created',
] as const

export type ActivityEventType = (typeof activityEventTypes)[number]

export type ActivityModule =
  | 'knowledge'
  | 'leads'
  | 'projects'
  | 'clients'
  | 'proposals'
export type ActivityAction = 'created'

export type ActivityMetadataValue = string | number | boolean

export type ActivityEvent = {
  id: string
  eventType: ActivityEventType
  module: ActivityModule
  action: ActivityAction
  title: string
  description?: string
  entityId?: string
  occurredAt: string
  metadata?: Record<string, ActivityMetadataValue>
}

export type ActivityEventDraft = Omit<
  ActivityEvent,
  'id' | 'occurredAt'
> & {
  occurredAt?: string
}

export const activityModuleLabels: Record<ActivityModule, string> = {
  knowledge: 'Knowledge',
  leads: 'Leads',
  projects: 'Projects',
  clients: 'Clients',
  proposals: 'Proposals',
}

export const activityActionLabels: Record<ActivityAction, string> = {
  created: 'Created',
}
