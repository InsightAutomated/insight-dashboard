import { leadStages, leadStatuses, leadSourceKinds, type Lead, type LeadDraft, type LeadStage, type LeadScore, type ScoreComponent } from './lead.types'
import { domain, normalizedCompany as company, normalizedPhone as phone, normalizedEmail } from './lead.identity'
export { domain } from './lead.identity'
export const scoreFactors: Record<string, { label: string; max: number }> = {
  inefficiency: { label: 'Operational inefficiency', max: 10 }, admin: { label: 'Manual administration', max: 10 },
  website: { label: 'Website friction', max: 5 }, intake: { label: 'Intake friction', max: 10 },
  automation: { label: 'Automation gap', max: 10 }, size: { label: 'Business size fit', max: 5 },
  budget: { label: 'Ability to pay', max: 10 }, access: { label: 'Decision-maker access', max: 10 },
  industry: { label: 'Industry fit', max: 10 }, urgency: { label: 'Urgency', max: 5 },
  referral: { label: 'Relationship / referral', max: 5 }, roi: { label: 'ROI opportunity', max: 10 },
}
export function scoreProspect(components: Record<string, ScoreComponent>, adjustment = 0, explanation = ''): LeadScore {
  if (!Number.isInteger(adjustment) || Math.abs(adjustment) > 100) throw new Error('Score adjustment must be an integer from -100 to 100.')
  if (adjustment && !explanation.trim()) throw new Error('Explain the manual score adjustment.')
  let sum = 0
  for (const [key, component] of Object.entries(components)) {
    if (!scoreFactors[key] || !Number.isInteger(component.points) || component.points < 0 || component.points > scoreFactors[key].max) throw new Error('Invalid score component.')
    if (component.points && !component.evidence.trim()) throw new Error(`Add evidence for ${scoreFactors[key].label}.`)
    sum += component.points
  }
  return { total: Math.max(0, Math.min(100, sum + adjustment)), components, adjustment, explanation }
}
export function localDate(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}` }
export function daysFromToday(days: number, now = new Date()) { const date = new Date(now); date.setDate(date.getDate()+days); return localDate(date) }
export function validDate(value?: string) { if (!value) return true; return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(`${value}T12:00:00Z`).toISOString().slice(0,10) === value }
export function duplicateMatches(draft: LeadDraft, leads: Lead[], excludeId?: string) {
  return leads.filter(l => l.id !== excludeId && l.recordOrigin !== 'seed').map(lead => {
    const reasons: string[] = []
    if (domain(draft.business.website) && domain(draft.business.website) === domain(lead.business.website)) reasons.push('website/domain')
    if (company(draft.business.name) && company(draft.business.name) === company(lead.business.name)) reasons.push('company name')
    if (normalizedEmail(draft.primaryContact.email) && normalizedEmail(draft.primaryContact.email) === normalizedEmail(lead.primaryContact.email)) reasons.push('email')
    if (phone(draft.primaryContact.phone).length >= 7 && phone(draft.primaryContact.phone) === phone(lead.primaryContact.phone)) reasons.push('phone')
    return { lead, reasons, strong: reasons.includes('website/domain') || reasons.length > 1 }
  }).filter(match => match.reasons.length)
}
export function validateLead(draft: LeadDraft) {
  if (!draft.business?.name || draft.business.name.trim().length < 2) throw new Error('Enter a company name with at least two characters.')
  if (!leadStages.includes(draft.pipeline.stage) || !leadStatuses.includes(draft.pipeline.status) || !leadSourceKinds.includes(draft.provenance.kind)) throw new Error('Invalid stage, status, or source.')
  if (draft.primaryContact.email && !/^\S+@\S+\.\S+$/.test(draft.primaryContact.email)) throw new Error('Enter a valid email.')
  if (draft.primaryContact.phone && phone(draft.primaryContact.phone).length < 7) throw new Error('Enter a valid phone number.')
  for (const value of [draft.business.website, ...(draft.primaryContact.socialLinks ?? [])]) if (value && !/^https?:\/\//i.test(value)) throw new Error('Website and social links must use http or https.')
  if (draft.business.website && !domain(draft.business.website)) throw new Error('Invalid website.')
  for (const value of [draft.pipeline.estimatedValueCents, draft.pipeline.estimatedMonthlyCents]) if (value !== undefined && (!Number.isSafeInteger(value) || value < 0)) throw new Error('Revenue must be a nonnegative amount with at most two decimal places.')
  for (const value of [draft.pipeline.nextFollowUpDate, draft.pipeline.lastContactDate, draft.pipeline.expectedCloseDate, draft.pipeline.meetingDate]) if (!validDate(value)) throw new Error('Enter valid calendar dates.')
  if (draft.provenance.capturedAt && Number.isNaN(Date.parse(draft.provenance.capturedAt))) throw new Error('Enter a valid discovered date.')
  const probability = draft.pipeline.probability
  if (probability !== undefined && (!Number.isFinite(probability) || probability < 0 || probability > 100)) throw new Error('Probability must be between 0 and 100.')
  if (draft.revenue?.score) scoreProspect(draft.revenue.score.components, draft.revenue.score.adjustment, draft.revenue.score.explanation)
}
export const stageProbability: Record<LeadStage, number> = { new: 5, researching: 10, qualified: 20, 'ready-for-outreach': 25, contacted: 30, 'follow-up': 30, replied: 40, discovery: 50, 'proposal-sent': 65, negotiation: 80, won: 100, lost: 0, inactive: 0 }
export const stageActions: Record<LeadStage,string> = { new: 'Research this company', researching: 'Verify operational friction and sources', qualified: 'Choose an outreach angle', 'ready-for-outreach': 'Review and send outreach', contacted: 'Check for a response', 'follow-up': 'Follow up with the decision-maker', replied: 'Review reply and agree the next step', discovery: 'Confirm meeting and prepare questions', 'proposal-sent': 'Follow up on proposal', negotiation: 'Resolve terms and agree a close date', won: 'Begin client onboarding', lost: 'Record the loss reason', inactive: 'Set a nurture review date' }
export const isActiveOpportunity = (lead: Lead) => lead.recordOrigin !== 'seed' && lead.pipeline.status === 'active' && !['won','lost','inactive'].includes(lead.pipeline.stage)
export type AttentionFilter = 'all' | 'overdue' | 'today' | 'week' | 'no-action' | 'cold' | 'replies' | 'meetings' | 'closing' | 'duplicates'
export function needsAttention(lead: Lead, filter: AttentionFilter, now = new Date()) {
  if (filter === 'all') return true
  // Nurture is outside the revenue forecast, but a scheduled nurture review is
  // still actionable and must not disappear from the owner's follow-up queues.
  if (lead.recordOrigin === 'seed' || lead.pipeline.status !== 'active' || ['won','lost'].includes(lead.pipeline.stage)) return false
  const today = localDate(now), due = lead.pipeline.nextFollowUpDate
  if (filter === 'overdue') return !!due && due < today
  if (filter === 'today') return due === today
  if (filter === 'week') return !!due && due >= today && due <= daysFromToday(7,now)
  if (filter === 'no-action') return !lead.pipeline.nextAction?.trim() || !due
  if (filter === 'cold') return (lead.pipeline.estimatedValueCents ?? 0) >= 100000 && (lead.pipeline.lastContactDate ?? lead.createdAt.slice(0,10)) <= daysFromToday(-14,now)
  if (filter === 'replies') return (lead.revenue?.outreach ?? []).some(o=>o.status==='replied'&&!o.responseHandled) || (lead.pipeline.stage==='replied' && !(lead.revenue?.outreach ?? []).some(o=>o.status==='replied'))
  if (filter === 'meetings') return !!lead.pipeline.meetingDate && lead.pipeline.meetingDate >= today && lead.pipeline.meetingDate <= daysFromToday(7,now)
  if (filter === 'closing') return lead.pipeline.stage === 'negotiation' || (!!lead.pipeline.expectedCloseDate && lead.pipeline.expectedCloseDate <= daysFromToday(7,now))
  return false
}
export function revenueTotals(leads: Lead[], activeClientIds?: Set<string>) {
  const real = leads.filter(l => l.recordOrigin !== 'seed'), active = real.filter(isActiveOpportunity), won = real.filter(l => l.pipeline.stage === 'won'), lost = real.filter(l => l.pipeline.stage === 'lost')
  const sum = (items: Lead[], key: 'estimatedValueCents'|'estimatedMonthlyCents') => items.reduce((n,l) => n+(l.pipeline[key] ?? 0),0)
  const weighted = (key: 'estimatedValueCents'|'estimatedMonthlyCents') => active.reduce((n,l) => n+Math.round((l.pipeline[key] ?? 0)*(l.pipeline.probability ?? stageProbability[l.pipeline.stage])/100),0)
  return { active: active.length, pipeline: sum(active,'estimatedValueCents'), weighted: weighted('estimatedValueCents'), expectedImplementation: weighted('estimatedValueCents'), expectedMonthly: weighted('estimatedMonthlyCents'), pipelineMonthly: sum(active,'estimatedMonthlyCents'), won: sum(won,'estimatedValueCents'), lost: sum(lost,'estimatedValueCents'), currentMonthly: sum(won.filter(l => l.revenue?.clientId && (!activeClientIds || activeClientIds.has(l.revenue.clientId))),'estimatedMonthlyCents'), customers: new Set(real.map(l=>l.revenue?.clientId).filter(Boolean)).size }
}
