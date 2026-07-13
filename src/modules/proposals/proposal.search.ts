import type { GlobalSearchRecord } from '../../shared/search/globalSearch.types'
import { proposalStatusLabels, type Proposal } from './proposal.types'

export function createProposalSearchRecords(
  proposals: Proposal[],
): GlobalSearchRecord[] {
  return proposals.map((proposal) => ({
    id: `proposals:${proposal.id}`,
    entityId: proposal.id,
    module: 'proposals',
    resultType: 'proposal',
    title: proposal.identity.title,
    context: [
      proposal.proposalNumber,
      proposal.identity.businessOrOrganization,
      proposalStatusLabels[proposal.workflow.status],
    ].join(' · '),
    updatedAt: proposal.updatedAt,
    titleSearchText: `${proposal.identity.title} ${proposal.proposalNumber}`.toLowerCase(),
    searchableText: [
      proposal.identity.title,
      proposal.proposalNumber,
      proposal.identity.businessOrOrganization,
      proposal.identity.primaryContactName,
      ...proposal.scopeItems.flatMap((item) => [
        item.title,
        item.description,
        item.deliverables,
      ]),
      ...proposal.pricing.items.flatMap((item) => [item.name, item.description]),
      proposal.workflow.status,
      proposalStatusLabels[proposal.workflow.status],
      proposal.workflow.internalNotes,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase(),
  }))
}
