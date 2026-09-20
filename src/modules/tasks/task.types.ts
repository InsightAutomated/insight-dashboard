export const taskStatuses = ['open', 'in-progress', 'waiting', 'completed', 'cancelled'] as const
export type TaskStatus = typeof taskStatuses[number]
export const taskPriorities = ['low', 'normal', 'high', 'urgent'] as const
export type TaskPriority = typeof taskPriorities[number]
export const taskRelatedTypes = ['none', 'lead', 'client', 'project', 'proposal'] as const
export type TaskRelatedType = typeof taskRelatedTypes[number]
export type Task = {
  managedLeadId?: string;
  id: string; title: string; relatedType: TaskRelatedType; relatedId?: string; relatedLabel?: string
  dueDate?: string; priority: TaskPriority; status: TaskStatus; notes?: string; createdAt: string; updatedAt: string
}
export type TaskDraft = Omit<Task, 'id' | 'createdAt' | 'updatedAt'>
export const taskStatusLabels: Record<TaskStatus, string> = { open: 'Open', 'in-progress': 'In Progress', waiting: 'Waiting', completed: 'Completed', cancelled: 'Cancelled' }
export const taskPriorityLabels: Record<TaskPriority, string> = { low: 'Low', normal: 'Normal', high: 'High', urgent: 'Urgent' }
export const taskRelatedTypeLabels: Record<TaskRelatedType, string> = { none: 'None', lead: 'Lead', client: 'Client', project: 'Project', proposal: 'Proposal' }
