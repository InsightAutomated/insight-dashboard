import { normalizedCompany as compact, normalizedEmail, normalizedPhone, domain as normalizedDomain } from '../lead.identity'
import type { Lead } from '../lead.types'
import type { FinderCandidate } from './finder.contract'

export type FinderDuplicateStatus = 'EXACT MATCH' | 'PROBABLE MATCH' | 'POSSIBLE MATCH' | 'UNIQUE'
export type FinderDuplicateMatch = {
  lead: Lead
  status: Exclude<FinderDuplicateStatus, 'UNIQUE'>
  reasons: string[]
}
export type FinderDuplicateAssessment = { status: FinderDuplicateStatus; matches: FinderDuplicateMatch[] }

const statusRank: Record<FinderDuplicateStatus,number> = { UNIQUE: 0, 'POSSIBLE MATCH': 1, 'PROBABLE MATCH': 2, 'EXACT MATCH': 3 }

const finderLocation = (candidate: FinderCandidate) => candidate.result.location ?? [candidate.result.city,candidate.result.state].filter(Boolean).join(' ')
const leadLocation = (lead: Lead) => [lead.business.city,lead.business.state].filter(Boolean).join(' ') || lead.business.notes?.match(/Finder location:\s*(.+)/i)?.[1]

/** Read-only comparison used while staging review. Saving repeats the repository's canonical duplicate check. */
export function analyzeFinderCandidateDuplicates(candidate: FinderCandidate, leads: readonly Lead[]): FinderDuplicateAssessment {
  const matches = leads.filter(lead=>lead.recordOrigin!=='seed').flatMap(lead=>{
    const reasons: string[] = []
    const website=normalizedDomain(candidate.result.website), email=normalizedEmail(candidate.result.email), phone=normalizedPhone(candidate.result.phone)
    const sameName=Boolean(compact(candidate.result.companyName)) && compact(candidate.result.companyName)===compact(lead.business.name)
    const location=compact(finderLocation(candidate)), existingLocation=compact(leadLocation(lead))
    if(website && website===normalizedDomain(lead.business.website)) reasons.push('normalized website/domain')
    if(email && email===normalizedEmail(lead.primaryContact.email)) reasons.push('normalized email')
    if(phone.length>=7 && phone===normalizedPhone(lead.primaryContact.phone)) reasons.push('normalized phone')
    if(sameName && location && location===existingLocation) reasons.push('normalized company name + location')
    else if(sameName) reasons.push('normalized company name')
    if(!reasons.length) return []
    const direct=reasons.filter(reason=>['normalized website/domain','normalized email','normalized phone'].includes(reason)).length
    const nameLocation=reasons.includes('normalized company name + location')
    const status: FinderDuplicateMatch['status'] = direct>=2 || (direct>=1 && nameLocation)
      ? 'EXACT MATCH'
      : direct>=1 ? 'PROBABLE MATCH' : 'POSSIBLE MATCH'
    return [{lead,status,reasons}]
  }).sort((left,right)=>statusRank[right.status]-statusRank[left.status])
  return {status:matches[0]?.status ?? 'UNIQUE',matches}
}
