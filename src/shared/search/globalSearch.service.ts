import type {
  GlobalSearchRecord,
  GlobalSearchResult,
} from './globalSearch.types'

export const GLOBAL_SEARCH_MINIMUM_QUERY_LENGTH = 2

export function normalizeGlobalSearchQuery(query: string) {
  return query.trim().toLowerCase()
}

export function searchGlobalRecords(
  records: GlobalSearchRecord[],
  query: string,
): GlobalSearchResult[] {
  const normalizedQuery = normalizeGlobalSearchQuery(query)

  if (normalizedQuery.length < GLOBAL_SEARCH_MINIMUM_QUERY_LENGTH) {
    return []
  }

  return records
    .filter((record) => record.searchableText.includes(normalizedQuery))
    .sort((first, second) => {
      const firstTitle = first.titleSearchText
      const secondTitle = second.titleSearchText
      const firstRank = firstTitle.startsWith(normalizedQuery)
        ? 0
        : firstTitle.includes(normalizedQuery)
          ? 1
          : 2
      const secondRank = secondTitle.startsWith(normalizedQuery)
        ? 0
        : secondTitle.includes(normalizedQuery)
          ? 1
          : 2

      if (firstRank !== secondRank) {
        return firstRank - secondRank
      }

      const dateDifference =
        new Date(second.updatedAt).getTime() -
        new Date(first.updatedAt).getTime()

      return dateDifference || first.title.localeCompare(second.title)
    })
    .map(toGlobalSearchResult)
}

function toGlobalSearchResult(
  record: GlobalSearchRecord,
): GlobalSearchResult {
  const sharedResult = {
    id: record.id,
    entityId: record.entityId,
    title: record.title,
    context: record.context,
    updatedAt: record.updatedAt,
  }

  if (record.module === 'knowledge') {
    return {
      ...sharedResult,
      module: 'knowledge',
      resultType: 'knowledge-entry',
    }
  }

  if (record.module === 'leads') {
    return {
      ...sharedResult,
      module: 'leads',
      resultType: 'lead',
    }
  }

  if (record.module === 'clients') {
    return {
      ...sharedResult,
      module: 'clients',
      resultType: 'client',
    }
  }

  if (record.module === 'proposals') {
    return {
      ...sharedResult,
      module: 'proposals',
      resultType: 'proposal',
    }
  }

  return {
    ...sharedResult,
    module: 'projects',
    resultType: 'project',
  }
}
