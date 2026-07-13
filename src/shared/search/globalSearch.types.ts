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

export type GlobalSearchResult =
  | KnowledgeSearchResult
  | LeadSearchResult
  | ProjectSearchResult

type GlobalSearchRecordFields = {
  titleSearchText: string
  searchableText: string
}

export type GlobalSearchRecord =
  | (KnowledgeSearchResult & GlobalSearchRecordFields)
  | (LeadSearchResult & GlobalSearchRecordFields)
  | (ProjectSearchResult & GlobalSearchRecordFields)

export type GlobalSearchSelection = Pick<
  GlobalSearchResult,
  'module' | 'entityId'
>

export const globalSearchModuleLabels = {
  knowledge: 'Knowledge',
  leads: 'Leads',
  projects: 'Projects',
} satisfies Record<GlobalSearchResult['module'], string>

export const globalSearchResultTypeLabels = {
  'knowledge-entry': 'Knowledge entry',
  lead: 'Lead',
  project: 'Project',
} satisfies Record<GlobalSearchResult['resultType'], string>
