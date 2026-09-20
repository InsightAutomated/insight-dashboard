import type { GlobalSearchRecord } from '../../shared/search/globalSearch.types'
import {
  leadSourceKindLabels,
  leadStageLabels,
  leadStatusLabels,
  type Lead,
} from './lead.types'

export function createLeadSearchRecords(
  leads: Lead[],
): GlobalSearchRecord[] {
  return leads.map((lead) => {
    const sourceLabel = leadSourceKindLabels[lead.provenance.kind]
    const stageLabel = leadStageLabels[lead.pipeline.stage]
    const statusLabel = leadStatusLabels[lead.pipeline.status]
    const location = [lead.business.city, lead.business.state]
      .filter(Boolean)
      .join(', ')
    const context = [
      lead.primaryContact.name,
      lead.business.industry,
      location,
      stageLabel,
      statusLabel,
    ]
      .filter(Boolean)
      .join(' · ')

    return {
      id: `leads:${lead.id}`,
      entityId: lead.id,
      module: 'leads',
      resultType: 'lead',
      title: lead.business.name,
      context: context || 'Lead record',
      updatedAt: lead.updatedAt,
      titleSearchText: lead.business.name.toLowerCase(),
      searchableText: [
        lead.business.name,
        lead.primaryContact.name,
        lead.primaryContact.email,
        lead.primaryContact.phone,
        lead.business.website,
        lead.business.notes,
        lead.business.city,
        lead.business.state,
        lead.business.industry,
        lead.provenance.kind,
        sourceLabel,
        lead.provenance.sourceLabel,
        lead.pipeline.recommendedService,
        lead.pipeline.nextAction,
        lead.revenue?.researchSummary,
        lead.revenue?.painPoints,
        lead.pipeline.stage,
        stageLabel,
        lead.pipeline.status,
        statusLabel,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
    }
  })
}
