import { useMemo, useState } from 'react'
import {
  GLOBAL_SEARCH_MINIMUM_QUERY_LENGTH,
  normalizeGlobalSearchQuery,
  searchGlobalRecords,
} from './globalSearch.service'
import type { GlobalSearchRecord } from './globalSearch.types'

export function useGlobalSearch(records: GlobalSearchRecord[]) {
  const [query, setQuery] = useState('')
  const normalizedQuery = normalizeGlobalSearchQuery(query)
  const hasMeaningfulQuery =
    normalizedQuery.length >= GLOBAL_SEARCH_MINIMUM_QUERY_LENGTH

  const results = useMemo(
    () => searchGlobalRecords(records, query),
    [query, records],
  )

  const knowledgeResults = results.filter(
    (result) => result.module === 'knowledge',
  )
  const leadResults = results.filter((result) => result.module === 'leads')
  const projectResults = results.filter(
    (result) => result.module === 'projects',
  )
  const clientResults = results.filter(
    (result) => result.module === 'clients',
  )
  const proposalResults = results.filter(
    (result) => result.module === 'proposals',
  )
  const taskResults = results.filter((result) => result.module === 'tasks')
  const researchResults = results.filter((result) => result.module === 'research')
  const assistantResults = results.filter((result) => result.module === 'assistant')

  return {
    query,
    results,
    knowledgeResults,
    leadResults,
    projectResults,
    clientResults,
    proposalResults,
    taskResults,
    researchResults,
    assistantResults,
    hasMeaningfulQuery,
    setQuery,
  }
}
