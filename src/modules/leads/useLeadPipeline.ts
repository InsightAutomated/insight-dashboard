import { useEffect, useMemo, useState } from 'react'
import { activityService } from '../../shared/activity/activity.service'
import { LeadStorageError, leadRepository } from './lead.repository'
import {
  leadStageLabels,
  leadStages,
  type Lead,
  type LeadDraft,
  type LeadStage,
  type LeadStatus,
} from './lead.types'

type StageFilter = LeadStage | 'all'
type StatusFilter = LeadStatus | 'all'

export function filterLeads(
  leads: Lead[],
  query: string,
  stageFilter: StageFilter,
  statusFilter: StatusFilter,
) {
  const normalizedQuery = query.trim().toLowerCase()

  return leads.filter((lead) => {
    const searchableText = [
      lead.business.name,
      lead.business.website,
      lead.business.city,
      lead.business.state,
      lead.business.industry,
      lead.business.notes,
      lead.primaryContact.name,
      lead.primaryContact.email,
      lead.primaryContact.phone,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()

    const matchesQuery =
      normalizedQuery === '' || searchableText.includes(normalizedQuery)
    const matchesStage =
      stageFilter === 'all' || lead.pipeline.stage === stageFilter
    const matchesStatus =
      statusFilter === 'all' || lead.pipeline.status === statusFilter

    return matchesQuery && matchesStage && matchesStatus
  })
}

export function getLeadStageTotals(leads: Lead[]) {
  return leadStages.reduce<Record<LeadStage, number>>(
    (totals, stage) => {
      totals[stage] = leads.filter(
        (lead) => lead.pipeline.stage === stage,
      ).length
      return totals
    },
    {
      new: 0,
      researching: 0,
      contacted: 0,
      qualified: 0,
      proposal: 0,
      won: 0,
      lost: 0,
    },
  )
}

export function useLeadPipeline() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [query, setQuery] = useState('')
  const [stageFilter, setStageFilter] = useState<StageFilter>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [storageError, setStorageError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    try {
      setLeads(leadRepository.list())
    } catch (error) {
      setStorageError(
        error instanceof LeadStorageError
          ? error.message
          : 'The lead pipeline could not be loaded.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  const filteredLeads = useMemo(
    () => filterLeads(leads, query, stageFilter, statusFilter),
    [leads, query, stageFilter, statusFilter],
  )

  const stageTotals = useMemo(() => getLeadStageTotals(leads), [leads])

  function addLead(draft: LeadDraft) {
    let newLead: Lead

    try {
      newLead = leadRepository.create(draft)
      setLeads((currentLeads) => [newLead, ...currentLeads])
      setStorageError(null)
    } catch (error) {
      setStorageError(
        error instanceof LeadStorageError
          ? error.message
          : 'The lead could not be saved.',
      )
      return false
    }

    activityService.recordLeadCreated({
      entityId: newLead.id,
      title: newLead.business.name,
      description: newLead.primaryContact.name
        ? `${newLead.primaryContact.name} · ${leadStageLabels[newLead.pipeline.stage]}`
        : `Stage: ${leadStageLabels[newLead.pipeline.stage]}`,
      metadata: {
        stage: newLead.pipeline.stage,
        status: newLead.pipeline.status,
        sourceKind: newLead.provenance.kind,
      },
    })

    return true
  }

  return {
    leads,
    filteredLeads,
    stageTotals,
    query,
    stageFilter,
    statusFilter,
    storageError,
    isLoading,
    setQuery,
    setStageFilter,
    setStatusFilter,
    addLead,
  }
}
