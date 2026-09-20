import { exportLocalWorkspace, importLocalWorkspace } from '../../shared/workspaceSnapshot'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { leadRepository, DuplicateLeadError } from './lead.repository'
import { clientRepository } from '../clients/client.repository'
import { projectRepository } from '../projects/project.repository'
import { taskRepository } from '../tasks/task.repository'
import { researchRepository } from '../research/research.repository'
import { proposalRepository } from '../proposals/proposal.repository'
import { activityRepository } from '../../shared/activity/activity.repository'
import { knowledgeRepository } from '../knowledge/knowledge.repository'
import { workspaceStorage, workspaceTransaction, WorkspaceBusyError } from '../../shared/workspaceStorage'
import { safeHttpUrl } from '../../shared/safeUrl'
import { scoreProspect, revenueTotals, needsAttention, daysFromToday, duplicateMatches } from './lead.rules'
import { saveOutreach } from './lead.outreach'
import { importLeadsCsv, exportLeadsCsv } from './lead.csv'
import type { Lead, LeadDraft } from './lead.types'
import type { ProposalDraft } from '../proposals/proposal.types'
let data: Map<string,string>
let storage: {getItem:Mock<(key:string)=>string|null>;setItem:Mock<(key:string,value:string)=>void>;removeItem:Mock<(key:string)=>void>}
const draft = (name='Practical Plumbing'): LeadDraft => ({business:{name,website:`https://${name.toLowerCase().replaceAll(' ','')}.test`},primaryContact:{name:'Owner',email:`owner@${name.toLowerCase().replaceAll(' ','')}.test`},pipeline:{stage:'new',status:'active',estimatedValueCents:200000,estimatedMonthlyCents:25000,nextFollowUpDate:'2026-09-16'},provenance:{kind:'manual'}})
const proposal = (lead:Lead,status:ProposalDraft['workflow']['status']='draft'): ProposalDraft => ({identity:{title:'Intake automation',proposalVersion:'1',relatedRecord:{type:'lead',id:lead.id},businessOrOrganization:lead.business.name,preparedBy:'Steve',issueDate:'2026-09-15'},narrative:{executiveSummary:'Simplify intake',clientSituation:'Manual intake',desiredOutcome:'Less admin',recommendedApproach:'Automation',howInsightWillServe:'Build intake',howThisHelpsTheClient:'Save time'},scopeItems:[{id:'scope',title:'Intake',description:'Build workflow'}],pricing:{items:[{id:'price',name:'Implementation',description:'Scope',quantityMilliunits:1000,unitPriceCents:300000}],recurringMonthlyCents:40000,taxRateBasisPoints:500},terms:{paymentTerms:'On acceptance'},workflow:{status,probability:60,expectedCloseDate:'2026-09-30'},internal:{}})
beforeEach(()=>{ data=new Map();storage={getItem:vi.fn((key:string)=>data.get(key)??null),setItem:vi.fn((key:string,value:string)=>{data.set(key,value)}),removeItem:vi.fn((key:string)=>{data.delete(key)})};vi.stubGlobal('window',{localStorage:storage});vi.stubGlobal('localStorage',storage) })
describe('complete revenue workflow',()=>{
 it('creates, scores, researches, contacts, follows up, proposes and converts without reentry',()=>{
  let lead=leadRepository.create(draft())
  expect(taskRepository.list()).toHaveLength(1)
  expect(lead.revenue?.history?.some(e=>e.description.includes('Task created'))).toBe(true)
  const score=scoreProspect({intake:{points:10,evidence:'Owner confirmed paper intake.'},budget:{points:10,evidence:'Budget confirmed in call.'}},5,'Referral relationship')
  lead=leadRepository.update(lead.id,{...lead,pipeline:{...lead.pipeline,stage:'qualified'},revenue:{...lead.revenue,score}})
  const research=researchRepository.create({leadId:lead.id,title:'Verified intake',summary:'Owner describes manual intake.',category:'client-opportunity',status:'actionable',priority:'high',tags:[],findings:[{category:'customer-journey',kind:'inference',text:'Automation may reduce entry time.'}]})
  expect(research.leadId).toBe(lead.id)
  saveOutreach(lead.id,{method:'email',status:'draft',message:'Draft for owner'})
  expect(leadRepository.list().find(l=>l.id===lead.id)?.pipeline.stage).toBe('qualified')
  lead=saveOutreach(lead.id,{method:'phone',status:'replied',message:'Spoke to owner',sentDate:'2026-09-15',response:'Interested in intake automation',followUpDate:'2026-09-18'})
  expect(lead.pipeline.stage).toBe('replied');expect(taskRepository.list()).toHaveLength(1);expect(taskRepository.list()[0].dueDate).toBe('2026-09-18')
  taskRepository.create({title:'Prepare demo',relatedType:'lead',relatedId:lead.id,relatedLabel:lead.business.name,status:'open',priority:'high'})
  const quote=proposalRepository.create(proposal(lead,'sent'))
  lead=leadRepository.list().find(l=>l.id===lead.id)!
  expect(lead.pipeline.stage).toBe('proposal-sent');expect(lead.pipeline.estimatedValueCents).toBe(300000)
  expect(revenueTotals([lead]).weighted).toBe(180000)
  proposalRepository.update(quote.id,{...quote,workflow:{...quote.workflow,status:'accepted'}})
  lead=leadRepository.list().find(l=>l.id===lead.id)!
  expect(lead.pipeline.stage).toBe('won');expect(clientRepository.list()).toHaveLength(1)
  expect(projectRepository.list().filter(p=>p.leadId===lead.id)).toHaveLength(1)
  expect(clientRepository.list()[0].primaryContact.email).toBe(lead.primaryContact.email)
  expect(lead.revenue?.score?.total).toBe(25);expect(lead.revenue?.outreach).toHaveLength(2)
  expect(researchRepository.list()[0].leadId).toBe(lead.id);expect(taskRepository.list().find(t=>t.title==='Prepare demo')?.relatedId).toBe(lead.id)
  expect(lead.revenue?.history?.filter(e=>e.fromStage)).toHaveLength(4)
  expect(revenueTotals([lead])).toMatchObject({won:300000,currentMonthly:40000,customers:1,active:0})
  leadRepository.update(lead.id,lead);proposalRepository.update(quote.id,proposalRepository.list().find(p=>p.id===quote.id)!)
  expect(clientRepository.list()).toHaveLength(1);expect(projectRepository.list().filter(p=>p.leadId===lead.id)).toHaveLength(1)
 })
 it('rejects duplicate domains, preserves uncertain matches, supports explicit review',()=>{
  const lead=leadRepository.create(draft())
  const duplicate={...draft('Other name'),business:{name:'Other name',website:'https://www.practicalplumbing.test/contact'}}
  expect(()=>leadRepository.create(duplicate)).toThrow(DuplicateLeadError)
  const nameOnly={...draft(),business:{name:lead.business.name},primaryContact:{}}
  const uncertain=leadRepository.create(nameOnly)
  expect(duplicateMatches(uncertain,leadRepository.list(),uncertain.id)[0].strong).toBe(false)
  const reviewed=leadRepository.create({...duplicate,revenue:{reviewedDuplicateIds:[lead.id]}})
  expect(reviewed.id).not.toBe(lead.id)
 })
 it('normalizes case, phone punctuation, and US country code for duplicate review',()=>{
  const lead=leadRepository.create({...draft(),primaryContact:{email:'OWNER@EXAMPLE.TEST',phone:'+1 (813) 555-1234'}})
  const matches=duplicateMatches({...draft('Second'),primaryContact:{email:'owner@example.test',phone:'8135551234 ext. 99'}},[lead])
  expect(matches[0].reasons).toEqual(['email','phone'])
 })
 it('validates creation and updates at the repository boundary',()=>{
  expect(()=>leadRepository.create({...draft(),pipeline:{stage:'bad' as never,status:'active'}})).toThrow()
  const lead=leadRepository.create(draft()), before=storage.getItem('insight-os.lead-pipeline.v1')
  expect(()=>leadRepository.update(lead.id,{...lead,pipeline:{...lead.pipeline,estimatedValueCents:-1}})).toThrow()
  expect(()=>leadRepository.update(lead.id,{...lead,pipeline:{...lead.pipeline,nextFollowUpDate:'2026-02-30'}})).toThrow()
  expect(storage.getItem('insight-os.lead-pipeline.v1')).toBe(before)
 })
 it('archives instead of deleting relationship history',()=>{
  const lead=leadRepository.create(draft());leadRepository.remove(lead.id)
  expect(leadRepository.list().find(l=>l.id===lead.id)?.pipeline.status).toBe('archived')
  expect(taskRepository.list()[0].status).toBe('cancelled')
 })
 it('rolls back conversion failures at every persisted record boundary and allows a safe retry',()=>{
  let lead=leadRepository.create(draft()), before=new Map(data)
  for(const failingKey of ['insight-os.client-directory.v1','insight-os.project-portfolio.v1','insight-os.lead-pipeline.v1','insight-os.tasks.v1']) {
   data=new Map(before);let failed=false
   storage.setItem.mockImplementation((key:string,value:string)=>{if(key===failingKey&&!failed){failed=true;throw new Error(`Disk quota at ${key}`)};data.set(key,value)})
   expect(()=>leadRepository.update(lead.id,{...lead,pipeline:{...lead.pipeline,stage:'won'}})).toThrow('Disk quota')
   expect(data).toEqual(before)
  }
  storage.setItem.mockImplementation((key:string,value:string)=>{data.set(key,value)})
  lead=leadRepository.update(lead.id,{...lead,pipeline:{...lead.pipeline,stage:'won'}})
  expect(lead.revenue?.clientId).toBeTruthy();expect(clientRepository.list()).toHaveLength(1)
 })
 it('recovers interrupted multi-record writes from the journal',()=>{
  storage.setItem('insight-os.lead-pipeline.v1','incomplete')
  storage.setItem('insight-os.pending-transaction.v1',JSON.stringify([['insight-os.lead-pipeline.v1',null]]))
  expect(leadRepository.list().every(l=>l.recordOrigin==='seed')).toBe(true)
  expect(data.has('insight-os.pending-transaction.v1')).toBe(false)
 })
 it('preserves legacy records and all unknown fields without destructive migration',()=>{
  const legacy={...draft(),id:'old',recordOrigin:'user',createdAt:'2026-01-01',updatedAt:'2026-01-01',custom:'retain',pipeline:{stage:'proposal',status:'active'},provenance:{kind:'manual',capturedAt:'2026-01-01'}}
  const raw=JSON.stringify({version:1,initializedAt:'2026-01-01',leads:[legacy]});storage.setItem('insight-os.lead-pipeline.v1',raw)
  const lead=leadRepository.list()[0];expect(lead.pipeline.stage).toBe('proposal-sent');expect(storage.getItem('insight-os.lead-pipeline.v1')).toBe(raw)
  leadRepository.update(lead.id,{...lead,business:{...lead.business,notes:'Update'}})
  expect(JSON.parse(storage.getItem('insight-os.lead-pipeline.v1')!).leads[0].custom).toBe('retain')
 })
 it('does not overwrite corrupt or future-version storage',()=>{
  for(const raw of ['broken',JSON.stringify({version:99,leads:[]})]){storage.setItem('insight-os.lead-pipeline.v1',raw);expect(()=>leadRepository.create(draft())).toThrow();expect(storage.getItem('insight-os.lead-pipeline.v1')).toBe(raw)}
 })
 it('requires review of existing-client collisions and supports explicit linking',()=>{
  const first=leadRepository.create({...draft(),pipeline:{...draft().pipeline,stage:'won'}})
  const another=leadRepository.create({...draft('Another'),business:{name:'Another',website:'https://other.test'}})
  const sameCompany={...another,business:{...another.business,name:first.business.name},pipeline:{...another.pipeline,stage:'won' as const},revenue:{reviewedDuplicateIds:[first.id]}}
  expect(()=>leadRepository.update(another.id,sameCompany)).toThrow('Possible existing client')
  leadRepository.update(another.id,{...sameCompany,revenue:{...sameCompany.revenue,clientId:first.revenue?.clientId}})
  expect(clientRepository.list()).toHaveLength(1)
 })
 it('connects proposals made from a prospect project and protects converted records',()=>{
  const lead=leadRepository.create(draft())
  const project=projectRepository.create({name:'Prospect project',description:'Scope',type:'client',status:'planned',priority:'high',owner:'Steve',leadId:lead.id,schedule:{startDate:'2026-09-15'},tags:[]})
  const quote=proposal(lead,'accepted');quote.identity.relatedRecord={type:'project',id:project.id}
  proposalRepository.create(quote)
  const converted=leadRepository.list().find(l=>l.id===lead.id)!
  expect(converted.pipeline.stage).toBe('won');expect(converted.revenue?.projectId).toBe(project.id)
  expect(()=>clientRepository.remove(converted.revenue!.clientId!)).toThrow('Archive')
  expect(()=>projectRepository.remove(project.id)).toThrow('linked to a won')
 })
 it('rolls back proposal acceptance if client conversion fails',()=>{
  const lead=leadRepository.create(draft()), quote=proposalRepository.create(proposal(lead)), before=new Map(data)
  const mock=vi.spyOn(clientRepository,'create').mockImplementation(()=>{throw new Error('Client failure')})
  expect(()=>proposalRepository.update(quote.id,{...quote,workflow:{status:'accepted'}})).toThrow('Client failure')
  expect(data).toEqual(before);mock.mockRestore()
 })
 it('preserves won outcomes when another proposal is declined and rejects two accepted quotes',()=>{
  const lead=leadRepository.create(draft()), quote=proposalRepository.create(proposal(lead,'accepted'))
  const revision=proposalRepository.create(proposal(lead,'declined'))
  expect(leadRepository.list().find(l=>l.id===lead.id)?.pipeline.stage).toBe('won')
  expect(()=>proposalRepository.update(revision.id,{...revision,workflow:{status:'accepted'}})).toThrow('already has an accepted proposal')
  expect(proposalRepository.list().find(p=>p.id===quote.id)?.workflow.status).toBe('accepted')
 })
 it('keeps accepted proposals and converted opportunities consistent while allowing price corrections',()=>{
  const lead=leadRepository.create(draft()), accepted=proposalRepository.create(proposal(lead,'accepted'))
  const changed={...accepted,pricing:{...accepted.pricing,items:accepted.pricing.items.map(item=>({...item,unitPriceCents:450000})),recurringMonthlyCents:55000}}
  proposalRepository.update(accepted.id,changed)
  const converted=leadRepository.list().find(l=>l.id===lead.id)!
  expect(converted.pipeline).toMatchObject({stage:'won',estimatedValueCents:450000,estimatedMonthlyCents:55000})
  expect(()=>proposalRepository.update(accepted.id,{...changed,workflow:{...changed.workflow,status:'declined'}})).toThrow('cannot be moved back')
  expect(()=>leadRepository.update(lead.id,{...converted,pipeline:{...converted.pipeline,stage:'lost'}})).toThrow('must remain Won')
  expect(clientRepository.list()).toHaveLength(1);expect(projectRepository.list().filter(project=>project.leadId===lead.id)).toHaveLength(1)
 })
 it('completes and reschedules managed follow-ups from the existing task system',()=>{
  const lead=leadRepository.create(draft()), task=taskRepository.list()[0]
  taskRepository.update(task.id,{...task,status:'completed'})
  expect(leadRepository.list().find(l=>l.id===lead.id)?.pipeline.nextFollowUpDate).toBeUndefined()
  const done=taskRepository.list()[0]
  taskRepository.update(done.id,{...done,status:'open',dueDate:'2026-09-20'})
  expect(leadRepository.list().find(l=>l.id===lead.id)?.pipeline.nextFollowUpDate).toBe('2026-09-20')
  expect(taskRepository.list()).toHaveLength(1)
 })
 it('clears the prospect schedule when its managed follow-up task is deleted',()=>{
  const lead=leadRepository.create(draft()), task=taskRepository.list()[0]
  taskRepository.remove(task.id)
  const updated=leadRepository.list().find(l=>l.id===lead.id)!
  expect(updated.pipeline.nextFollowUpDate).toBeUndefined()
  expect(updated.pipeline.nextAction).toContain('Choose')
  expect(taskRepository.list()).toHaveLength(0)
 })
 it('rejects dangling task and research relationships without partial writes',()=>{
  expect(()=>taskRepository.create({title:'Call',relatedType:'lead',relatedId:'missing',status:'open',priority:'high'})).toThrow()
  expect(()=>researchRepository.create({leadId:'missing',title:'Research',summary:'A summary',category:'other',status:'new',priority:'normal',tags:[]})).toThrow()
  expect(researchRepository.list()).toHaveLength(0)
 })
 it('records replies without regressing negotiations and clears handled replies',()=>{
  const lead=leadRepository.create({...draft(),pipeline:{...draft().pipeline,stage:'negotiation'}})
  const replied=saveOutreach(lead.id,{method:'email',status:'replied',sentDate:'2026-09-15',message:'Terms',response:'Question'})
  expect(replied.pipeline.stage).toBe('negotiation');expect(needsAttention(replied,'replies')).toBe(true)
  const handled=leadRepository.update(lead.id,{...replied,revenue:{...replied.revenue,outreach:replied.revenue!.outreach!.map(o=>({...o,responseHandled:true}))}})
  expect(needsAttention(handled,'replies')).toBe(false)
 })
 it('requires sources for facts and a response for replied outreach',()=>{
  const lead=leadRepository.create(draft())
  expect(()=>researchRepository.create({leadId:lead.id,title:'Claim',summary:'Unsupported claim',category:'other',status:'new',priority:'normal',tags:[],findings:[{kind:'fact',category:'company',text:'Claim'}]})).toThrow('Facts require')
  expect(()=>saveOutreach(lead.id,{method:'email',status:'replied',message:'Email',sentDate:'2026-09-15'})).toThrow('Record the response')
 })
 it('retains repeated activity updates',()=>{
  const draft={entityId:'lead',eventType:'lead.updated' as const,module:'leads' as const,action:'updated' as const,title:'One'}
  activityRepository.append(draft);activityRepository.append({...draft,title:'Two'})
  expect(activityRepository.listNewest()).toHaveLength(2)
 })
})
describe('revenue rules',()=>{
 it('uses integer cents, probability zero, terminal exclusions, and active clients',()=>{
  const active=leadRepository.create(draft()), won=leadRepository.create({...draft('Won'),pipeline:{...draft().pipeline,stage:'won'}}), lost=leadRepository.create({...draft('Lost'),pipeline:{...draft().pipeline,stage:'lost'}})
  const zero={...active,pipeline:{...active.pipeline,probability:0}}
  expect(revenueTotals([zero,won,lost],new Set())).toMatchObject({active:1,pipeline:200000,weighted:0,won:200000,lost:200000,currentMonthly:0,customers:1})
  expect(revenueTotals(leadRepository.list()).pipeline).toBe(200000)
 })
 it('uses local calendar dates and excludes closed, archived, and sample opportunities from queues',()=>{
  const lead=leadRepository.create(draft()), now=new Date(2026,8,15,23,59)
  expect(daysFromToday(1,now)).toBe('2026-09-16')
  expect(needsAttention({...lead,pipeline:{...lead.pipeline,nextFollowUpDate:'2026-09-14'}},'overdue',now)).toBe(true)
  expect(needsAttention({...lead,pipeline:{...lead.pipeline,nextFollowUpDate:'2026-09-15'}},'today',now)).toBe(true)
  expect(needsAttention(lead,'week',now)).toBe(true)
  expect(needsAttention({...lead,pipeline:{...lead.pipeline,stage:'won'}},'week',now)).toBe(false)
  expect(needsAttention({...lead,pipeline:{...lead.pipeline,status:'archived'}},'week',now)).toBe(false)
  expect(needsAttention({...lead,pipeline:{...lead.pipeline,nextFollowUpDate:undefined}},'no-action',now)).toBe(true)
  expect(needsAttention({...lead,pipeline:{...lead.pipeline,stage:'inactive',nextFollowUpDate:'2026-09-15'}},'today',now)).toBe(true)
  expect(needsAttention({...lead,pipeline:{...lead.pipeline,stage:'inactive',nextFollowUpDate:undefined}},'no-action',now)).toBe(true)
  expect(needsAttention({...lead,createdAt:'2026-08-01'},'cold',now)).toBe(true)
 })
 it('requires evidence and explained adjustments and clamps total to 0–100',()=>{
  expect(()=>scoreProspect({intake:{points:10,evidence:''}})).toThrow('Add evidence')
  expect(()=>scoreProspect({},5)).toThrow('Explain')
  expect(scoreProspect({},-10,'Poor fit').total).toBe(0)
  expect(scoreProspect({intake:{points:10,evidence:'Interview'}},100,'Manual priority').total).toBe(100)
 })
})
describe('CSV and transaction safety',()=>{
 it('validates every row and aborts a whole duplicate batch',()=>{
  const before=new Map(data)
  expect(()=>leadRepository.importMany([draft(),draft()])).toThrow(DuplicateLeadError)
  expect(data).toEqual(before)
  expect(()=>importLeadsCsv('Business name,Estimated value\nValid,100\nBad,-100')).toThrow('Row 3')
  expect(()=>importLeadsCsv('Business name,Notes\n"Unclosed,broken')).toThrow('Malformed CSV')
  expect(()=>importLeadsCsv('Business name,Pipeline stage\nCompany,BOGUS')).toThrow('invalid pipeline stage')
 })
 it('exports recurring revenue and neutralizes spreadsheet formulas',()=>{
  const lead=leadRepository.create({...draft(),business:{name:'=HYPERLINK("evil")'},primaryContact:{phone:'+1 813 555 1234'}})
  const csv=exportLeadsCsv([lead]);expect(csv).toContain("'=HYPERLINK")
  expect(exportLeadsCsv([{...lead,business:{...lead.business,name:'  +SUM(A1:A2)'}}])).toContain("'  +SUM")
  const [record]=importLeadsCsv(csv);expect(record.pipeline.estimatedMonthlyCents).toBe(25000);expect(record.primaryContact.phone).toBe('+1 813 555 1234')
 })
 it('provides read-your-writes and leaves no journal after commit',()=>{
  workspaceTransaction(()=>{workspaceStorage.setItem('insight-os.test','one');expect(workspaceStorage.getItem('insight-os.test')).toBe('one')})
  expect(data.get('insight-os.test')).toBe('one');expect(data.has('insight-os.pending-transaction.v1')).toBe(false)
 })
 it('rejects an active foreign transaction and recovers a stale owner journal',()=>{
  data.set('insight-os.transaction-lock.v1',JSON.stringify({owner:'other-tab',acquiredAt:Date.now()}))
  expect(()=>leadRepository.list()).toThrow(WorkspaceBusyError)
  data.set('insight-os.transaction-lock.v1',JSON.stringify({owner:'crashed-tab',acquiredAt:Date.now()-20_000}))
  data.set('insight-os.lead-pipeline.v1','partial')
  data.set('insight-os.pending-transaction.v1',JSON.stringify([['insight-os.lead-pipeline.v1',null]]))
  expect(leadRepository.list().every(l=>l.recordOrigin==='seed')).toBe(true)
  expect(data.has('insight-os.transaction-lock.v1')).toBe(false)
 })
 it('strictly parses Unicode, quoted newlines, headers, and oversized fields',()=>{
  const [unicode]=importLeadsCsv('Business name,Notes\r\n"Café 🚒","Line one\nLine two"')
  expect(unicode.business.name).toBe('Café 🚒');expect(unicode.business.notes).toContain('Line two')
  expect(()=>importLeadsCsv('Business name,Business name\nOne,Two')).toThrow('duplicate headers')
  expect(()=>importLeadsCsv('Business name,Typo column\nOne,Two')).toThrow('Unknown CSV header')
  expect(()=>importLeadsCsv('Notes\nNo company header')).toThrow('Business name')
  expect(()=>importLeadsCsv('Business name,Notes\nOne,bad"quote')).toThrow('quotes must enclose')
  expect(()=>importLeadsCsv(`Business name,Notes\nOne,${'x'.repeat(100_001)}`)).toThrow('larger than 100,000')
 })
 it('validates every related task type without leaving partial records',()=>{
  for(const relatedType of ['client','project','proposal'] as const) expect(()=>taskRepository.create({title:'Dangling',relatedType,relatedId:'missing',status:'open',priority:'normal'})).toThrow('no longer exists')
  expect(taskRepository.list()).toHaveLength(0)
 })
})

