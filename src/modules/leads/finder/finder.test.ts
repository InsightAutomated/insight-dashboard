import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { normalizeFinderResult, parseFinderReport, type RawFinderResult } from './finder.contract'
import { saveFinderResult } from './finder.service'
import { leadRepository } from '../lead.repository'
import { researchRepository } from '../../research/research.repository'
import { taskRepository } from '../../tasks/task.repository'
import { activityRepository } from '../../../shared/activity/activity.repository'
import { scoreProspect, scoreFactors, needsAttention, revenueTotals } from '../lead.rules'
import { filterLeads } from '../useLeadPipeline'
import { exportLocalWorkspace, importLocalWorkspace } from '../../../shared/workspaceSnapshot'

let data: Map<string,string>
let dispatch: ReturnType<typeof vi.fn>
let storage: {getItem:(key:string)=>string|null;setItem:ReturnType<typeof vi.fn>;removeItem:(key:string)=>void}
const raw = (overrides:Partial<RawFinderResult>={}):RawFinderResult => ({id:'finder-test-1',companyName:'Finder QA Marine',website:'https://finder-qa.example',industry:'Marine construction',email:'owner@finder-qa.example',primaryContact:'Casey Example',contactRole:'Owner',discoveredAt:'2026-09-15',researchSummary:'Published intake process needs review.',sources:[{url:'https://finder-qa.example/process',title:'Published process'}],findings:[{category:'customer-journey',kind:'fact',text:'The company accepts assessment requests.',sourceUrl:'https://finder-qa.example/process'},{category:'automation-opportunities',kind:'inference',text:'A document checklist may help.'}],outreachAngle:'Ask about document handoffs.',...overrides})
beforeEach(()=>{data=new Map();dispatch=vi.fn();storage={getItem:key=>data.get(key)??null,setItem:vi.fn((key:string,value:string)=>data.set(key,value)),removeItem:key=>{data.delete(key)}};vi.stubGlobal('window',{localStorage:storage,dispatchEvent:dispatch});vi.stubGlobal('localStorage',storage)})
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()})
function saved(input=raw()) {const result=saveFinderResult(input);if(!('lead' in result))throw new Error('Unexpected duplicate');return result.lead}

