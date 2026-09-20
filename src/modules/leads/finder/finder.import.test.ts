import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import historicalFive from './fixtures/historical-five-lead.json'
import { stageFinderReport } from './finder.import'
import { saveFinderResult } from './finder.service'
import { leadRepository } from '../lead.repository'

let data:Map<string,string>
let storage:{getItem:(key:string)=>string|null;setItem:ReturnType<typeof vi.fn>;removeItem:(key:string)=>void}
beforeEach(()=>{
  data=new Map()
  storage={getItem:key=>data.get(key)??null,setItem:vi.fn((key:string,value:string)=>data.set(key,value)),removeItem:key=>{data.delete(key)}}
  vi.stubGlobal('window',{localStorage:storage,dispatchEvent:vi.fn()})
  vi.stubGlobal('localStorage',storage)
})
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()})

const currentV1={
  format:'insight-prospect-finder',version:1,results:[{
    id:'current-v1-1',companyName:'Current V1 Company',website:'https://current-v1.example/',
    researchSummary:'Already normalized.',painPoints:'One reviewed narrative.',automationOpportunities:'One reviewed opportunity.',
    sources:[{url:'https://current-v1.example/source',title:'Source'}],
  }],
}

describe('historical Finder format detection and normalization',()=>{
  it('keeps valid Finder V1 on the strict current path and importable',()=>{
    const batch=stageFinderReport(JSON.stringify(currentV1),leadRepository.list())
    expect(batch).toMatchObject({format:'current-v1',message:'Finder V1 report detected'})
    expect(batch.items[0]).toMatchObject({sourceLabel:'Current Finder V1',normalizedFromHistorical:false,transformedFields:[]})
    expect(batch.items[0].candidate.result.id).toBe('current-v1-1')
    expect(saveFinderResult(batch.items[0].candidate.result).status).toBe('saved')
  })

  it('does not weaken V1 validation for unsupported fields',()=>{
    const invalid={...currentV1,results:[{...currentV1.results[0],summary:'Unsupported alias'}]}
    expect(()=>stageFinderReport(JSON.stringify(invalid),leadRepository.list())).toThrow('Unsupported Finder result fields')
    expect(data.size).toBe(0)
  })

  it('detects legacy JSON and applies every supported historical mapping',()=>{
    const batch=stageFinderReport(JSON.stringify(historicalFive),leadRepository.list())
    const cleanRite=batch.items[0], murray=batch.items[1]
    expect(batch.format).toBe('legacy-json')
    expect(batch.message).toContain('Historical Finder JSON detected — normalized for review')
    expect(cleanRite.candidate.result.researchSummary).toBe(historicalFive.results[0].summary)
    expect(cleanRite.candidate.result.automationOpportunities).toBe(historicalFive.results[0].opportunities!.join('\n'))
    expect(cleanRite.candidate.result.painPoints).toBe(historicalFive.results[0].painPoints.join('\n'))
    expect(murray.candidate.result.automationOpportunities).toBe(historicalFive.results[1].automationOpportunities!.join('\n'))
    expect(cleanRite.candidate.result.sources).toEqual(historicalFive.results[0].sources.map(url=>({url})))
    expect(cleanRite.candidate.result.findings).toEqual(expect.arrayContaining([
      expect.objectContaining({kind:'unverified',text:'The company publishes an estimate workflow.'}),
      expect.objectContaining({kind:'inference',text:'Manual intake may constrain owner capacity.'}),
      expect.objectContaining({category:'automation-opportunities',kind:'inference',text:'Keep owner approval before any quote is sent.'}),
    ]))
    expect(cleanRite.historicalContext?.estimatedInsightValue).toContain('$1,000')
    expect(cleanRite.candidate.result).not.toHaveProperty('estimatedInsightValue')
    expect(cleanRite.candidate.result).not.toHaveProperty('summary')
    expect(cleanRite.candidate.result).not.toHaveProperty('opportunities')
  })

  it('generates stable deterministic IDs from normalized company, domain, and location values',()=>{
    const first=stageFinderReport(JSON.stringify(historicalFive),[]).items.map(item=>item.candidate.result.id)
    const second=stageFinderReport(JSON.stringify(historicalFive),[]).items.map(item=>item.candidate.result.id)
    const variation=structuredClone(historicalFive)
    variation.results[0].companyName='  Clean Rite Pressure Cleaning & Paver Sealing  '
    variation.results[0].website='https://www.cleanritepc.com/services'
    variation.results[0].location='27930  Green Willow Run,  Wesley Chapel, FL 33544'
    const normalizedVariation=stageFinderReport(JSON.stringify(variation),[]).items[0].candidate.result.id
    expect(second).toEqual(first)
    expect(normalizedVariation).toBe(first[0])
    expect(new Set(first).size).toBe(5)
    expect(first.every(id=>id.startsWith('finder:'))).toBe(true)
  })

  it('parses numbered historical reports through the historical path',()=>{
    const batch=stageFinderReport('### 1. Historical & Sons — Review\n\n**Phone:** (813) 555-0100\n\n**Automation opportunity:** Prepare a reviewed quote draft.\n\n[Official website](https://historical.example/)',[])
    expect(batch).toMatchObject({format:'historical-report',message:'Historical Finder report detected — 1 company parsed'})
    expect(batch.items[0].candidate.result.companyName).toBe('Historical & Sons')
    expect(batch.items[0].candidate.result.automationOpportunities).toBe('Prepare a reviewed quote draft.')
  })

  it('turns a vanity phone into valid review data without changing strict V1 phone rules',()=>{
    const poolDuck=stageFinderReport(JSON.stringify(historicalFive),[]).items[4]
    expect(poolDuck.candidate.result.phone).toBe('844-404-3825')
    expect(poolDuck.transformedFields).toContain('vanity phone → numeric phone')
    const extension=stageFinderReport(JSON.stringify([{companyName:'Extension Co',phone:'813-555-0100 ext 9'}]),[]).items[0]
    expect(extension.candidate.result.phone).toBe('813-555-0100 ext 9')
    expect(extension.transformedFields).not.toContain('vanity phone → numeric phone')
    const invalidV1={...currentV1,results:[{...currentV1.results[0],phone:'844-404-DUCK'}]}
    expect(()=>stageFinderReport(JSON.stringify(invalidV1),[])).toThrow('Invalid Finder phone')
  })

  it('returns a useful error for malformed or unsupported legacy input',()=>{
    expect(()=>stageFinderReport(JSON.stringify({results:[{companyName:'Broken Co',painPoints:[1]}]}),[])).toThrow('painPoints must be text or an array of text values')
    expect(()=>stageFinderReport(JSON.stringify({results:[{companyName:'Broken Co',privateToken:'do-not-import'}]}),[])).toThrow('unsupported field "privateToken"')
    expect(()=>stageFinderReport('{broken',[])).toThrow('Malformed Finder JSON')
  })

  it('handles special characters and quotes safely',()=>{
    const poolDuck=stageFinderReport(JSON.stringify(historicalFive),[]).items[4]
    expect(poolDuck.candidate.result.researchSummary).toContain('"We keep pools happy."')
    expect(poolDuck.candidate.result.companyName).toBe('Pool Duck')
  })

  it('parses the known historical fixture into five fully reviewable prospects',()=>{
    const batch=stageFinderReport(JSON.stringify(historicalFive),[])
    expect(batch.items.map(item=>item.candidate.result.companyName)).toEqual([
      'Clean Rite Pressure Cleaning & Paver Sealing','Murray Mobile Home Services','RN Metal Buildings','Heritage Trail LLC','Pool Duck',
    ])
    expect(batch.items.every(item=>item.candidate.result.id&&item.candidate.draft.business.name&&item.sourceLabel==='Legacy Finder JSON')).toBe(true)
  })
})