describe('workspace backup safety',()=>{
 it('round-trips all related revenue records and rejects invalid sections before writing',()=>{
  const lead=leadRepository.create(draft()), snapshot=exportLocalWorkspace()
  expect(snapshot.sections['insight-os.tasks.v1']).toBeTruthy()
  const before=new Map(data)
  expect(()=>importLocalWorkspace({...snapshot,sections:{...snapshot.sections,'insight-os.research.v1':'{"version":2,"records":[]}'}})).toThrow()
  expect(data).toEqual(before)
  expect(()=>importLocalWorkspace({...snapshot,sections:{...snapshot.sections,'insight-os.client-directory.v1':JSON.stringify({version:1,initializedAt:'2026-09-15',clients:[{id:'bad'}]})}})).toThrow('Invalid client')
  expect(data).toEqual(before)
  data.clear();importLocalWorkspace(snapshot)
  expect(leadRepository.list().find(l=>l.id===lead.id)?.business.name).toBe(lead.business.name)
  expect(taskRepository.list()).toHaveLength(1)
 })
 it('backs up and restores every business section as one validated workspace',()=>{
  let lead=leadRepository.create(draft('Backup Business'))
  researchRepository.create({leadId:lead.id,title:'Backup research',summary:'Verified backup research.',category:'client-opportunity',status:'actionable',priority:'high',tags:[]})
  saveOutreach(lead.id,{method:'phone',status:'sent',message:'Called owner',sentDate:'2026-09-15',followUpDate:'2026-09-17'})
  lead=leadRepository.list().find(l=>l.id===lead.id)!
  proposalRepository.create(proposal(lead,'accepted'))
  knowledgeRepository.create({content:{title:'Backup knowledge',summary:'A durable note',tags:['backup']},provenance:{kind:'manual'},processingStatus:'ready'})
  activityRepository.append({eventType:'lead.updated',module:'leads',action:'updated',entityId:lead.id,title:'Backup event'})
  const snapshot=exportLocalWorkspace()
  for(const key of Object.keys(snapshot.sections)) expect(snapshot.sections[key as keyof typeof snapshot.sections]).not.toBeNull()
  const expected=structuredClone(snapshot.sections)
  data.set('insight-os.tasks.v1',JSON.stringify({version:1,tasks:[{id:'stale',title:'Stale',relatedType:'none',status:'open',priority:'normal'}]}))
  importLocalWorkspace(snapshot)
  expect(exportLocalWorkspace().sections).toEqual(expected)
  expect(clientRepository.list()).toHaveLength(1);expect(projectRepository.list().filter(project=>project.leadId===lead.id)).toHaveLength(1)
  expect(researchRepository.list()).toHaveLength(1);expect(proposalRepository.list()).toHaveLength(1)
  expect(activityRepository.listNewest()).toHaveLength(1);expect(knowledgeRepository.list().some(entry=>entry.content.title==='Backup knowledge')).toBe(true)
 })
 it('rejects dangling full-backup relationships and keeps legacy partial restores explicit',()=>{
  leadRepository.create(draft())
  const snapshot=exportLocalWorkspace(), tasks=JSON.parse(snapshot.sections['insight-os.tasks.v1']!)
  tasks.tasks[0].relatedId='missing';tasks.tasks[0].managedLeadId='missing'
  expect(()=>importLocalWorkspace({...snapshot,sections:{...snapshot.sections,'insight-os.tasks.v1':JSON.stringify(tasks)}})).toThrow('broken task-to-prospect')
  const partial=importLocalWorkspace({'insight-os.research.v1':JSON.stringify({version:1,records:[]})})
  expect(partial.mode).toBe('legacy-partial');expect(leadRepository.list().some(l=>l.recordOrigin==='user')).toBe(true)
 })
 it('rejects unsafe links at repository, restore, and rendering boundaries',()=>{
  expect(safeHttpUrl('javascript:alert(1)')).toBeUndefined()
  expect(()=>knowledgeRepository.create({content:{title:'Bad link',summary:'Unsafe source',tags:[]},provenance:{kind:'website',sourceUrl:'javascript:alert(1)'},processingStatus:'draft'})).toThrow('http or https')
  const snapshot=exportLocalWorkspace(), clients={version:1,initializedAt:'2026-09-15',clients:[{id:'bad',company:{name:'Bad',website:'javascript:alert(1)'},primaryContact:{},relationshipProfile:{},personalProfile:{},businessProfile:{},insightRelationship:{},provenance:{kind:'manual'},status:'active'}]}
  expect(()=>importLocalWorkspace({...snapshot,sections:{...snapshot.sections,'insight-os.client-directory.v1':JSON.stringify(clients)}})).toThrow('Invalid client')
 })
})
