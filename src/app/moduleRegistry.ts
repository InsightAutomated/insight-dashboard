export const moduleRegistry = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'leads', label: 'Leads' },
  { id: 'clients', label: 'Clients' },
  { id: 'projects', label: 'Projects' },
  { id: 'proposals', label: 'Proposals' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'knowledge', label: 'Knowledge Engine' },
  { id: 'research', label: 'Research' },
  { id: 'assistant', label: 'AI Assistant' },
] as const

export type ModuleId = (typeof moduleRegistry)[number]['id']
