import { workspaceStorage, workspaceTransaction, WorkspaceBusyError } from '../../shared/workspaceStorage'
import { leadRepository } from '../leads/lead.repository'
import { localDate } from '../leads/lead.rules'
import { researchStatuses, researchCategories, researchPriorities, findingCategories, type ResearchDraft, type ResearchRecord } from './research.types'
const KEY = 'insight-os.research.v1'
type Store = { version: 1; records: ResearchRecord[] }
function read(): Store { try { const raw = workspaceStorage.getItem(KEY); if (!raw) return { version: 1, records: [] }; const data = JSON.parse(raw) as Store; if (data.version !== 1 || !Array.isArray(data.records)) throw new Error(); return data } catch (error) { if (error instanceof WorkspaceBusyError) throw error; throw new Error('Research records could not be read.') } }
function write(store: Store) { workspaceStorage.setItem(KEY,JSON.stringify(store)) }
function validate(draft: ResearchDraft) {
  if (draft.title.trim().length < 2 || draft.summary.trim().length < 5 || !researchStatuses.includes(draft.status) || !researchCategories.includes(draft.category) || !researchPriorities.includes(draft.priority)) throw new Error('Enter a research title, summary, and valid status/category/priority.')
  for (const url of [draft.sourceUrl, ...(draft.findings ?? []).map(f=>f.sourceUrl)]) if (url && !/^https?:\/\//i.test(url)) throw new Error('Source links must use http or https.')
  if (draft.findings?.some(f=>!findingCategories.includes(f.category)||!['fact','inference','unverified'].includes(f.kind)||!f.text.trim())) throw new Error('Every finding needs text, a category, and an evidence classification.')
  if (draft.findings?.some(f => f.kind === 'fact' && !f.sourceUrl)) throw new Error('Facts require a source link; otherwise mark as unverified or inference.')
}
function link(record: ResearchRecord, preserveLeadSummary = false) {
  if (!record.leadId) return
  const lead = leadRepository.list().find(l=>l.id===record.leadId)
  if (!lead) throw new Error('The related prospect no longer exists.')
  leadRepository.update(lead.id, { ...lead, revenue: { ...lead.revenue, lastResearchedDate: localDate(), researchSummary: preserveLeadSummary && lead.revenue?.researchSummary ? lead.revenue.researchSummary : record.summary } }, `Research saved: ${record.title}`)
}
export const researchRepository = {
  list: () => read().records,
  create(draft: ResearchDraft, options: { preserveLeadSummary?: boolean } = {}): ResearchRecord { return workspaceTransaction(() => { validate(draft); const store=read(), now=new Date().toISOString(); const record={ ...draft, id:crypto.randomUUID(), createdAt:now, updatedAt:now }; write({ ...store, records:[record,...store.records] }); link(record, options.preserveLeadSummary); return record }) },
  update(id: string,draft: ResearchDraft): ResearchRecord { return workspaceTransaction(() => { validate(draft); const store=read(), old=store.records.find(r=>r.id===id); if (!old) throw new Error('Research record not found.'); const record={...draft,id,createdAt:old.createdAt,updatedAt:new Date().toISOString()}; write({...store,records:store.records.map(r=>r.id===id?record:r)}); link(record); return record }) },
  remove(id: string) { return workspaceTransaction(() => { const store=read(), old=store.records.find(r=>r.id===id); if (old?.leadId) leadRepository.recordActivity(old.leadId,`Research removed: ${old.title}`); write({...store,records:store.records.filter(r=>r.id!==id)}) }) },
}