describe('historical Finder duplicate and save safety',()=>{
  it('classifies website, email, phone, and company-plus-location matches before save',()=>{
    const first=stageFinderReport(JSON.stringify(historicalFive),[]).items[0].candidate
    const saved=saveFinderResult(first.result)
    if(!('lead' in saved)) throw new Error('Expected initial import')
    const reviewed=stageFinderReport(JSON.stringify(historicalFive),leadRepository.list()).items[0]
    expect(reviewed.duplicate.status).toBe('EXACT MATCH')
    expect(reviewed.duplicate.matches[0].reasons).toEqual(expect.arrayContaining(['normalized website/domain','normalized email','normalized phone','normalized company name + location']))
  })

  it('does not auto-merge or overwrite a duplicate record',()=>{
    const candidate=stageFinderReport(JSON.stringify(historicalFive),[]).items[0].candidate
    const first=saveFinderResult(candidate.result)
    if(!('lead' in first)) throw new Error('Expected initial import')
    const before=structuredClone(leadRepository.list())
    const duplicate=saveFinderResult({...candidate.result,id:'historical-repeat'})
    expect(duplicate.status).toBe('strong-match')
    expect(leadRepository.list()).toEqual(before)
  })

  it('staging and duplicate review never modify an existing lead',()=>{
    const first=stageFinderReport(JSON.stringify(historicalFive),[]).items[0].candidate
    const saved=saveFinderResult(first.result)
    if(!('lead' in saved)) throw new Error('Expected initial import')
    const before=structuredClone(leadRepository.list())
    stageFinderReport(JSON.stringify(historicalFive),leadRepository.list())
    expect(leadRepository.list()).toEqual(before)
  })

  it('imports a unique historical record only after the explicit save boundary',()=>{
    const before=new Map(data)
    const item=stageFinderReport(JSON.stringify(historicalFive),leadRepository.list()).items[2]
    expect(item.duplicate.status).toBe('UNIQUE')
    expect(data).toEqual(before)
    expect(leadRepository.list().some(lead=>lead.business.name==='RN Metal Buildings'&&lead.recordOrigin!=='seed')).toBe(false)
    const result=saveFinderResult(item.candidate.result)
    expect(result.status).toBe('saved')
    expect(leadRepository.list().some(lead=>lead.business.name==='RN Metal Buildings'&&lead.recordOrigin!=='seed')).toBe(true)
  })
})
