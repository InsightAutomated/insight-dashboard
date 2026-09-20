import { findingCategories, type ResearchFinding } from '../../research/research.types'
import { scoreFactors, scoreProspect, validateLead, localDate } from '../lead.rules'
import type { Lead, LeadDraft, ScoreComponent } from '../lead.types'
import { stableFinderId } from './finder.identity'

/** External data is unknown until normalizeFinderResult validates this allowlisted contract. */
export type RawFinderResult = {
  id: string; companyName: string; discoveredAt?: string; website?: string; industry?: string
  city?: string; state?: string; location?: string; phone?: string; email?: string
  primaryContact?: string; contactRole?: string; socialUrls?: string[]; companySummary?: string
  researchSummary?: string; painPoints?: string; automationOpportunities?: string
  recommendedService?: string; outreachAngle?: string; sources?: { url: string; title?: string }[]
  findings?: ResearchFinding[]
}
export type RawFinderReport = { format: 'insight-prospect-finder'; version: 1; results: RawFinderResult[] }
export type FinderCandidate = { result: RawFinderResult; draft: LeadDraft; findings: ResearchFinding[]; summary: string }
export type ConfirmedFinderProspect = { status: 'saved' | 'updated' | 'already-saved'; lead: Lead }
const MAX_TEXT = 20_000
export const MAX_FINDER_REPORT_LENGTH = 250_000
export const finderV1ResultFields = ['id','companyName','discoveredAt','website','industry','city','state','location','phone','email','primaryContact','contactRole','socialUrls','companySummary','researchSummary','painPoints','automationOpportunities','recommendedService','outreachAngle','sources','findings'] as const
const allowed = new Set<string>(finderV1ResultFields)
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
function text(value: unknown, label: string, max = MAX_TEXT): string | undefined {
  if (value === undefined || value === '') return undefined
  if (typeof value !== 'string' || value.length > max || [...value].some(char => { const code=char.charCodeAt(0); return code<32 && ![9,10,13].includes(code) })) throw new Error(`Invalid or oversized ${label}.`)
  // Reject credentials accidentally pasted into report text as well as credential-shaped fields.
  if (/\b(?:sk-(?:proj-)?[A-Za-z0-9_-]{16,}|Bearer\s+[A-Za-z0-9._-]{20,}|(?:api[_ -]?key|password|secret)\s*[:=]\s*\S+)/i.test(value)) throw new Error('Remove credentials from the Finder result before saving.')
  return value.trim() || undefined
}
export function finderUrl(value: unknown): string {
  const raw = text(value, 'URL', 2048)
  if (!raw) throw new Error('A source URL is required.')
  let url: URL
  try { url = new URL(raw) } catch { throw new Error('Finder URLs must be valid http or https URLs.') }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Finder URLs must use http or https without credentials.')
  for (const key of url.searchParams.keys()) if (/token|key|secret|password|credential|signature/i.test(key)) throw new Error('Remove credential parameters from Finder URLs.')
  return url.href
}
function list(value: unknown, label: string, max = 100): unknown[] {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > max) throw new Error(`Invalid or oversized ${label}.`)
  return value
}
export function normalizeFinderResult(input: unknown): FinderCandidate {
  if (!object(input) || Object.keys(input).some(key => !allowed.has(key))) throw new Error('Unsupported Finder result fields. Use the Finder V1 contract.')
  const result: RawFinderResult = { id: text(input.id, 'result ID', 200) ?? '', companyName: text(input.companyName, 'company name', 250) ?? '' }
  if (!result.id || result.companyName.length < 2) throw new Error('Finder results require an ID and company name.')
  for (const key of ['industry','city','state','location','primaryContact','contactRole','companySummary','researchSummary','painPoints','automationOpportunities','recommendedService','outreachAngle'] as const) result[key] = text(input[key], key, ['companySummary','researchSummary','painPoints','automationOpportunities','outreachAngle'].includes(key) ? MAX_TEXT : 500)
  result.website = input.website ? finderUrl(input.website) : undefined
  result.email = text(input.email, 'email', 254)
  if (result.email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(result.email)) throw new Error('Invalid Finder email.')
  result.phone = text(input.phone, 'phone', 60)
  if (result.phone && (!/^\+?[\d\s().-]+(?:\s*(?:ext\.?|x)\s*\d+)?$/i.test(result.phone) || result.phone.replace(/\D/g,'').length < 7 || result.phone.replace(/\D/g,'').length > 20)) throw new Error('Invalid Finder phone.')
  result.discoveredAt = text(input.discoveredAt, 'discovery date', 40)
  if (result.discoveredAt && (!/^\d{4}-\d{2}-\d{2}(?:T.*Z)?$/.test(result.discoveredAt) || Number.isNaN(Date.parse(result.discoveredAt)) || new Date(result.discoveredAt).toISOString().slice(0,10) !== result.discoveredAt.slice(0,10))) throw new Error('Invalid Finder discovery date.')
  result.socialUrls = [...new Set(list(input.socialUrls,'social links',20).map(finderUrl))]
  result.sources = list(input.sources,'sources').map(source => {
    if (!object(source) || Object.keys(source).some(key => !['url','title'].includes(key))) throw new Error('Invalid Finder source.')
    return { url: finderUrl(source.url), title: text(source.title,'source title',500) }
  })
  result.findings = list(input.findings,'findings').map(finding => {
    if (!object(finding) || Object.keys(finding).some(key => !['category','kind','text','sourceUrl'].includes(key)) || !findingCategories.includes(finding.category as ResearchFinding['category']) || !['fact','inference','unverified'].includes(String(finding.kind))) throw new Error('Invalid Finder evidence classification.')
    const content = text(finding.text,'finding')
    if (!content) throw new Error('Finder findings require text.')
    const sourceUrl = finding.sourceUrl ? finderUrl(finding.sourceUrl) : undefined
    if (finding.kind === 'fact' && !sourceUrl) throw new Error('Sourced facts require a source URL.')
    return { category: finding.category as ResearchFinding['category'], kind: finding.kind as ResearchFinding['kind'], text: content, sourceUrl }
  })
  const findings = [...result.findings]
  for (const [key, category] of [['companySummary','company'],['researchSummary','company'],['painPoints','pain-points'],['automationOpportunities','automation-opportunities'],['recommendedService','services'],['outreachAngle','outreach-angle']] as const) {
    if (result[key]) findings.push({ category, kind: ['automationOpportunities','recommendedService','outreachAngle','painPoints'].includes(key) ? 'inference' : 'unverified', text: `${['recommendedService','outreachAngle'].includes(key) ? 'Model recommendation: ' : ''}${result[key]}` })
  }
  for (const source of result.sources) findings.push({category:'company',kind:'unverified',text:`Finder source for review: ${source.title ?? source.url}`,sourceUrl:source.url})
  const summary = result.researchSummary || result.companySummary || `Prospect Finder discovered ${result.companyName}. Review the attached sources and identity before qualification.`
  const components: Record<string, ScoreComponent> = Object.fromEntries(Object.keys(scoreFactors).map(key => [key,{points:0,evidence:'Unknown: Finder has not supplied a reviewed assessment for this factor.'}]))
  const draft: LeadDraft = {
    business:{name:result.companyName,website:result.website,industry:result.industry,city:result.city,state:result.state,notes:result.location ? `Finder location: ${result.location}` : undefined},
    primaryContact:{name:result.primaryContact,role:result.contactRole,email:result.email,phone:result.phone,socialLinks:result.socialUrls},
    pipeline:{stage:findings.length ? 'researching' : 'new',status:'active',nextAction:'Review Prospect Finder research and qualify prospect',nextFollowUpDate:localDate()},
    provenance:{kind:'other',sourceLabel:'Prospect Finder',externalId:result.id,capturedAt:result.discoveredAt},
    revenue:{score:scoreProspect(components,0,'Finder import: unevaluated factors remain unknown (0 points). Review evidence in the existing Score tab before awarding points.')},
  }
  validateLead(draft)
  return {result,draft,findings,summary}
}

