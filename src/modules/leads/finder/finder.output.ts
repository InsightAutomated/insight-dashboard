import { findingCategories, type ResearchFinding } from '../../research/research.types'
import { MAX_FINDER_REPORT_LENGTH, finderV1ResultFields, normalizeFinderResult, type RawFinderReport, type RawFinderResult } from './finder.contract'
import { stableFinderId } from './finder.identity'
export { finderV1ResultFields } from './finder.contract'

type NormalizedHumanProspect = {
  rank: number
  estimatedInsightValue?: string
  mapsBusinessData?: string
  painPoints: string[]
  automationOpportunities: string[]
  rankingCommentary?: string
}

export type NormalizedProspectFinderResult = {
  importResult: RawFinderResult
  human: NormalizedHumanProspect
}

export type ProspectFinderReportOptions = {
  title?: string
  introduction?: string
  rankingCommentary?: string
}

export class FinderOutputContractError extends Error {
  readonly userMessage = 'Prospect Finder could not create a valid Insight OS import block.'
  readonly diagnostic: string

  constructor(diagnostic: string) {
    super(diagnostic)
    this.name = 'FinderOutputContractError'
    this.diagnostic = diagnostic
  }
}

const object = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const expectedFields = finderV1ResultFields.join(', ')

function rawText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

/** Remove report formatting while retaining the text JSON consumers need. */
function plainText(value: unknown): string | undefined {
  const raw = rawText(value)
  if (!raw) return undefined
  const plain = raw
    .replace(/```(?:json)?/gi, '')
    .replace(/\[([^\]\n]+)\]\(https?:\/\/[^\s)]+\)/g, '$1')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/[*_`~]/g, '')
    .trim()
  return plain || undefined
}

function stringList(value: unknown): string[] {
  const values = Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]
  const seen = new Set<string>()
  return values.flatMap(item => {
    const text = plainText(item)
    if (!text || seen.has(text.toLowerCase())) return []
    seen.add(text.toLowerCase())
    return [text]
  })
}

function sourceList(value: unknown): RawFinderResult['sources'] {
  if (!Array.isArray(value)) return undefined
  const sources = value.flatMap(source => {
    if (typeof source === 'string') return rawText(source) ? [{ url: source.trim() }] : []
    if (!object(source) || !rawText(source.url)) return []
    const title = plainText(source.title)
    return [{ url: String(source.url).trim(), ...(title ? { title } : {}) }]
  })
  const seen = new Set<string>()
  return sources.filter(source => {
    if (seen.has(source.url)) return false
    seen.add(source.url)
    return true
  })
}

