import type { Lead, LeadDraft, LeadStage } from './lead.types'
import { leadStages } from './lead.types'

const headers = ['Business name', 'Contact name', 'Email', 'Phone', 'Website', 'City', 'State', 'Category', 'Lead source', 'Pipeline stage', 'Estimated value', 'Notes', 'Last contact', 'Next follow-up', 'Next action', 'Lead owner']

function escapeCell(value: unknown) {
  const text = String(value ?? '')
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function exportLeadsCsv(leads: Lead[]) {
  const rows = leads.map((lead) => [
    lead.business.name, lead.primaryContact.name, lead.primaryContact.email, lead.primaryContact.phone,
    lead.business.website, lead.business.city, lead.business.state, lead.business.industry,
    lead.provenance.kind, lead.pipeline.stage, (lead.pipeline.estimatedValueCents ?? 0) / 100,
    lead.business.notes, lead.pipeline.lastContactDate, lead.pipeline.nextFollowUpDate,
    lead.pipeline.nextAction, lead.pipeline.owner,
  ])
  return [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n')
}

function parseRows(csv: string) {
  const rows: string[][] = []
  let row: string[] = []; let cell = ''; let quoted = false
  for (let index = 0; index < csv.length; index += 1) {
    const char = csv[index]
    if (char === '"' && quoted && csv[index + 1] === '"') { cell += '"'; index += 1 }
    else if (char === '"') quoted = !quoted
    else if (char === ',' && !quoted) { row.push(cell); cell = '' }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && csv[index + 1] === '\n') index += 1
      row.push(cell); if (row.some(Boolean)) rows.push(row); row = []; cell = ''
    } else cell += char
  }
  row.push(cell); if (row.some(Boolean)) rows.push(row)
  return rows
}

export function importLeadsCsv(csv: string): LeadDraft[] {
  const [headerRow, ...rows] = parseRows(csv)
  if (!headerRow) return []
  const lookup = new Map(headerRow.map((header, index) => [header.trim().toLowerCase(), index]))
  const get = (row: string[], name: string) => row[lookup.get(name.toLowerCase()) ?? -1]?.trim() ?? ''
  return rows.map((row): LeadDraft => {
    const stageValue = get(row, 'Pipeline stage').toLowerCase().replaceAll(' ', '-')
    const stage: LeadStage = leadStages.includes(stageValue as LeadStage) ? stageValue as LeadStage : 'new'
    const value = Number(get(row, 'Estimated value').replace(/[$,]/g, ''))
    return {
      business: { name: get(row, 'Business name'), website: get(row, 'Website') || undefined, city: get(row, 'City') || undefined, state: get(row, 'State') || undefined, industry: get(row, 'Category') || undefined, notes: get(row, 'Notes') || undefined },
      primaryContact: { name: get(row, 'Contact name') || undefined, email: get(row, 'Email') || undefined, phone: get(row, 'Phone') || undefined },
      pipeline: { stage, status: 'active', estimatedValueCents: Number.isFinite(value) ? Math.round(value * 100) : undefined, lastContactDate: get(row, 'Last contact') || undefined, nextFollowUpDate: get(row, 'Next follow-up') || undefined, nextAction: get(row, 'Next action') || undefined, owner: get(row, 'Lead owner') || 'Steve' },
      provenance: { kind: 'manual', sourceLabel: get(row, 'Lead source') || 'CSV import' },
    }
  }).filter((draft) => draft.business.name.length >= 2)
}
