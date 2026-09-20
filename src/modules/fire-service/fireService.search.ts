import type { FireRequirement, FireServiceFilter, NfpaRecord } from './fireService.types'

function normalize(value: unknown) {
  return String(value ?? '').toLowerCase().replaceAll('§', ' ').replace(/\s+/g, ' ').trim()
}

function compact(value: unknown) {
  return normalize(value).replace(/[^a-z0-9]/g, '')
}

export function searchRequirements(records: FireRequirement[], query: string, filters: FireServiceFilter[]) {
  const text = normalize(query)
  const citation = compact(query)
  return records.filter((record) => {
    if (filters.length && !filters.some((filter) => record.categories.includes(filter))) return false
    if (!text) return true
    const haystack = normalize(Object.values(record).flat().join(' '))
    return haystack.includes(text) || (citation.length >= 3 && compact(haystack).includes(citation)) || text.split(' ').filter(Boolean).every((token) => haystack.includes(token))
  }).sort((left, right) => {
    const leftExact = citation.length >= 3 && compact(left.citation) === citation ? 1 : 0
    const rightExact = citation.length >= 3 && compact(right.citation) === citation ? 1 : 0
    return rightExact - leftExact
  })
}

export function searchNfpa(records: NfpaRecord[], query: string, filters: FireServiceFilter[]) {
  if (filters.length && !filters.includes('NFPA')) return []
  const text = normalize(query)
  const citation = compact(query)
  return records.filter((record) => {
    if (!text) return true
    const haystack = normalize(Object.values(record).join(' '))
    return haystack.includes(text) || (citation.length >= 3 && compact(haystack).includes(citation)) || text.split(' ').filter(Boolean).every((token) => haystack.includes(token))
  })
}