function cleanInline(value: string): string {
  return value.replace(/entity(.*?)/g, (_all, json: string) => {
    try { const entity: unknown = JSON.parse(json); return Array.isArray(entity) && typeof entity[1] === 'string' ? entity[1] : '' } catch { throw new Error('Malformed Finder company entity.') }
  }).replace(/[^]*/g,'').replace(/\*\*/g,'').trim()
}

type FinderHeading = { index: number; length: number; number: number; title: string; level: number }

function endOfProspect(body: string, level: number) {
  // Nested research/source headings belong to the company. Peer headings end the run.
  return [...body.matchAll(/^[ \t]{0,3}(#{1,6})[ \t]+(?!\d+[.)][ \t])\S.*$/gm)]
    .find(match => level === 0 || match[1].length <= level)?.index ?? body.length
}

function finderHeadings(report: string): FinderHeading[] {
  const matches = [...report.matchAll(/^[ \t]{0,3}(?:#{1,6}[ \t]+)?(\d+)[.)][ \t]+(.+?)[ \t]*\r?$/gm)]
  if (!matches.length) return []
  const headings: FinderHeading[] = []
  for (const match of matches) {
    const heading = { index: match.index!, length: match[0].length, number: Number(match[1]), title: match[2], level: match[0].trimStart().match(/^#+/)?.[0].length ?? 0 }
    const previous = headings.at(-1)
    if (previous) {
      const between = report.slice(previous.index + previous.length, heading.index)
      // A new unnumbered report section ends the prospect list. This also keeps
      // numbered rankings inside a conclusion from becoming import candidates.
      if (endOfProspect(between, previous.level) < between.length || heading.number <= previous.number) break
    }
    headings.push(heading)
  }
  return headings
}

function lineUrl(value: string | undefined): string | undefined {
  if (!value) return undefined
  return value.match(/\]\((https?:\/\/[^\s)]+)\)/i)?.[1] ?? value.match(/https?:\/\/[^\s<>\])]+/i)?.[0]
}

const nonCompanyWebsiteHosts = [
  'angi.com','bbb.org','chamberofcommerce.com','facebook.com','google.com','homeadvisor.com','houzz.com',
  'instagram.com','linkedin.com','mapquest.com','maps.apple.com','nextdoor.com','tiktok.com','thumbtack.com',
  'twitter.com','x.com','yellowpages.com','yelp.com','youtube.com',
]
function isDirectoryOrSocialUrl(value: string): boolean {
  const host = new URL(finderUrl(value)).hostname.toLowerCase().replace(/^www\./,'')
  return nonCompanyWebsiteHosts.some(blocked => host === blocked || host.endsWith(`.${blocked}`))
}
/** Parses the existing ChatGPT report's numbered company headings and labelled sections, without a model call. */
export function parseFinderReport(raw: string): FinderCandidate[] {
  if (raw.length > MAX_FINDER_REPORT_LENGTH) throw new Error('Finder report exceeds 250,000 characters.')
  const trimmed = raw.trim()
  if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('```json')) {
    let payload: unknown
    try { payload=JSON.parse(trimmed.replace(/^```json\s*/, '').replace(/\s*```$/, '')) } catch { throw new Error('Malformed Finder JSON.') }
    if (!object(payload) || payload.format !== 'insight-prospect-finder' || payload.version !== 1 || Object.keys(payload).some(key=>!['format','version','results'].includes(key))) throw new Error('Expected a Prospect Finder V1 report.')
    const candidates=list(payload.results,'results',50).map(normalizeFinderResult)
    if (!candidates.length || new Set(candidates.map(c=>c.result.id)).size !== candidates.length) throw new Error('Finder report is empty or has duplicate result IDs.')
    return candidates
  }
  const headings=finderHeadings(trimmed)
  if (!headings.length || headings.length > 50) throw new Error('Paste a Finder report with numbered company headings, or a Finder V1 JSON report.')
  const candidates = headings.map((heading,index)=>{
    const end=headings[index+1]?.index ?? trimmed.length
    let body=trimmed.slice(heading.index+heading.length,end).trim()
    body=body.slice(0,endOfProspect(body,heading.level)).trim()
    const companyName=cleanInline(heading.title).split(/\s+[—–]\s+/)[0].trim()
    const entityJson=heading.title.match(/entity(.*?)/)?.[1]
    const entity: unknown=entityJson ? JSON.parse(entityJson) : undefined
    const entityLocation=Array.isArray(entity) && typeof entity[2]==='string' ? entity[2] : undefined
    const sources=[...body.matchAll(/\[([^\]\n]+)\]\(([^\s)]+)\)/g)].map(match=>({title:cleanInline(match[1]),url:finderUrl(match[2])}))
    const plain=cleanInline(body).replace(/^[ \t]*[-*+][ \t]+/gm, '').replace(/^[ \t]{0,3}#{1,6}[ \t]+(.+?)\s*$/gm, '$1:')
    const section=(label:string)=>plain.match(new RegExp(`(?:^|\n)${label}:\\s*([\\s\\S]*?)(?=\\n(?:[A-Z][^\\n:]{0,50}:)|\\n\\s*(?:\\[[^\\n]+\\]\\(https?://|---)|$)`,'i'))?.[1]?.trim()
    const line=(label:string)=>plain.match(new RegExp(`(?:^|\n)${label}:\\s*([^\\n]+)`,'i'))?.[1]?.trim()
    // Preserve original prose as unverified research. Money ranges and Finder's "qualified" label are not pipeline facts.
    const explicitWebsiteLine=line('Company website') ?? line('Official website') ?? line('Website')
    const explicitWebsite=explicitWebsiteLine && !/^(?:n\/?a|none|not found|no (?:direct )?website)\b/i.test(explicitWebsiteLine)
      ? finderUrl(lineUrl(explicitWebsiteLine) ?? explicitWebsiteLine)
      : undefined
    const eligibleSources=sources.filter(source=>!isDirectoryOrSocialUrl(source.url) && !/(?:^|\.)chatgpt\.com$/i.test(new URL(source.url).hostname))
    const website=(explicitWebsite && !isDirectoryOrSocialUrl(explicitWebsite) ? explicitWebsite : undefined)
      ?? eligibleSources.find(source=>/\b(?:official|company|business)?\s*(?:website|site|home ?page)\b/i.test(source.title ?? ''))?.url
      ?? eligibleSources[0]?.url
    const result: RawFinderResult = {
      id: '', companyName, website, researchSummary: plain, sources,
      recommendedService: section('Insight opportunity') ?? section('Recommended service'),
      painPoints: section('Pain points'), automationOpportunities: section('Automation opportunit(?:y|ies)'),
      outreachAngle: section('Personalized outreach angle') ?? section('Outreach angle'),
      industry: line('Industry'), location: line('Location') ?? entityLocation,
      email: line('Email'), phone: line('Phone'), primaryContact: line('Primary contact'), contactRole: line('Contact role'),
    }
    result.id = stableFinderId(result)
    return normalizeFinderResult(result)
  })
  if(new Set(candidates.map(candidate=>candidate.result.id)).size!==candidates.length) throw new Error('Duplicate result IDs in Finder report. Review one company section at a time.')
  return candidates
}
