export type GlobalSearchModule = 'knowledge' | 'leads' | 'projects' | 'clients' | 'proposals' | 'tasks' | 'research' | 'assistant'
export type GlobalSearchResultType = 'knowledge-entry' | 'lead' | 'project' | 'client' | 'proposal' | 'task' | 'research-record' | 'activity-event' | 'conversation-message'
export type GlobalSearchResult = { id: string; entityId: string; title: string; context: string; updatedAt: string; module: GlobalSearchModule; resultType: GlobalSearchResultType }
export type GlobalSearchRecord = GlobalSearchResult & { titleSearchText: string; searchableText: string }
export type GlobalSearchSelection = Pick<GlobalSearchResult, 'module' | 'entityId'>
export const globalSearchModuleLabels: Record<GlobalSearchModule, string> = { knowledge: 'Knowledge', leads: 'Leads', projects: 'Projects', clients: 'Clients', proposals: 'Proposals', tasks: 'Tasks', research: 'Research', assistant: 'Conversations' }
export const globalSearchResultTypeLabels: Record<GlobalSearchResultType, string> = { 'knowledge-entry': 'Knowledge entry', lead: 'Lead', project: 'Project', client: 'Client', proposal: 'Proposal', task: 'Task', 'research-record': 'Research record', 'activity-event': 'Activity', 'conversation-message': 'Conversation' }
