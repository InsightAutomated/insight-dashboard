import { useEffect, useMemo, useState } from 'react'
import { activityService } from '../../shared/activity/activity.service'
import { leadRepository } from '../leads/lead.repository'
import { calculateProposalPortfolioValue } from './proposal.calculations'
import {
  ProposalStorageError,
  proposalRepository,
} from './proposal.repository'
import {
  proposalRelatedRecordTypeLabels,
  proposalStatusLabels,
  proposalStatuses,
  type Proposal,
  type ProposalDraft,
  type ProposalRelatedRecordType,
  type ProposalStatus,
} from './proposal.types'

type StatusFilter = ProposalStatus | 'all'
type SourceFilter = ProposalRelatedRecordType | 'all'

export function filterProposals(
  proposals: Proposal[],
  query: string,
  statusFilter: StatusFilter,
  sourceFilter: SourceFilter,
) {
  const normalizedQuery = query.trim().toLowerCase()
  return proposals.filter((proposal) => {
    const searchableText = [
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
      proposal.identity.relatedRecord.type,
      proposalRelatedRecordTypeLabels[proposal.identity.relatedRecord.type],
      proposal.workflow.internalNotes,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    return (
      (!normalizedQuery || searchableText.includes(normalizedQuery)) &&
      (statusFilter === 'all' || proposal.workflow.status === statusFilter) &&
      (sourceFilter === 'all' ||
        proposal.identity.relatedRecord.type === sourceFilter)
    )
  })
}

export function getProposalSummary(proposals: Proposal[]) {
  const statusCounts = proposalStatuses.reduce<Record<ProposalStatus, number>>(
    (counts, status) => {
      counts[status] = proposals.filter(
        (proposal) => proposal.workflow.status === status,
      ).length
      return counts
    },
    { draft: 0, ready: 0, sent: 0, accepted: 0, declined: 0, expired: 0 },
  )
  return {
    total: proposals.length,
    statusCounts,
    ...calculateProposalPortfolioValue(proposals),
  }
}

export function useProposalLibrary() {
  const [proposals, setProposals] = useState<Proposal[]>([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all')
  const [storageError, setStorageError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    try {
      setProposals(proposalRepository.list())
    } catch (error) {
      setStorageError(
        error instanceof ProposalStorageError
          ? error.message
          : 'The proposal library could not be loaded.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  const filteredProposals = useMemo(
    () => filterProposals(proposals, query, statusFilter, sourceFilter),
    [proposals, query, statusFilter, sourceFilter],
  )
  const summary = useMemo(() => getProposalSummary(proposals), [proposals])

  function createProposal(draft: ProposalDraft) {
    let proposal: Proposal
    try {
      proposal = proposalRepository.create(draft)
      setProposals((current) => [proposal, ...current])
      setStorageError(null)
    } catch (error) {
      setStorageError(
        error instanceof ProposalStorageError
          ? error.message
          : 'The proposal could not be saved.',
      )
      return null
    }

    activityService.recordProposalCreated({
      entityId: proposal.id,
      title: proposal.identity.title,
      description: `${proposal.proposalNumber} · ${proposal.identity.businessOrOrganization}`,
      metadata: {
        proposalNumber: proposal.proposalNumber,
        status: proposal.workflow.status,
      },
    })
    return proposal
  }

  function updateProposal(id: string, draft: ProposalDraft) {
    try {
      const updated = proposalRepository.update(id, draft)
      setProposals((current) =>
        current.map((proposal) => (proposal.id === id ? updated : proposal)),
      )
      setStorageError(null)
      activityService.recordGeneric({ eventType: 'proposal.updated', module: 'proposals', action: 'updated', entityId: id, title: updated.identity.title, description: proposalStatusLabels[updated.workflow.status] })
      if (updated.identity.relatedRecord.type === 'lead' && updated.identity.relatedRecord.id && ['accepted', 'declined'].includes(updated.workflow.status)) {
        const lead = leadRepository.list().find((item) => item.id === updated.identity.relatedRecord.id)
        if (lead) leadRepository.update(lead.id, { business: lead.business, primaryContact: lead.primaryContact, provenance: lead.provenance, pipeline: { ...lead.pipeline, stage: updated.workflow.status === 'accepted' ? 'won' : 'lost', status: updated.workflow.status === 'accepted' ? 'archived' : lead.pipeline.status } })
      }
      return updated
    } catch (error) {
      setStorageError(
        error instanceof ProposalStorageError
          ? error.message
          : 'The proposal could not be updated.',
      )
      return null
    }
  }

  return {
    proposals,
    filteredProposals,
    summary,
    query,
    statusFilter,
    sourceFilter,
    storageError,
    isLoading,
    setQuery,
    setStatusFilter,
    setSourceFilter,
    createProposal,
    updateProposal,
  }
}
