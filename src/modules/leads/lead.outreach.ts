import { leadRepository } from './lead.repository'
import { localDate, validDate } from './lead.rules'
import { outreachMethods, type Outreach } from './lead.types'
export function saveOutreach(leadId: string, input: Omit<Outreach,'id'|'createdAt'>, id?: string) {
  if (!outreachMethods.includes(input.method) || !['draft','sent','replied'].includes(input.status) || !input.message.trim()) throw new Error('Choose a method, status, and enter a message or call note.')
  if (!validDate(input.sentDate) || !validDate(input.followUpDate)) throw new Error('Enter valid contact and follow-up dates.')
  if (input.status !== 'draft' && !input.sentDate) throw new Error('Record the date this contact actually happened.')
  if (input.status === 'replied' && !input.response?.trim()) throw new Error('Record the response before marking replied.')
  const lead = leadRepository.list().find(l=>l.id===leadId)
  if (!lead) throw new Error('Prospect not found.')
  const old=lead.revenue?.outreach?.find(o=>o.id===id)
  const entry: Outreach={...input,id:id ?? crypto.randomUUID(),createdAt:old?.createdAt ?? new Date().toISOString()}
  const outreach=old ? lead.revenue!.outreach!.map(o=>o.id===id?entry:o) : [...(lead.revenue?.outreach ?? []),entry]
  const advanced=['discovery','proposal-sent','negotiation','won','lost','inactive'].includes(lead.pipeline.stage)
  return leadRepository.update(leadId,{...lead,revenue:{...lead.revenue,outreach},pipeline:{...lead.pipeline,stage:advanced || input.status==='draft'?lead.pipeline.stage:input.status==='replied'?'replied':['contacted','follow-up'].includes(lead.pipeline.stage)?'follow-up':'contacted',lastContactDate:input.status==='draft'?lead.pipeline.lastContactDate:[lead.pipeline.lastContactDate||'',input.sentDate||localDate()].sort().at(-1),nextFollowUpDate:input.followUpDate || lead.pipeline.nextFollowUpDate}},`${input.method} outreach ${input.status}`)
}
