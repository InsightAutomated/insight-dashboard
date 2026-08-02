export const projectTypes = [
  'client',
  'internal',
  'training',
  'personal',
  'product',
  'other',
] as const

export type ProjectType = (typeof projectTypes)[number]

export const projectStatuses = [
  'planned',
  'active',
  'on-hold',
  'completed',
  'cancelled',
] as const

export type ProjectStatus = (typeof projectStatuses)[number]

export const projectPriorities = [
  'low',
  'medium',
  'high',
  'critical',
] as const

export type ProjectPriority = (typeof projectPriorities)[number]

export type ProjectSchedule = {
  startDate: string
  targetDate?: string
}

export type Project = {
  id: string
  name: string
  description: string
  type: ProjectType
  status: ProjectStatus
  priority: ProjectPriority
  owner: string
  clientOrOrganization?: string
  clientId?: string
  leadId?: string
  valueCents?: number
  nextStep?: string
  schedule: ProjectSchedule
  notes?: string
  tags: string[]
  recordOrigin: 'seed' | 'user'
  createdAt: string
  updatedAt: string
}

export type ProjectDraft = Omit<
  Project,
  'id' | 'recordOrigin' | 'createdAt' | 'updatedAt'
>

export const projectTypeLabels: Record<ProjectType, string> = {
  client: 'Client',
  internal: 'Internal',
  training: 'Training',
  personal: 'Personal',
  product: 'Product',
  other: 'Other',
}

export const projectStatusLabels: Record<ProjectStatus, string> = {
  planned: 'Planned',
  active: 'Active',
  'on-hold': 'On hold',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const projectPriorityLabels: Record<ProjectPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
}
