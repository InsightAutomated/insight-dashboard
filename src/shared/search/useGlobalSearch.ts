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

  return {
    query,
    results,
    knowledgeResults,
    leadResults,
    hasMeaningfulQuery,
    setQuery,
  }
}
