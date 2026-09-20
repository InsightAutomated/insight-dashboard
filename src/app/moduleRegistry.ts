export const moduleRegistry = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'leads', label: 'Leads' },
  { id: 'clients', label: 'Clients' },
  { id: 'projects', label: 'Projects' },
  { id: 'proposals', label: 'Proposals' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'knowledge', label: 'Knowledge Engine' },
  { id: 'fire_service', label: 'Fire Service Compliance' },
  { id: 'research', label: 'Research' },
  { id: 'assistant', label: 'AI Assistant' },
  { id: 'gateway', label: 'System & API Usage' },
  { id: 'capture', label: 'Capture' },
] as const

export type ModuleId = (typeof moduleRegistry)[number]['id']
