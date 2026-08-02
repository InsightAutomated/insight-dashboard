export const activityEventTypes = [
  'knowledge.entry.created',
  'lead.created',
  'lead.updated',
  'lead.deleted',
  'lead.converted',
  'follow-up.scheduled',
  'project.created',
  'project.updated',
  'project.deleted',
  'client.created',
  'client.updated',
  'client.deleted',
  'proposal.created',
  'proposal.updated',
  'task.created',
  'task.completed',
  'research.created',
  'research.updated',
] as const

export type ActivityEventType = (typeof activityEventTypes)[number]

export type ActivityModule =
  | 'knowledge'
  | 'leads'
  | 'projects'
  | 'clients'
  | 'proposals'
  | 'tasks'
  | 'research'
export type ActivityAction = 'created' | 'updated' | 'deleted' | 'completed' | 'converted'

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
  tasks: 'Tasks',
  research: 'Research',
}

export const activityActionLabels: Record<ActivityAction, string> = {
  created: 'Created',
  updated: 'Updated',
  deleted: 'Deleted',
  completed: 'Completed',
  converted: 'Converted',
}