describe('Finder repository integration',()=>{
  it('saves a prospect, linked research, score, source, and managed next action atomically',()=>{
    const lead=saved()
    expect(lead.provenance).toMatchObject({sourceLabel:'Prospect Finder',externalId:'finder-test-1',capturedAt:'2026-09-15'})
    expect(lead.pipeline).toMatchObject({stage:'researching',status:'active'})
    expect(needsAttention(lead,'today')).toBe(true)
    expect(taskRepository.list()).toMatchObject([{relatedId:lead.id,managedLeadId:lead.id,title:'Review Prospect Finder research and qualify prospect'}])
    expect(researchRepository.list()).toHaveLength(1)
  })
  it('surfaces a strong canonical match and never lets a review bypass it',()=>{
    const first=saved(), before=new Map(data)
    for(const choice of [{},{reviewedWeakIds:[first.id]}]) expect(saveFinderResult(raw({id:'another',companyName:'Different spelling',website:'https://www.finder-qa.example/other'}),choice).status).toBe('strong-match')
    expect(data).toEqual(before)
  })
  it('flags a weak name match until explicitly reviewed as separate',()=>{
    const first=saved()
    const other=raw({id:'other',website:'https://separate.example',email:undefined})
    expect(saveFinderResult(other).status).toBe('possible-match')
    const result=saveFinderResult(other,{reviewedWeakIds:[first.id]})
    expect(result.status).toBe('saved')
    expect('lead' in result && result.lead.revenue?.reviewedDuplicateIds).toEqual([first.id])
  })
  it('reuses canonical email and phone matching rules',()=>{
    saved(raw({phone:'+1 (813) 555-0199 ext 12'}))
    expect(saveFinderResult(raw({companyName:'Other Name',website:undefined,email:undefined,phone:'813-555-0199'})).status).toBe('possible-match')
    expect(saveFinderResult(raw({companyName:'Other Name',website:undefined,email:'OWNER@FINDER-QA.EXAMPLE',phone:'8135550199'})).status).toBe('strong-match')
  })
  it('preserves sourced facts, inference, recommendation labels, and URLs',()=>{
    saved();const research=researchRepository.list()[0]
    expect(research.findings).toContainEqual(raw().findings![0])
    expect(research.findings).toContainEqual(raw().findings![1])
    expect(research.findings).toContainEqual({category:'outreach-angle',kind:'inference',text:'Model recommendation: Ask about document handoffs.'})
    expect(research.sourceUrl).toBe('https://finder-qa.example/process')
  })
  it('runs the existing score function with a full unknown/default component breakdown',()=>{
    const lead=saved(), score=lead.revenue!.score!
    expect(Object.keys(score.components)).toEqual(Object.keys(scoreFactors))
    expect(score).toEqual(scoreProspect(score.components,0,score.explanation))
    expect(score.total).toBe(0);expect(score.explanation).toContain('unknown')
  })
  it('accepts only company identity with missing optional fields without invented contact or revenue',()=>{
    const lead=saved({id:'minimal',companyName:'Minimal QA'})
    expect(lead.pipeline.stage).toBe('new');expect(lead.primaryContact.name).toBeUndefined();expect(lead.business.website).toBeUndefined();expect(lead.pipeline.estimatedValueCents).toBeUndefined()
  })
  it('rejects malformed, unsafe, credential-bearing and oversized input before writes',()=>{
    const bad=[{website:'javascript:alert(1)'},{website:'https://['},{website:'https://user:password@example.com'},{sources:[{url:'https://example.com?api_key=private'}]},{email:'wrong@@example.com'},{phone:'call me now'},{companyName:'x'.repeat(251)},{discoveredAt:'2026-02-30'},{findings:[{category:'company',kind:'fact',text:'Claim'}]},{storageKey:'insight-os.secret'},{apiKey:'secret'},{researchSummary:'password=secret'}]
    for(const value of bad) expect(()=>saveFinderResult({...raw(),...value})).toThrow()
    expect(data.size).toBe(0)
  })
  it('notifies mounted modules immediately and includes Finder in existing filters and queues',async()=>{
    const lead=saved();await Promise.resolve()
    expect(dispatch.mock.calls.some(([event])=>event.type==='insight-workspace-changed')).toBe(true)
    expect(filterLeads(leadRepository.list(),'Prospect Finder','researching','active').map(l=>l.id)).toContain(lead.id)
    expect(revenueTotals(leadRepository.list()).active).toBe(1)
  })
  it('adds research without replacing curated data, changing score or rescheduling an existing prospect',()=>{
    let lead=saved()
    lead=leadRepository.update(lead.id,{...lead,business:{...lead.business,notes:'Curated notes'},primaryContact:{...lead.primaryContact,name:'Confirmed contact'},pipeline:{...lead.pipeline,stage:'negotiation',nextAction:'Review agreed terms',nextFollowUpDate:'2026-12-01'},revenue:{...lead.revenue,researchSummary:'Owner-verified research',score:scoreProspect({intake:{points:8,evidence:'Owner interview'}})}})
    const result=saveFinderResult(raw({id:'fresh',primaryContact:'Model guess',researchSummary:'Incomplete follow-up'}),{existingLeadId:lead.id})
    expect(result.status).toBe('updated')
    const current=leadRepository.list().find(l=>l.id===lead.id)!
    expect(current.business).toEqual(lead.business);expect(current.primaryContact.name).toBe('Confirmed contact');expect(current.pipeline).toEqual(lead.pipeline)
    expect(current.revenue?.researchSummary).toBe('Owner-verified research');expect(current.revenue?.score).toEqual(lead.revenue?.score)
    expect(researchRepository.list()).toHaveLength(2)
  })
  it('records Finder import in both history and activity and is idempotent on repeated attachment',()=>{
    const lead=saved()
    expect(lead.revenue?.history?.some(event=>event.description.includes('Prospect Finder imported'))).toBe(true)
    expect(activityRepository.listNewest()[0].metadata?.source).toBe('Prospect Finder')
    const before=new Map(data)
    expect(saveFinderResult(raw(),{existingLeadId:lead.id}).status).toBe('already-saved')
    expect(data).toEqual(before)
  })
  it('rolls back failed lead, task, research, and activity writes without partial prospects',()=>{
    for(const failKey of ['insight-os.lead-pipeline.v1','insight-os.tasks.v1','insight-os.research.v1','insight-os.activity-timeline.v1']) {
      data=new Map();let failed=false
      storage.setItem.mockImplementation((key:string,value:string)=>{if(key===failKey&&!failed){failed=true;throw new Error('Injected quota error')};data.set(key,value)})
      expect(()=>saveFinderResult(raw())).toThrow();expect(data.size).toBe(0)
    }
  })
  it('rejects a stale merge target and checks new collisions at save time',()=>{
    const candidate=normalizeFinderResult(raw());saved()
    expect(saveFinderResult(candidate.result).status).toBe('strong-match')
    expect(()=>saveFinderResult(candidate.result,{existingLeadId:'missing'})).toThrow('no longer available')
  })
  it('round-trips Finder records through the existing V2 backup without format changes',()=>{
    saved();const snapshot=exportLocalWorkspace();data.clear();importLocalWorkspace(snapshot)
    expect(exportLocalWorkspace().sections).toEqual(snapshot.sections)
    expect(researchRepository.list()[0].sourceName).toBe('Prospect Finder')
  })
})
describe('existing ChatGPT report adapter',()=>{
  it('parses the actual mixed five-prospect format without turning its ranked footer into records',()=>{
    const report=`Finder research generated for review; the report does not need to start with a Markdown heading.

1. Alpha Kitchens — **Best intake opportunity**

5.0Kitchen remodeler
Alpha asks homeowners to begin with project details and photos.

**Insight opportunity:** A structured remodeling intake and selection portal.
**Automation opportunity:** Route photos, measurements, and selections into an estimator worksheet.
**Estimated Insight value:** $2,000–$5,000 setup.
**Personalized outreach angle:** Ask how the office chases missing selections.

[Yelp profile](https://www.yelp.com/biz/alpha-kitchens)
**Website:** [Company website](https://alpha-kitchens.example/start)

### 2. Bravo Plumbing — **Best dispatch opportunity**

4.9Plumber
Bravo has a directory profile but no direct company website in this report.

**Automation opportunity:** Classify emergency and routine requests.
**Outreach angle:** Ask about after-hours triage.

[Yelp listing](https://www.yelp.com/biz/bravo-plumbing)

## 3. Charlie Screens — **Best picture-to-quote fit**

5.0Screen repair service
Customers can send damage photos for an estimate.

**Automation opportunity:** Convert photos into a quote worksheet.
**Outreach angle:** Demonstrate the photo intake flow.

[Additional source](https://local-news.example/charlie-profile)
[Official company website](https://charlie-screens.example/quote)

#### 4. Delta Concrete — **Best permit workflow**

4.8Concrete contractor
Projects move through estimates, permits, schedules, and inspections.

**Automation opportunity:** Track documents and stalled milestones.
**Outreach angle:** Ask about permit status calls.

[Project process](https://delta-concrete.example/process)

### 5. Echo HVAC — **Best recurring-service fit**

4.7HVAC contractor
Maintenance members need recurring visits and reminders.

**Automation opportunity:** Create the next visit and service reminders automatically.
**Outreach angle:** Ask about maintenance-plan administration.

[Maintenance program](https://echo-hvac.example/maintenance)

## Who I would pursue today

1. Charlie Screens — easiest demonstration
2. Alpha Kitchens — highest value

The ranking and strategy commentary are conclusions, not additional prospects.`
    const candidates=parseFinderReport(report)
    expect(candidates.map(candidate=>candidate.result.companyName)).toEqual(['Alpha Kitchens','Bravo Plumbing','Charlie Screens','Delta Concrete','Echo HVAC'])
    expect(candidates[0].result.recommendedService).toBe('A structured remodeling intake and selection portal.')
    expect(candidates[0].result.outreachAngle).toBe('Ask how the office chases missing selections.')
    expect(candidates[0].summary).toContain('5.0Kitchen remodeler')
    expect(candidates[0].summary).toContain('[Yelp profile](https://www.yelp.com/biz/alpha-kitchens)')
    expect(candidates[0].result.website).toBe('https://alpha-kitchens.example/start')
    expect(candidates[1].result.website).toBeUndefined()
    expect(candidates[1].result.sources).toEqual([{title:'Yelp listing',url:'https://www.yelp.com/biz/bravo-plumbing'}])
    expect(candidates[2].result.sources).toHaveLength(2)
    expect(candidates[2].result.website).toBe('https://charlie-screens.example/quote')
    expect(candidates[4].summary).not.toContain('Who I would pursue today')
    expect(candidates[4].summary).not.toContain('ranking and strategy commentary')
  })
  it('accepts a single numbered company excerpt regardless of its original report position',()=>{
    const [candidate]=parseFinderReport('### 3. Solo Screens — **Picture-to-quote**\n\n5.0Screen repair service\n\n**Automation opportunity:** Prepare a quote worksheet.\n\n[Source](https://solo-screens.example)')
    expect(candidate.result.companyName).toBe('Solo Screens')
    expect(candidate.result.automationOpportunities).toBe('Prepare a quote worksheet.')
    expect(candidate.result.website).toBe('https://solo-screens.example/')
  })
  it('parses numbered reports, entity headings, recommendations and source links with no AI call',()=>{
    const report='## Insight Prospect Finder — 5 qualified leads\n\n### 1. entity["local_business","QA Docks","Florida"] — **Best workflow opportunity**\n\nThe company describes site assessment and permitting.\n\n**Automation opportunity:** A checklist may help.\n\n**Estimated Insight value:** $3,000–$7,500 setup.\n\n**Outreach angle:** Ask about documents.\n\n[Review process](https://qa-docks.example/process)\n\n### 2. **QA Repairs** — Photo intake\n\nPhotos are mentioned in this unverified report.\n\n[Review intake](https://qa-repairs.example/contact)\n\n### Where I would spend the effort\nRecommendations only.'
    const candidates=parseFinderReport(report)
    expect(candidates).toHaveLength(2);expect(candidates[0].result.companyName).toBe('QA Docks');expect(candidates[0].result.location).toBe('Florida')
    expect(candidates[0].result.automationOpportunities).toBe('A checklist may help.')
    expect(candidates[0].findings.some(f=>f.kind==='fact')).toBe(false)
    expect(candidates[0].draft.pipeline.stage).toBe('researching');expect(candidates[0].draft.pipeline.estimatedValueCents).toBeUndefined()
    expect(candidates[1].summary).not.toContain('Recommendations only')
  })
  it('rejects malformed JSON, duplicate IDs, unsafe Markdown links and ambiguous report shapes',()=>{
    for(const report of ['{broken','arbitrary prose','### 1. QA\nWebsite: javascript:evil()','### 1. QA\n[Unsafe](javascript:evil)','x'.repeat(250001),JSON.stringify({format:'insight-prospect-finder',version:1,results:[raw(),raw()]})]) expect(()=>parseFinderReport(report)).toThrow()
  })
  it('accepts the strict typed report contract',()=>{
    expect(parseFinderReport(JSON.stringify({format:'insight-prospect-finder',version:1,results:[raw()]}))[0].result.companyName).toBe('Finder QA Marine')
  })
  it('keeps same-name companies from distinct source domains as reviewable separate results',()=>{
    const candidates=parseFinderReport('### 1. QA Company\n[Site](https://one.example)\n### 2. QA Company\n[Site](https://two.example)')
    expect(candidates).toHaveLength(2);expect(candidates[0].result.id).not.toBe(candidates[1].result.id)
    saved(candidates[0].result)
    expect(saveFinderResult(candidates[1].result).status).toBe('possible-match')
  })
})
