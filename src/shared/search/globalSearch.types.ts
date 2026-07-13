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

export type GlobalSearchResult =
  | KnowledgeSearchResult
  | LeadSearchResult
  | ProjectSearchResult
  | ClientSearchResult
  | ProposalSearchResult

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
} satisfies Record<GlobalSearchResult['module'], string>

export const globalSearchResultTypeLabels = {
  'knowledge-entry': 'Knowledge entry',
  lead: 'Lead',
  project: 'Project',
  client: 'Client',
  proposal: 'Proposal',
} satisfies Record<GlobalSearchResult['resultType'], string>
