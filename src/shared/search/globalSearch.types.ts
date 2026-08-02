type BaseGlobalSearchResult = {
  id: string
  entityId: string
  title: string
  context: string
  updatedAt: string
}

export type KnowledgeSearchResult = BaseGlobalSearchResult & {
  module: 'knowledge'
  resultType: 'knowledge-entry'
}

export type LeadSearchResult = BaseGlobalSearchResult & {
  module: 'leads'
  resultType: 'lead'
}

export type ProjectSearchResult = BaseGlobalSearchResult & {
  module: 'projects'
  resultType: 'project'
}

export type ClientSearchResult = BaseGlobalSearchResult & {
  module: 'clients'
  resultType: 'client'
}

export type ProposalSearchResult = BaseGlobalSearchResult & {
  module: 'proposals'
  resultType: 'proposal'
}

export type TaskSearchResult = BaseGlobalSearchResult & { module: 'tasks'; resultType: 'task' }
export type ResearchSearchResult = BaseGlobalSearchResult & { module: 'research'; resultType: 'research-record' }

export type GlobalSearchResult =
  | KnowledgeSearchResult
  | LeadSearchResult
  | ProjectSearchResult
  | ClientSearchResult
  | ProposalSearchResult
  | TaskSearchResult
  | ResearchSearchResult

type GlobalSearchRecordFields = {
  titleSearchText: string
  searchableText: string
}

export type GlobalSearchRecord =
  | (KnowledgeSearchResult & GlobalSearchRecordFields)
  | (LeadSearchResult & GlobalSearchRecordFields)
  | (ProjectSearchResult & GlobalSearchRecordFields)
  | (ClientSearchResult & GlobalSearchRecordFields)
  | (ProposalSearchResult & GlobalSearchRecordFields)
  | (TaskSearchResult & GlobalSearchRecordFields)
  | (ResearchSearchResult & GlobalSearchRecordFields)

export type GlobalSearchSelection = Pick<
  GlobalSearchResult,
  'module' | 'entityId'
>

export const globalSearchModuleLabels = {
  knowledge: 'Knowledge',
  leads: 'Leads',
  projects: 'Projects',
  clients: 'Clients',
  proposals: 'Proposals',
  tasks: 'Tasks',
  research: 'Research',
} satisfies Record<GlobalSearchResult['module'], string>

export const globalSearchResultTypeLabels = {
  'knowledge-entry': 'Knowledge entry',
  lead: 'Lead',
  project: 'Project',
  client: 'Client',
  proposal: 'Proposal',
  task: 'Task',
  'research-record': 'Research record',
} satisfies Record<GlobalSearchResult['resultType'], string>