function findingList(input: Record<string, unknown>): ResearchFinding[] | undefined {
  const findings: ResearchFinding[] = []
  if (Array.isArray(input.findings)) {
    for (const finding of input.findings) {
      if (!object(finding)) continue
      const category = finding.category
      const kind = finding.kind
      const text = plainText(finding.text)
      if (!text || !findingCategories.includes(category as ResearchFinding['category']) || !['fact','inference','unverified'].includes(String(kind))) continue
      const sourceUrl = rawText(finding.sourceUrl)
      findings.push({ category: category as ResearchFinding['category'], kind: kind as ResearchFinding['kind'], text, ...(sourceUrl ? { sourceUrl } : {}) })
    }
  }
  const classified = object(input.classifiedFindings) ? input.classifiedFindings : undefined
  if (classified) {
    // Legacy grouped facts do not identify which URL proves each fact. Demote them
    // to unverified instead of inventing a source association.
    for (const text of stringList(classified.sourcedFacts)) findings.push({ category: 'company', kind: 'unverified', text })
    for (const text of stringList(classified.inferences)) findings.push({ category: 'company', kind: 'inference', text })
    for (const text of stringList(classified.recommendations)) findings.push({ category: 'automation-opportunities', kind: 'inference', text })
  }
  const seen = new Set<string>()
  const unique = findings.filter(finding => {
    const key = `${finding.category}|${finding.kind}|${finding.text}|${finding.sourceUrl ?? ''}`.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return unique.length ? unique : undefined
}

function pruned(result: RawFinderResult): RawFinderResult {
  const output: Record<string, unknown> = {}
  for (const key of finderV1ResultFields) {
    const value = result[key]
    if (value === undefined || value === '' || (Array.isArray(value) && !value.length)) continue
    output[key] = value
  }
  return output as RawFinderResult
}

export function normalizeProspectFinderResult(input: unknown, index = 0): NormalizedProspectFinderResult {
  if (!object(input)) throw new FinderOutputContractError(`Finder result ${index} is not an object. Expected fields: ${expectedFields}.`)
  const companyName = plainText(input.companyName)
  if (!companyName) throw new FinderOutputContractError(`Finder result ${index} is missing companyName. Expected fields: ${expectedFields}.`)
  const painPoints = stringList(input.painPoints)
  const automationOpportunities = [...stringList(input.automationOpportunities), ...stringList(input.opportunities)]
    .filter((value, itemIndex, values) => values.findIndex(candidate => candidate.toLowerCase() === value.toLowerCase()) === itemIndex)
  const result: RawFinderResult = { id: rawText(input.id) ?? '', companyName }
  const textFields = ['industry','city','state','location','primaryContact','contactRole','companySummary','recommendedService','outreachAngle'] as const
  for (const key of textFields) {
    const value = plainText(input[key])
    if (value) result[key] = value
  }
  result.researchSummary = plainText(input.researchSummary) ?? plainText(input.summary)
  result.painPoints = painPoints.length ? painPoints.join('\n') : undefined
  result.automationOpportunities = automationOpportunities.length ? automationOpportunities.join('\n') : undefined
  result.website = rawText(input.website)
  for (const key of ['discoveredAt', 'phone', 'email'] as const) result[key] = rawText(input[key])
  result.socialUrls = Array.isArray(input.socialUrls) ? [...new Set(input.socialUrls.map(rawText).filter((url): url is string => Boolean(url)))] : undefined
  result.sources = sourceList(input.sources)
  result.findings = findingList(input)
  result.id = stableFinderId(result)
  let validated: RawFinderResult
  try {
    validated = normalizeFinderResult(pruned(result)).result
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown validation failure.'
    throw new FinderOutputContractError(`Finder V1 validation failed at results[${index}] (${companyName}): ${reason} Expected fields: ${expectedFields}.`)
  }
  const classified = object(input.classifiedFindings) ? input.classifiedFindings : undefined
  return {
    importResult: pruned(validated),
    human: {
      rank: index + 1,
      painPoints,
      automationOpportunities,
      estimatedInsightValue: plainText(input.estimatedInsightValue) ?? plainText(classified?.estimatedInsightValue),
      mapsBusinessData: plainText(input.mapsBusinessData) ?? plainText(input.maps),
      rankingCommentary: plainText(input.rankingCommentary),
    },
  }
}

export function normalizeProspectFinderResults(inputs: readonly unknown[]): NormalizedProspectFinderResult[] {
  if (!Array.isArray(inputs) || !inputs.length) throw new FinderOutputContractError('Prospect Finder requires at least one result.')
  if (inputs.length > 50) throw new FinderOutputContractError('Finder V1 output cannot contain more than 50 results.')
  const normalized = inputs.map((input,index) => normalizeProspectFinderResult(input,index))
  const ids = normalized.map(item => item.importResult.id)
  if (new Set(ids).size !== ids.length) throw new FinderOutputContractError('Finder V1 output contains duplicate result IDs.')
  return normalized
}

export function validateFinderV1Report(report: unknown): asserts report is RawFinderReport {
  if (!object(report) || report.format !== 'insight-prospect-finder' || report.version !== 1 || !Array.isArray(report.results)) {
    throw new FinderOutputContractError('Finder V1 output must use exactly { format: "insight-prospect-finder", version: 1, results: [...] }.')
  }
  const envelopeFields = Object.keys(report).filter(key => !['format','version','results'].includes(key))
  if (envelopeFields.length) throw new FinderOutputContractError(`Finder V1 envelope has unsupported field "${envelopeFields[0]}". Expected fields: format, version, results.`)
  const resultIds: string[] = []
  report.results.forEach((result,index) => {
    if (!object(result)) throw new FinderOutputContractError(`Finder V1 validation failed at results[${index}]: result must be an object. Expected fields: ${expectedFields}.`)
    const unsupported = Object.keys(result).filter(key => !finderV1ResultFields.includes(key as typeof finderV1ResultFields[number]))
    if (unsupported.length) throw new FinderOutputContractError(`Finder V1 validation failed at results[${index}]: unsupported field "${unsupported[0]}". Expected fields: ${expectedFields}.`)
    try { resultIds.push(normalizeFinderResult(result).result.id) } catch (error) {
      const reason = error instanceof Error ? error.message : 'Unknown validation failure.'
      throw new FinderOutputContractError(`Finder V1 validation failed at results[${index}]: ${reason} Expected fields: ${expectedFields}.`)
    }
  })
  if (!report.results.length) throw new FinderOutputContractError('Finder V1 output must contain at least one result.')
  if (report.results.length > 50) throw new FinderOutputContractError('Finder V1 output cannot contain more than 50 results.')
  if (new Set(resultIds).size !== report.results.length) throw new FinderOutputContractError('Finder V1 output contains duplicate result IDs.')
}

export function serializeFinderV1(results: readonly NormalizedProspectFinderResult[]): string {
  const report: RawFinderReport = { format: 'insight-prospect-finder', version: 1, results: results.map(item => item.importResult) }
  validateFinderV1Report(report)
  const json = JSON.stringify(report,null,2)
  if (json.length > MAX_FINDER_REPORT_LENGTH) throw new FinderOutputContractError('Finder report exceeds 250,000 characters.')
  return json
}

function humanList(lines: string[], heading: string, values: readonly string[]) {
  if (!values.length) return
  lines.push(`### ${heading}`,'',...values.map(value => `- ${value}`),'')
}

export function renderHumanReadableProspectReport(results: readonly NormalizedProspectFinderResult[], options: ProspectFinderReportOptions = {}): string {
  const lines = [`# ${options.title ?? 'Prospect Finder Report'}`,'']
  if (options.introduction) lines.push(options.introduction,'')
  for (const item of results) {
    const result = item.importResult
    lines.push(`## ${item.human.rank}. ${result.companyName}`,'')
    for (const [label,value] of [['Website',result.website],['Industry',result.industry],['Location',result.location],['Phone',result.phone],['Email',result.email],['Primary contact',result.primaryContact],['Contact role',result.contactRole]] as const) if (value) lines.push(`- ${label}: ${value}`)
    lines.push('')
    const summary = result.researchSummary ?? result.companySummary
    if (summary) lines.push('### Research','',summary,'')
    if (item.human.mapsBusinessData) lines.push('### Maps / business data','',item.human.mapsBusinessData,'')
    humanList(lines,'Pain points',item.human.painPoints)
    humanList(lines,'Automation opportunities',item.human.automationOpportunities)
    if (item.human.estimatedInsightValue) lines.push('### Estimated Insight value','',item.human.estimatedInsightValue,'')
    if (result.recommendedService) lines.push('### Recommended service','',result.recommendedService,'')
    if (result.outreachAngle) lines.push('### Personalized outreach angle','',result.outreachAngle,'')
    if (result.sources?.length) lines.push('### Sources','',...result.sources.map(source => `- [${source.title ?? source.url}](${source.url})`),'')
    if (item.human.rankingCommentary) lines.push('### Ranking commentary','',item.human.rankingCommentary,'')
  }
  if (options.rankingCommentary) lines.push('## Ranking and recommendation','',options.rankingCommentary,'')
  return lines.join('\n').trim()
}

export function buildProspectFinderResponse(inputs: readonly unknown[], options: ProspectFinderReportOptions = {}): string {
  const normalized = normalizeProspectFinderResults(inputs)
  const importJson = serializeFinderV1(normalized)
  return `${renderHumanReadableProspectReport(normalized,options)}\n\n## INSIGHT OS IMPORT\n\n${importJson}`
}
