import { normalizedCompany as compact, normalizedEmail, normalizedPhone, domain as normalizedDomain } from '../lead.identity'
export type HistoricalProspect = {
  companyName: string
  website?: string
  phone?: string
  email?: string
  location?: string
}

export type HistoricalMatchClass = 'EXACT MATCH' | 'PROBABLE MATCH' | 'POSSIBLE MATCH'
export type HistoricalDuplicateGroup<T extends HistoricalProspect> = {
  classification: HistoricalMatchClass
  records: T[]
  reasons: string[]
}

const rank: Record<HistoricalMatchClass,number> = { 'POSSIBLE MATCH': 1, 'PROBABLE MATCH': 2, 'EXACT MATCH': 3 }


function compare(left: HistoricalProspect, right: HistoricalProspect): { classification: HistoricalMatchClass; reasons: string[] } | undefined {
  const reasons: string[] = []
  const domain = normalizedDomain(left.website)
  const phone = normalizedPhone(left.phone)
  const email = normalizedEmail(left.email)
  const nameLocation = compact(left.companyName) && compact(left.location) && compact(left.companyName) === compact(right.companyName) && compact(left.location) === compact(right.location)
  if (domain && domain === normalizedDomain(right.website)) reasons.push('normalized website/domain')
  if (phone.length >= 7 && phone === normalizedPhone(right.phone)) reasons.push('phone')
  if (email && email === normalizedEmail(right.email)) reasons.push('email')
  if (nameLocation) reasons.push('normalized company name + location')
  if (!reasons.length) return undefined
  const direct = reasons.filter(reason => reason !== 'normalized company name + location').length
  const classification: HistoricalMatchClass = direct >= 2 || (direct >= 1 && nameLocation)
    ? 'EXACT MATCH'
    : direct === 1 ? 'PROBABLE MATCH' : 'POSSIBLE MATCH'
  return { classification, reasons }
}

/** Read-only grouping: records are referenced for review, never merged or mutated. */
export function analyzeHistoricalProspectDuplicates<T extends HistoricalProspect>(records: readonly T[]) {
  const parents = records.map((_,index) => index)
  const edges: { left: number; right: number; classification: HistoricalMatchClass; reasons: string[] }[] = []
  const root = (index: number): number => parents[index] === index ? index : (parents[index] = root(parents[index]))
  const connect = (left: number,right: number) => { const a=root(left),b=root(right); if(a!==b) parents[b]=a }
  for (let left=0;left<records.length;left++) for (let right=left+1;right<records.length;right++) {
    const match = compare(records[left],records[right])
    if (!match) continue
    edges.push({left,right,...match})
    connect(left,right)
  }
  const members = new Map<number,number[]>()
  records.forEach((_,index) => { const key=root(index); members.set(key,[...(members.get(key) ?? []),index]) })
  const duplicateGroups: HistoricalDuplicateGroup<T>[] = [...members.values()].filter(indexes => indexes.length > 1).map(indexes => {
    const related = edges.filter(edge => indexes.includes(edge.left) && indexes.includes(edge.right))
    const classification = related.reduce<HistoricalMatchClass>((best,edge) => rank[edge.classification] > rank[best] ? edge.classification : best,'POSSIBLE MATCH')
    return { classification, records: indexes.map(index => records[index]), reasons: [...new Set(related.flatMap(edge => edge.reasons))] }
  })
  const duplicateIndexes = new Set([...members.values()].filter(indexes => indexes.length > 1).flat())
  return {
    records: [...records],
    duplicateGroups,
    uniqueRecords: records.filter((_,index) => !duplicateIndexes.has(index)),
  }
}
