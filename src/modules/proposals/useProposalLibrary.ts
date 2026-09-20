import { useEffect, useMemo, useState } from 'react'
import { activityService } from '../../shared/activity/activity.service'
import { commitWorkspaceMutation } from '../../shared/cloud/workspaceCoordinator'
import { calculateProposalPortfolioValue } from './proposal.calculations'
import {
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

  useEffect(() => { const refresh=()=>{ try { setProposals(proposalRepository.list()); setStorageError(null) } catch(e) { setStorageError(e instanceof Error?e.message:'Workspace data unavailable.') } }; window.addEventListener('insight-workspace-changed',refresh); window.addEventListener('storage',refresh); return ()=>{window.removeEventListener('insight-workspace-changed',refresh);window.removeEventListener('storage',refresh)} }, [])
  useEffect(() => {
    try {
      setProposals(proposalRepository.list())
    } catch (error) {
      setStorageError(
        error instanceof Error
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

  async function createProposal(draft: ProposalDraft) {
    let proposal: Proposal
    try {
      proposal = await commitWorkspaceMutation(() => {
        const created = proposalRepository.create(draft)
        activityService.recordProposalCreated({
          entityId: created.id,
          title: created.identity.title,
          description: `${created.proposalNumber} · ${created.identity.businessOrOrganization}`,
          metadata: { proposalNumber: created.proposalNumber, status: created.workflow.status },
        })
        return created
      }, { kind: 'proposal.create' })
      setProposals((current) => [proposal, ...current])
      setStorageError(null)
    } catch (error) {
      setStorageError(
        error instanceof Error
          ? error.message
          : 'The proposal could not be saved.',
      )
      return null
    }

    return proposal
  }

  async function updateProposal(id: string, draft: ProposalDraft) {
    try {
      const updated = await commitWorkspaceMutation(() => {
        const saved = proposalRepository.update(id, draft)
        activityService.recordGeneric({ eventType: 'proposal.updated', module: 'proposals', action: 'updated', entityId: id, title: saved.identity.title, description: proposalStatusLabels[saved.workflow.status] })
        return saved
      }, { kind: 'proposal.update', recordId: id })
      setProposals((current) =>
        current.map((proposal) => (proposal.id === id ? updated : proposal)),
      )
      setStorageError(null)
      return updated
    } catch (error) {
      setStorageError(
        error instanceof Error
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
