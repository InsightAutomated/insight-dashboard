export const moduleRegistry = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'clients', label: 'Clients' },
  { id: 'projects', label: 'Projects' },
  { id: 'knowledge', label: 'Knowledge Engine' },
  { id: 'research', label: 'Research' },
] as const

export type ModuleId = (typeof moduleRegistry)[number]['id']
