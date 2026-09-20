import { workspaceTransaction } from '../../../shared/workspaceStorage'
import { activityRepository } from '../../../shared/activity/activity.repository'
import { researchRepository } from '../../research/research.repository'
import type { ResearchFinding } from '../../research/research.types'
import { leadRepository } from '../lead.repository'
import { duplicateMatches, scoreProspect } from '../lead.rules'
import { normalizeFinderResult, type ConfirmedFinderProspect } from './finder.contract'

export type FinderSaveResult = ConfirmedFinderProspect | {status:'strong-match'|'possible-match'; matches:ReturnType<typeof duplicateMatches>}
export type FinderSaveChoice = { existingLeadId?: string; reviewedWeakIds?: string[] }

function evidenceKey(findings: readonly ResearchFinding[] = []) {
  return JSON.stringify(findings.map(finding => JSON.stringify([finding.category, finding.kind, finding.text, finding.sourceUrl ?? null])).sort())
}

/** Sole save boundary: revalidate and recheck matches inside the existing business transaction. */
export function saveFinderResult(raw: unknown, choice: FinderSaveChoice = {}): FinderSaveResult {
  const candidate=normalizeFinderResult(raw)
  // Finder V1 permits short summaries; the internal research model requires five characters.
  const researchSummary = candidate.summary.length >= 5 ? candidate.summary : `${candidate.result.companyName}: ${candidate.summary}`
  return workspaceTransaction(()=>{
    const leads=leadRepository.list(), matches=duplicateMatches(candidate.draft,leads)
    const existing=choice.existingLeadId ? leads.find(lead=>lead.id===choice.existingLeadId) : undefined
    if(choice.existingLeadId && (!existing || !matches.some(match=>match.lead.id===existing.id))) throw new Error('The selected matching prospect is no longer available. Review the matches again.')
    if(!existing) {
      if(matches.some(match=>match.strong)) return {status:'strong-match',matches}
      if(matches.some(match=>!choice.reviewedWeakIds?.includes(match.lead.id))) return {status:'possible-match',matches}
    }
    if(!existing && choice.reviewedWeakIds) candidate.draft.revenue={...candidate.draft.revenue,reviewedDuplicateIds:matches.map(match=>match.lead.id)}
    const resultId=candidate.result.id
    // Generated IDs can differ between historical versions; unchanged evidence is still a replay.
    const prior=existing && researchRepository.list().find(record=>record.leadId===existing.id && record.sourceName==='Prospect Finder' && record.summary===researchSummary && evidenceKey(record.findings)===evidenceKey(candidate.findings))
    const primaryContact = existing && {
      ...existing.primaryContact,
      name:existing.primaryContact.name || candidate.draft.primaryContact.name,
      role:existing.primaryContact.role || candidate.draft.primaryContact.role,
      email:existing.primaryContact.email || candidate.draft.primaryContact.email,
      phone:existing.primaryContact.phone || candidate.draft.primaryContact.phone,
      socialLinks:[...new Set([...(existing.primaryContact.socialLinks??[]),...(candidate.draft.primaryContact.socialLinks??[])])],
    }
    if(prior && JSON.stringify(primaryContact)===JSON.stringify(existing.primaryContact)) return {status:'already-saved',lead:existing}
    // Existing identity, stage, schedule, score and curated summaries are preserved. Only empty contact fields are filled.
    let lead=existing ? leadRepository.update(existing.id,{
      ...existing,
      primaryContact:primaryContact!,
      revenue:{...existing.revenue,score:existing.revenue?.score ? scoreProspect(existing.revenue.score.components,existing.revenue.score.adjustment,existing.revenue.score.explanation) : candidate.draft.revenue?.score},
    },'Prospect Finder result reviewed; existing prospect details preserved') : leadRepository.create(candidate.draft)
    if (!prior) researchRepository.create({leadId:lead.id,title:`Prospect Finder: ${candidate.result.companyName}`,summary:researchSummary,category:'client-opportunity',status:'reviewing',priority:'normal',tags:['prospect-finder',`finder-result:${resultId}`],sourceName:'Prospect Finder',sourceUrl:candidate.result.sources?.[0]?.url,findings:candidate.findings,businessApplication:candidate.result.automationOpportunities}, {preserveLeadSummary:true})
    leadRepository.recordActivity(lead.id,`Prospect Finder ${prior?'contact details updated':existing?'research attached':'imported'} (${resultId}); review sources and score before outreach`)
    activityRepository.append({eventType:existing?'lead.updated':'lead.created',module:'leads',action:existing?'updated':'created',entityId:lead.id,title:`Prospect Finder: ${lead.business.name}`,description:prior?'Finder contact details updated; existing research retained.':existing?'Finder research attached; existing prospect retained.':'Finder prospect saved; review research and qualify.',metadata:{source:'Prospect Finder',finderResultId:resultId}})
    lead=leadRepository.list().find(record=>record.id===lead.id)!
    return {status:existing?'updated':'saved',lead}
  })
}
