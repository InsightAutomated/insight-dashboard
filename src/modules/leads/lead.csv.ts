import { validateLead } from './lead.rules'
import { leadSourceKinds, leadStatuses, type LeadSourceKind, type LeadStatus } from './lead.types'
import type { Lead, LeadDraft, LeadStage } from './lead.types'
import { leadStages } from './lead.types'

const headers = ['Business name', 'Contact name', 'Email', 'Phone', 'Website', 'City', 'State', 'Category', 'Lead source', 'Pipeline stage', 'Estimated value', 'Notes', 'Last contact', 'Next follow-up', 'Next action', 'Lead owner', 'Monthly recurring', 'Probability', 'Expected close', 'Meeting date', 'Recommended service', 'Loss reason', 'Contact role', 'Social links', 'Status', 'Source label', 'Discovered date']

function escapeCell(value: unknown) {
  const raw = String(value ?? '')
  const firstVisible = raw.trimStart().charAt(0)
  const text = firstVisible && '=+@-'.includes(firstVisible) ? `'${raw}` : raw
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function exportLeadsCsv(leads: Lead[]) {
  const rows = leads.map((lead) => [
    lead.business.name, lead.primaryContact.name, lead.primaryContact.email, lead.primaryContact.phone,
    lead.business.website, lead.business.city, lead.business.state, lead.business.industry,
    lead.provenance.kind, lead.pipeline.stage, (lead.pipeline.estimatedValueCents ?? 0) / 100,
    lead.business.notes, lead.pipeline.lastContactDate, lead.pipeline.nextFollowUpDate,
    lead.pipeline.nextAction, lead.pipeline.owner, (lead.pipeline.estimatedMonthlyCents ?? 0)/100, lead.pipeline.probability, lead.pipeline.expectedCloseDate, lead.pipeline.meetingDate, lead.pipeline.recommendedService, lead.pipeline.lossReason, lead.primaryContact.role, lead.primaryContact.socialLinks?.join(" "), lead.pipeline.status, lead.provenance.sourceLabel, lead.provenance.capturedAt,
  ])
  return [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n')
}

function parseRows(csv: string) {
  if (csv.length > 5_000_000) throw new Error('CSV exceeds the 5 MB limit.')
  const rows: string[][] = []
  let row: string[] = []; let cell = ''; let quoted = false; let quoteClosed = false
  for (let index = 0; index < csv.length; index += 1) {
    const char = csv[index]
    if (char === '"' && quoted && csv[index + 1] === '"') { cell += '"'; index += 1 }
    else if (char === '"' && quoted) { quoted = false; quoteClosed = true }
    else if (char === '"' && !cell && !quoteClosed) quoted = true
    else if (char === '"') throw new Error('Malformed CSV: quotes must enclose an entire field. Nothing was imported.')
    else if (quoteClosed && char !== ',' && char !== '\n' && char !== '\r') throw new Error('Malformed CSV: unexpected text after a closing quote. Nothing was imported.')
    else if (char === ',' && !quoted) { row.push(cell); cell = ''; quoteClosed = false }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && csv[index + 1] === '\n') index += 1
      row.push(cell); if (row.some(Boolean)) rows.push(row); row = []; cell = ''; quoteClosed = false
    } else { cell += char; if (cell.length > 100_000) throw new Error('CSV contains a field larger than 100,000 characters.') }
  }
  if (quoted) throw new Error('Malformed CSV: an opening quote has no closing quote. Nothing was imported.')
  row.push(cell); if (row.some(Boolean)) rows.push(row)
  return rows
}

export function importLeadsCsv(csv: string): LeadDraft[] {
  const [headerRow, ...rows] = parseRows(csv)
  if (!headerRow) return []
  const normalizedHeaders = headerRow.map(header=>header.replace(/^\uFEFF/,'').trim().toLowerCase())
  if (new Set(normalizedHeaders).size !== normalizedHeaders.length) throw new Error('CSV contains duplicate headers.')
  const supported = new Set(headers.map(header=>header.toLowerCase()))
  const unknown = normalizedHeaders.find(header=>!supported.has(header))
  if (unknown !== undefined) throw new Error(`Unknown CSV header: ${unknown || '(blank)'}.`)
  const lookup = new Map(normalizedHeaders.map((header, index) => [header, index]))
  const get = (row: string[], name: string) => row[lookup.get(name.toLowerCase()) ?? -1]?.trim() ?? ''
  if (!lookup.has('business name')) throw new Error('CSV requires a Business name column.')
  if (rows.length > 5000) throw new Error('Import at most 5000 prospects at a time.')
  return rows.map((row, index): LeadDraft => {
    if (row.length !== headerRow.length) throw new Error(`Row ${index+2}: column count does not match headers.`)
    const stageValue = get(row, 'Pipeline stage').toLowerCase().replaceAll(' ', '-')
    const mappedStage = stageValue === 'proposal' ? 'proposal-sent' : stageValue || 'new'
    if (!leadStages.includes(mappedStage as LeadStage)) throw new Error(`Row ${index+2}: invalid pipeline stage.`)
    const stage = mappedStage as LeadStage
    const value = Number(get(row, 'Estimated value').replace(/[$,]/g, ''))
    const draft: LeadDraft = {
      business: { name: get(row, 'Business name'), website: get(row, 'Website') || undefined, city: get(row, 'City') || undefined, state: get(row, 'State') || undefined, industry: get(row, 'Category') || undefined, notes: get(row, 'Notes') || undefined },
      primaryContact: { name: get(row, 'Contact name') || undefined, email: get(row, 'Email') || undefined, role: get(row, 'Contact role') || undefined, socialLinks: get(row, 'Social links').split(/\s+/).filter(Boolean), phone: get(row, 'Phone').replace(/^'(?=[+@=-])/, '') || undefined },
      pipeline: { stage, status: (get(row,'Status') || 'active') as LeadStatus, estimatedValueCents: Math.round(value * 100), estimatedMonthlyCents: Math.round(Number(get(row,'Monthly recurring').replace(/[$,]/g,''))*100), probability: get(row,'Probability') ? Number(get(row,'Probability')) : undefined, expectedCloseDate:get(row,'Expected close')||undefined, meetingDate:get(row,'Meeting date')||undefined, recommendedService:get(row,'Recommended service')||undefined, lossReason:get(row,'Loss reason')||undefined, lastContactDate: get(row, 'Last contact') || undefined, nextFollowUpDate: get(row, 'Next follow-up') || undefined, nextAction: get(row, 'Next action') || undefined, owner: get(row, 'Lead owner') || 'Steve' },
      provenance: { kind: (leadSourceKinds.includes(get(row,'Lead source') as LeadSourceKind) ? get(row,'Lead source') : 'manual') as LeadSourceKind, sourceLabel: get(row,'Source label') || get(row, 'Lead source') || 'CSV import', capturedAt: get(row,'Discovered date') || undefined },
    }
    try { validateLead(draft); if (!leadStatuses.includes(draft.pipeline.status)) throw new Error('Invalid status.') } catch(e) { throw new Error(`Row ${index+2}: ${e instanceof Error?e.message:'Invalid data'}. Nothing was imported.`) }
    return draft
  })
}
