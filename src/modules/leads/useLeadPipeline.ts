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
      'ready-for-outreach': 0,
      contacted: 0,
      'follow-up': 0,
      discovery: 0,
      'proposal-sent': 0,
      negotiation: 0,
      won: 0,
      lost: 0,
      inactive: 0,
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

  function updateLead(id: string, draft: LeadDraft) {
    try {
      const updated = leadRepository.update(id, draft)
      setLeads((current) => current.map((lead) => lead.id === id ? updated : lead))
      activityService.recordLeadUpdated({ entityId: updated.id, title: updated.business.name })
      return true
    } catch (error) {
      setStorageError(error instanceof LeadStorageError ? error.message : 'The lead could not be updated.')
      return false
    }
  }

  function deleteLead(id: string) {
    try {
      const lead = leads.find((item) => item.id === id)
      leadRepository.remove(id)
      setLeads((current) => current.filter((item) => item.id !== id))
      if (lead) activityService.recordLeadDeleted({ entityId: id, title: lead.business.name })
      return true
    } catch (error) {
      setStorageError(error instanceof LeadStorageError ? error.message : 'The lead could not be deleted.')
      return false
    }
  }

  function importLeads(drafts: LeadDraft[]) {
    try {
      const imported = leadRepository.importMany(drafts)
      setLeads((current) => [...imported, ...current])
      return imported.length
    } catch (error) {
      setStorageError(error instanceof LeadStorageError ? error.message : 'The leads could not be imported.')
      return 0
    }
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
    updateLead,
    deleteLead,
    importLeads,
  }
}
