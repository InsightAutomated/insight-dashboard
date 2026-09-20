import { describe, expect, it } from 'vitest'
import { analyzeHistoricalProspectDuplicates } from './finder.history'
import { buildProspectFinderResponse, finderV1ResultFields, normalizeProspectFinderResults, serializeFinderV1, validateFinderV1Report } from './finder.output'

const legacyResult = (companyName = 'Harbor "One" Services') => ({
  companyName,
  website: 'https://harbor-one.example/services?area=tampa',
  industry: 'Marine service',
  location: 'Tampa, FL',
  phone: '(813) 555-0110',
  email: 'owner@harbor-one.example',
  primaryContact: 'Morgan O\'Brien',
  contactRole: 'Owner',
  summary: 'Research line one.\nResearch line two with **formatting**.',
  painPoints: ['Manual quote follow-up', 'Repeated data entry'],
  opportunities: ['Automate quote intake'],
  automationOpportunities: ['Prepare owner-approved quote drafts'],
  recommendedService: 'Quote workflow automation',
  outreachAngle: 'Ask about the handoff from photos to quotes.',
  discoveredAt: '2026-09-15',
  sources: ['https://harbor-one.example/about', {url:'https://harbor-one.example/contact',title:'**Contact page**'}],
  classifiedFindings: {
    sourcedFacts: ['The company publishes a photo intake process.'],
    inferences: ['Manual review may slow response time.'],
    recommendations: ['Keep owner approval before sending a quote.'],
    estimatedInsightValue: '$2,000-$4,000 setup',
  },
  estimatedInsightValue: '$2,000-$4,000 setup',
  mapsBusinessData: 'Public business listing available.',
  rankingCommentary: 'Strong workflow fit.',
  internalScratchpad: 'must never serialize',
})

const importJson = (response: string) => response.split('## INSIGHT OS IMPORT\n\n')[1]

describe('Prospect Finder V1 producer',()=>{
  it('produces valid single-company Finder V1 output',()=>{
    const normalized=normalizeProspectFinderResults([legacyResult()])
    const report=JSON.parse(serializeFinderV1(normalized))
    expect(()=>validateFinderV1Report(report)).not.toThrow()
    expect(report.results).toHaveLength(1)
    expect(report.results[0].id).toMatch(/^finder:/)
  })

  it('produces the same valid envelope for five companies',()=>{
    const inputs=Array.from({length:5},(_,index)=>legacyResult(`Company ${index+1}`))
    const report=JSON.parse(serializeFinderV1(normalizeProspectFinderResults(inputs)))
    expect(report.results).toHaveLength(5)
    expect(new Set(report.results.map((result:{id:string})=>result.id)).size).toBe(5)
    expect(()=>validateFinderV1Report(report)).not.toThrow()
  })

  it('emits only allowlisted result fields',()=>{
    const report=JSON.parse(serializeFinderV1(normalizeProspectFinderResults([legacyResult()])))
    expect(Object.keys(report.results[0]).every(key=>finderV1ResultFields.includes(key as typeof finderV1ResultFields[number]))).toBe(true)
    expect(report.results[0]).not.toHaveProperty('summary')
    expect(report.results[0]).not.toHaveProperty('classifiedFindings')
    expect(report.results[0]).not.toHaveProperty('estimatedInsightValue')
  })

  it('normalizes legacy opportunities to automationOpportunities',()=>{
    const [normalized]=normalizeProspectFinderResults([{companyName:'Legacy Co',opportunities:['Automate intake','Automate scheduling']}])
    expect(normalized.importResult.automationOpportunities).toBe('Automate intake\nAutomate scheduling')
    expect(normalized.importResult).not.toHaveProperty('opportunities')
  })

  it('renders a JSON.parse-compatible import block',()=>{
    const parsed=JSON.parse(importJson(buildProspectFinderResponse([legacyResult()])))
    expect(parsed.results[0].companyName).toBe('Harbor "One" Services')
  })

  it('uses exactly the Finder V1 envelope',()=>{
    const parsed=JSON.parse(importJson(buildProspectFinderResponse([legacyResult()])))
    expect(Object.keys(parsed)).toEqual(['format','version','results'])
    expect(parsed).toMatchObject({format:'insight-prospect-finder',version:1})
    expect(Array.isArray(parsed.results)).toBe(true)
  })

  it('keeps rich human report content outside the strict JSON',()=>{
    const response=buildProspectFinderResponse([legacyResult()],{rankingCommentary:'Pursue Harbor first because its workflow is visible.'})
    const human=response.split('## INSIGHT OS IMPORT')[0]
    expect(human).toContain('### Automation opportunities')
    expect(human).toContain('### Estimated Insight value')
    expect(human).toContain('### Maps / business data')
    expect(human).toContain('### Personalized outreach angle')
    expect(human).toContain('## Ranking and recommendation')
    expect(human).toContain('[Contact page](https://harbor-one.example/contact)')
  })

  it('prevents arbitrary unsupported fields from leaking and diagnoses invalid V1 output',()=>{
    const parsed=JSON.parse(importJson(buildProspectFinderResponse([legacyResult()])))
    expect(JSON.stringify(parsed)).not.toContain('internalScratchpad')
    expect(()=>validateFinderV1Report({format:'insight-prospect-finder',version:1,results:[{id:'x',companyName:'Invalid Co',opportunities:'leak'}]})).toThrow(/results\[0\].*opportunities.*Expected fields/)
  })

  it('omits missing optional fields and empty arrays',()=>{
    const parsed=JSON.parse(serializeFinderV1(normalizeProspectFinderResults([{companyName:'Minimal Co'}])))
    expect(parsed.results[0]).toEqual({id:expect.stringMatching(/^finder:/),companyName:'Minimal Co'})
  })

  it('escapes quotes and newlines safely',()=>{
    const parsed=JSON.parse(serializeFinderV1(normalizeProspectFinderResults([legacyResult()])))
    expect(parsed.results[0].companyName).toBe('Harbor "One" Services')
    expect(parsed.results[0].researchSummary).toBe('Research line one.\nResearch line two with formatting.')
  })

  it('preserves and validates source URLs in the supported object shape',()=>{
    const parsed=JSON.parse(serializeFinderV1(normalizeProspectFinderResults([legacyResult()])))
    expect(parsed.results[0].website).toBe('https://harbor-one.example/services?area=tampa')
    expect(parsed.results[0].sources).toEqual([
      {url:'https://harbor-one.example/about'},
      {url:'https://harbor-one.example/contact',title:'Contact page'},
    ])
  })

  it('identifies historical duplicates without merging records',()=>{
    const records=[
      {companyName:'Example Services LLC',website:'https://example.com',phone:'813-555-0100',location:'Tampa, FL'},
      {companyName:'Example Services',website:'https://www.example.com/about',phone:'(813) 555-0100',location:'Tampa FL'},
      {companyName:'Unique Co',website:'https://unique.example',location:'Orlando, FL'},
    ]
    const before=structuredClone(records)
    const analysis=analyzeHistoricalProspectDuplicates(records)
    expect(analysis.records).toHaveLength(3)
    expect(analysis.duplicateGroups).toHaveLength(1)
    expect(analysis.duplicateGroups[0]).toMatchObject({classification:'EXACT MATCH',reasons:expect.arrayContaining(['normalized website/domain','phone'])})
    expect(analysis.uniqueRecords.map(record=>record.companyName)).toEqual(['Unique Co'])
    expect(records).toEqual(before)
  })
})
