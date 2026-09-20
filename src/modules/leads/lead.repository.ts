import { workspaceStorage, workspaceTransaction, WorkspaceBusyError } from '../../shared/workspaceStorage'
import { starterLeads } from './lead.seed'
import { connectWonClient, syncFollowUpTask } from './lead.lifecycle'
import { duplicateMatches, scoreProspect, stageActions, validateLead } from './lead.rules'
import type { Lead, LeadDraft, LeadEvent } from './lead.types'
const KEY = 'insight-os.lead-pipeline.v1'
type Store = { version: 1; initializedAt: string; leads: Lead[] }
export class LeadStorageError extends Error {}
export class DuplicateLeadError extends LeadStorageError {}
function event(description: string, extra: Partial<LeadEvent> = {}): LeadEvent { return { id: crypto.randomUUID(), at: new Date().toISOString(), description, ...extra } }
function normalize(lead: Lead): Lead {
  if (!lead.id || !lead.business?.name || !lead.pipeline || !lead.primaryContact || !lead.provenance) throw new Error('Invalid prospect record.')
  const stage = (lead.pipeline.stage as string) === 'proposal' ? 'proposal-sent' : lead.pipeline.stage
  return { ...lead, pipeline: { ...lead.pipeline, stage, owner: lead.pipeline.owner ?? 'Steve' }, revenue: { ...lead.revenue, history: lead.revenue?.history ?? [], outreach: lead.revenue?.outreach ?? [] } }
}
function read(): Store {
  try {
    const raw = workspaceStorage.getItem(KEY)
    if (raw === null) return { version: 1, initializedAt: new Date().toISOString(), leads: starterLeads.map(normalize) }
    const data = JSON.parse(raw) as Store
    if (data.version !== 1 || !Array.isArray(data.leads) || typeof data.initializedAt !== 'string') throw new Error('Unsupported format')
    return { ...data, leads: data.leads.map(normalize) }
  } catch (error) { if (error instanceof WorkspaceBusyError) throw error; throw new LeadStorageError('Prospects could not be read. Existing data was preserved; check storage or restore a backup.') }
}
function write(store: Store) { workspaceStorage.setItem(KEY, JSON.stringify(store)) }
function checked(draft: LeadDraft): LeadDraft {
  validateLead(draft)
  return { ...draft, business: { ...draft.business, name: draft.business.name.trim() }, pipeline: { ...draft.pipeline }, revenue: { ...draft.revenue, score: draft.revenue?.score ? scoreProspect(draft.revenue.score.components, draft.revenue.score.adjustment, draft.revenue.score.explanation) : undefined } }
}
function assertDuplicates(draft: LeadDraft, leads: Lead[], id?: string) {
  const matches = duplicateMatches(draft, leads, id).filter(m => m.strong && !draft.revenue?.reviewedDuplicateIds?.includes(m.lead.id))
  if (matches.length) throw new DuplicateLeadError(`Possible duplicate: ${matches.map(m => `${m.lead.business.name} (${m.reasons.join(', ')})`).join('; ')}. Open the existing prospect or explicitly review as separate businesses.`)
}
export const leadRepository = {
  list(): Lead[] { return read().leads },
  create(input: LeadDraft): Lead { return workspaceTransaction(() => {
    const store = read(), draft = checked(input), now = new Date().toISOString()
    assertDuplicates(draft,store.leads)
    let lead: Lead = { ...draft, id: crypto.randomUUID(), provenance: { ...draft.provenance, capturedAt: draft.provenance.capturedAt ?? now }, recordOrigin: 'user', createdAt: now, updatedAt: now, revenue: { ...draft.revenue, history: [event('Prospect created', { toStage: draft.pipeline.stage })] } }
    lead.pipeline.nextAction ||= stageActions[lead.pipeline.stage]
    lead = connectWonClient(lead)
    write({ ...store, leads: [lead,...store.leads] })
    syncFollowUpTask(lead)
    return read().leads.find(l=>l.id===lead.id)!
  }) },
  update(id: string, input: LeadDraft, description?: string): Lead { return workspaceTransaction(() => {
    const store = read(), old = store.leads.find(l=>l.id===id)
    if (!old) throw new LeadStorageError('Prospect not found.')
    if (old.pipeline.stage === 'won' && old.revenue?.clientId && input.pipeline.stage !== 'won') throw new LeadStorageError('A converted opportunity must remain Won. Update or archive the linked client if the contract later becomes inactive.')
    const draft = checked({ ...input, revenue: { ...old.revenue, ...input.revenue } })
    assertDuplicates(draft,store.leads,id)
    const stageChanged = old.pipeline.stage !== draft.pipeline.stage
    if (stageChanged && (!draft.pipeline.nextAction || draft.pipeline.nextAction === old.pipeline.nextAction)) draft.pipeline.nextAction = stageActions[draft.pipeline.stage]
    const events: LeadEvent[] = []
    if (stageChanged) events.push(event(`Stage changed: ${old.pipeline.stage} → ${draft.pipeline.stage}`, { fromStage: old.pipeline.stage, toStage: draft.pipeline.stage }))
    if (JSON.stringify(old.revenue?.score) !== JSON.stringify(draft.revenue?.score)) events.push(event(`Score changed: ${old.revenue?.score?.total ?? 0} → ${draft.revenue?.score?.total ?? 0}`))
    if (old.pipeline.nextFollowUpDate !== draft.pipeline.nextFollowUpDate) events.push(event(`Follow-up ${draft.pipeline.nextFollowUpDate ? `scheduled for ${draft.pipeline.nextFollowUpDate}` : 'cleared'}`))
    events.push(event(description || 'Prospect updated'))
    let lead: Lead = { ...old, ...draft, provenance: { ...draft.provenance, capturedAt: draft.provenance.capturedAt ?? old.provenance.capturedAt }, updatedAt: new Date().toISOString(), revenue: { ...draft.revenue, history: [...(old.revenue?.history ?? []), ...events] } }
    lead = connectWonClient(lead)
    if (!old.revenue?.clientId && lead.revenue?.clientId) lead.revenue.history!.push(event('Converted to client; linked project and retained prospect history'))
    write({ ...store, leads: store.leads.map(l=>l.id===id ? lead : l) })
    syncFollowUpTask(lead)
    return read().leads.find(l=>l.id===id)!
  }) },
  recordActivity(id: string, description: string) {
    const store = read(), old = store.leads.find(l=>l.id===id)
    if (!old) throw new LeadStorageError('The related prospect no longer exists.')
    write({ ...store, leads: store.leads.map(l=>l.id===id ? { ...l, revenue: { ...l.revenue, history: [...(l.revenue?.history ?? []),event(description)] } } : l) })
  },
  remove(id: string) { const lead = read().leads.find(l=>l.id===id); if (!lead) throw new LeadStorageError('Prospect not found.'); return this.update(id, { ...lead, pipeline: { ...lead.pipeline, status: 'archived' } }, 'Prospect archived; history and relationships retained') },
  importMany(drafts: LeadDraft[]) { return workspaceTransaction(() => drafts.map(draft=>this.create(draft))) },
}
