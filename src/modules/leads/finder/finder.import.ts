import { findingCategories, type ResearchFinding } from '../../research/research.types'
import type { Lead } from '../lead.types'
import { MAX_FINDER_REPORT_LENGTH, normalizeFinderResult, parseFinderReport, type FinderCandidate } from './finder.contract'
import { analyzeFinderCandidateDuplicates, type FinderDuplicateAssessment } from './finder.duplicates'
import { finderV1ResultFields, normalizeProspectFinderResult } from './finder.output'

export type FinderInputFormat = 'current-v1' | 'legacy-json' | 'historical-report'
export type StagedFinderReviewItem = {
  candidate: FinderCandidate
  sourceFormat: FinderInputFormat
  sourceLabel: 'Current Finder V1' | 'Legacy Finder JSON' | 'Historical human-readable report'
  normalizedFromHistorical: boolean
  transformedFields: string[]
  historicalContext?: { estimatedInsightValue?: string }
  duplicate: FinderDuplicateAssessment
}
export type FinderReviewBatch = { format: FinderInputFormat; message: string; items: StagedFinderReviewItem[] }

const object=(value:unknown):value is Record<string,unknown>=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value)
const jsonLooking=(value:string)=>value.startsWith('{')||value.startsWith('[')||/^```json\b/i.test(value)
const unwrapJson=(value:string)=>value.replace(/^```json\s*/i,'').replace(/\s*```\s*$/,'').trim()
const legacyResultFields=new Set<string>([
  ...finderV1ResultFields,'summary','opportunities','classifiedFindings','estimatedInsightValue','maps','mapsBusinessData','rankingCommentary',
])
const legacyEnvelopeFields=new Set(['format','version','results','prospects','companies','leads','generatedAt','title'])

function malformed(message:string):never { throw new Error(`Historical Finder JSON is invalid: ${message}`) }
function assertString(value:unknown,label:string) { if(value!==undefined&&value!==null&&typeof value!=='string') malformed(`${label} must be text.`) }
function assertTextOrList(value:unknown,label:string) {
  if(value===undefined||value===null||typeof value==='string') return
  if(!Array.isArray(value)||value.some(item=>typeof item!=='string')) malformed(`${label} must be text or an array of text values.`)
}
function assertLegacyFinding(value:unknown,label:string) {
  if(!object(value)||Object.keys(value).some(key=>!['category','kind','text','sourceUrl'].includes(key))) malformed(`${label} has an unsupported shape.`)
  if(!findingCategories.includes(value.category as ResearchFinding['category'])||!['fact','inference','unverified'].includes(String(value.kind))||typeof value.text!=='string'||!value.text.trim()) malformed(`${label} has an invalid category, kind, or text value.`)
  if(value.sourceUrl!==undefined&&typeof value.sourceUrl!=='string') malformed(`${label}.sourceUrl must be text.`)
  if(value.kind==='fact'&&!value.sourceUrl) malformed(`${label} is a fact without a source URL.`)
}
function normalizedVanityPhone(value:unknown) {
  if(typeof value!=='string') return value
  const extension=value.match(/\s*(?:ext(?:ension)?\.?|x)\s*\d+\s*$/i)
  const base=extension&&extension.index!==undefined?value.slice(0,extension.index):value
  if(!/[a-z]/i.test(base)) return value
  const keypad:Record<string,string>={A:'2',B:'2',C:'2',D:'3',E:'3',F:'3',G:'4',H:'4',I:'4',J:'5',K:'5',L:'5',M:'6',N:'6',O:'6',P:'7',Q:'7',R:'7',S:'7',T:'8',U:'8',V:'8',W:'9',X:'9',Y:'9',Z:'9'}
  return `${base.toUpperCase().replace(/[A-Z]/g,letter=>keypad[letter])}${extension?.[0]??''}`
}

function assertLegacyRecord(value:unknown,index:number):asserts value is Record<string,unknown> {
  if(!object(value)) malformed(`result ${index+1} must be an object.`)
  const unsupported=Object.keys(value).filter(key=>!legacyResultFields.has(key))
  if(unsupported.length) malformed(`result ${index+1} has unsupported field "${unsupported[0]}".`)
  for(const key of ['id','companyName','discoveredAt','website','industry','city','state','location','phone','email','primaryContact','contactRole','companySummary','researchSummary','summary','recommendedService','outreachAngle','maps','mapsBusinessData','rankingCommentary'] as const) assertString(value[key],`result ${index+1}.${key}`)
  for(const key of ['painPoints','automationOpportunities','opportunities'] as const) assertTextOrList(value[key],`result ${index+1}.${key}`)
  if(value.socialUrls!==undefined&&(!Array.isArray(value.socialUrls)||value.socialUrls.some(item=>typeof item!=='string'))) malformed(`result ${index+1}.socialUrls must be an array of URLs.`)
  if(value.sources!==undefined&&(!Array.isArray(value.sources)||value.sources.some(source=>typeof source!=='string'&&(!object(source)||Object.keys(source).some(key=>!['url','title'].includes(key))||typeof source.url!=='string'||!source.url.trim()||(source.title!==undefined&&typeof source.title!=='string'))))) malformed(`result ${index+1}.sources must be an array of URLs or source objects.`)
  if(value.findings!==undefined) {
    if(!Array.isArray(value.findings)) malformed(`result ${index+1}.findings must be an array.`)
    value.findings.forEach((finding,findingIndex)=>assertLegacyFinding(finding,`result ${index+1}.findings[${findingIndex}]`))
  }
  if(value.classifiedFindings!==undefined) {
    if(!object(value.classifiedFindings)||Object.keys(value.classifiedFindings).some(key=>!['sourcedFacts','inferences','recommendations','estimatedInsightValue'].includes(key))) malformed(`result ${index+1}.classifiedFindings has an unsupported shape.`)
    for(const key of ['sourcedFacts','inferences','recommendations'] as const) assertTextOrList(value.classifiedFindings[key],`result ${index+1}.classifiedFindings.${key}`)
    const estimated=value.classifiedFindings.estimatedInsightValue
    if(estimated!==undefined&&typeof estimated!=='string'&&typeof estimated!=='number') malformed(`result ${index+1}.classifiedFindings.estimatedInsightValue must be text or a number.`)
  }
  if(value.estimatedInsightValue!==undefined&&typeof value.estimatedInsightValue!=='string'&&typeof value.estimatedInsightValue!=='number') malformed(`result ${index+1}.estimatedInsightValue must be text or a number.`)
}

function legacyRecords(payload:unknown):Record<string,unknown>[] {
  if(Array.isArray(payload)) return payload.map((value,index)=>{assertLegacyRecord(value,index);return value})
  if(!object(payload)) malformed('expected an object or array of prospect results.')
  if('companyName' in payload) { assertLegacyRecord(payload,0);return [payload] }
  if(Object.keys(payload).some(key=>!legacyEnvelopeFields.has(key)&&key!=='companyName')) malformed(`unsupported envelope field "${Object.keys(payload).find(key=>!legacyEnvelopeFields.has(key)&&key!=='companyName')}".`)
  const collections=['results','prospects','companies','leads'].filter(key=>key in payload)
  if(collections.length!==1||!Array.isArray(payload[collections[0]])) malformed('expected exactly one results, prospects, companies, or leads array.')
  return (payload[collections[0]] as unknown[]).map((value,index)=>{assertLegacyRecord(value,index);return value})
}

function transformedFields(value:Record<string,unknown>) {
  const fields:string[]=[]
  if(typeof value.id !== 'string' || !value.id.trim()) fields.push('missing id → deterministic id')
  if(value.summary!==undefined) fields.push('summary → researchSummary')
  if(value.opportunities!==undefined) fields.push('opportunities → automationOpportunities')
  if(Array.isArray(value.painPoints)) fields.push('painPoints[] → painPoints text')
  if(Array.isArray(value.automationOpportunities)) fields.push('automationOpportunities[] → automationOpportunities text')
  if(Array.isArray(value.sources)&&value.sources.some(source=>typeof source==='string')) fields.push('source URLs → source objects')
  if(value.classifiedFindings!==undefined) fields.push('classifiedFindings → findings')
  if(value.estimatedInsightValue!==undefined||(object(value.classifiedFindings)&&value.classifiedFindings.estimatedInsightValue!==undefined)) fields.push('estimatedInsightValue → review context only')
  if(typeof value.phone==='string'&&normalizedVanityPhone(value.phone)!==value.phone) fields.push('vanity phone → numeric phone')
  return fields
}

function estimatedContext(value:Record<string,unknown>) {
  const classified=object(value.classifiedFindings)?value.classifiedFindings:undefined
  const estimated=value.estimatedInsightValue??classified?.estimatedInsightValue
  return estimated===undefined?undefined:String(estimated)
}

function reviewItem(candidate:FinderCandidate,sourceFormat:FinderInputFormat,leads:readonly Lead[],extra:Partial<StagedFinderReviewItem>={}):StagedFinderReviewItem {
  const sourceLabel=sourceFormat==='current-v1'?'Current Finder V1':sourceFormat==='legacy-json'?'Legacy Finder JSON':'Historical human-readable report'
  return {candidate,sourceFormat,sourceLabel,normalizedFromHistorical:sourceFormat!=='current-v1',transformedFields:[],duplicate:analyzeFinderCandidateDuplicates(candidate,leads),...extra}
}

/** Detects, normalizes, validates, and stages a complete paste without writing any workspace data. */
export function stageFinderReport(raw:string,leads:readonly Lead[]):FinderReviewBatch {
  if(raw.length>MAX_FINDER_REPORT_LENGTH) throw new Error('Finder report exceeds 250,000 characters.')
  const trimmed=raw.trim()
  if(!trimmed) throw new Error('Paste a Finder V1 report, historical Finder JSON, or a numbered historical Finder report.')
  if(!jsonLooking(trimmed)) {
    const candidates=parseFinderReport(trimmed)
    return {format:'historical-report',message:`Historical Finder report detected — ${candidates.length} ${candidates.length===1?'company':'companies'} parsed`,items:candidates.map(candidate=>reviewItem(candidate,'historical-report',leads,{transformedFields:['numbered report → Finder V1-compatible prospect']}))}
  }
  let payload:unknown
  try { payload=JSON.parse(unwrapJson(trimmed)) } catch { throw new Error('Malformed Finder JSON. Check the pasted JSON and try again.') }
  if(object(payload)&&payload.format==='insight-prospect-finder') {
    if(payload.version!==1) throw new Error('Expected a Prospect Finder V1 report.')
    const candidates=parseFinderReport(JSON.stringify(payload))
    return {format:'current-v1',message:'Finder V1 report detected',items:candidates.map(candidate=>reviewItem(candidate,'current-v1',leads))}
  }
  const records=legacyRecords(payload)
  if(!records.length||records.length>50) malformed('the report must contain between 1 and 50 results.')
  const items=records.map((record,index)=>{
    const input={...record,phone:normalizedVanityPhone(record.phone)}
    let normalized:ReturnType<typeof normalizeProspectFinderResult>
    try { normalized=normalizeProspectFinderResult(input,index) } catch(error) { malformed(error instanceof Error?error.message:'a result could not be normalized.') }
    const candidate=normalizeFinderResult(normalized.importResult)
    const estimatedInsightValue=estimatedContext(record)
    return reviewItem(candidate,'legacy-json',leads,{transformedFields:transformedFields(record),historicalContext:estimatedInsightValue?{estimatedInsightValue}:undefined})
  })
  if(new Set(items.map(item=>item.candidate.result.id)).size!==items.length) malformed('normalized results have duplicate deterministic IDs.')
  return {format:'legacy-json',message:`Historical Finder JSON detected — normalized for review (${items.length} ${items.length===1?'company':'companies'})`,items}
}
