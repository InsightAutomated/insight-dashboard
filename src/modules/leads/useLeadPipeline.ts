import { useEffect, useMemo, useState } from 'react'
import { activityService } from '../../shared/activity/activity.service'
import { commitWorkspaceMutation } from '../../shared/cloud/workspaceCoordinator'
import { leadRepository } from './lead.repository'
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
      lead.primaryContact.role,
      lead.provenance.sourceLabel,
      lead.provenance.kind,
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
      qualified: 0,
      replied: 0,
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

  useEffect(() => { const refresh=()=>{ try { setLeads(leadRepository.list()); setStorageError(null) } catch(e) { setStorageError(e instanceof Error?e.message:'Workspace data unavailable.') } }; window.addEventListener('insight-workspace-changed',refresh); window.addEventListener('storage',refresh); return ()=>{window.removeEventListener('insight-workspace-changed',refresh);window.removeEventListener('storage',refresh)} }, [])
  useEffect(() => {
    try {
      setLeads(leadRepository.list())
    } catch (error) {
      setStorageError(
        error instanceof Error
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

  async function addLead(draft: LeadDraft) {
    let newLead: Lead

    try {
      newLead = await commitWorkspaceMutation(() => {
        const created = leadRepository.create(draft)
        activityService.recordLeadCreated({
          entityId: created.id,
          title: created.business.name,
          description: created.primaryContact.name
            ? `${created.primaryContact.name} · ${leadStageLabels[created.pipeline.stage]}`
            : `Stage: ${leadStageLabels[created.pipeline.stage]}`,
          metadata: { stage: created.pipeline.stage, status: created.pipeline.status, sourceKind: created.provenance.kind },
        })
        return created
      }, { kind: 'lead.create' })
      setLeads((currentLeads) => [newLead, ...currentLeads])
      setStorageError(null)
    } catch (error) {
      setStorageError(
        error instanceof Error
          ? error.message
          : 'The lead could not be saved.',
      )
      return false
    }

    return true
  }

  async function updateLead(id: string, draft: LeadDraft) {
    try {
      const updated = await commitWorkspaceMutation(() => {
        const saved = leadRepository.update(id, draft)
        activityService.recordLeadUpdated({ entityId: saved.id, title: saved.business.name })
        return saved
      }, { kind: 'lead.update', recordId: id })
      setLeads((current) => current.map((lead) => lead.id === id ? updated : lead))
      setStorageError(null)
      return true
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : 'The lead could not be updated.')
      return false
    }
  }

  async function deleteLead(id: string) {
    try {
      const lead = leads.find((item) => item.id === id)
      await commitWorkspaceMutation(() => {
        leadRepository.remove(id)
        if (lead) activityService.recordLeadDeleted({ entityId: id, title: lead.business.name })
      }, { kind: 'lead.archive', recordId: id })
      setLeads(leadRepository.list())
      return true
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : 'The lead could not be deleted.')
      return false
    }
  }

  async function importLeads(drafts: LeadDraft[]) {
    try {
      const imported = await commitWorkspaceMutation(() => leadRepository.importMany(drafts), { kind: 'lead.import', count: drafts.length })
      setLeads((current) => [...imported, ...current])
      return imported.length
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : 'The leads could not be imported.')
      return 0
    }
  }

  return {
    refresh: () => { try { setLeads(leadRepository.list()); setStorageError(null) } catch(e) { setStorageError(e instanceof Error ? e.message : 'Prospects unavailable.') } },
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
