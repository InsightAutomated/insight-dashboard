import { useEffect, useMemo, useState } from 'react'
import { activityService } from '../../shared/activity/activity.service'
import { commitWorkspaceMutation } from '../../shared/cloud/workspaceCoordinator'
import { ClientStorageError, clientRepository } from './client.repository'
import { getClientSearchText } from './client.search'
import {
  clientStatusLabels,
  type Client,
  type ClientDraft,
  type ClientStatus,
} from './client.types'

type StatusFilter = ClientStatus | 'all'

export function filterClients(
  clients: Client[],
  query: string,
  statusFilter: StatusFilter,
  industryFilter: string,
) {
  const normalizedQuery = query.trim().toLowerCase()

  return clients.filter((client) => {
    const matchesQuery =
      normalizedQuery === '' || getClientSearchText(client).includes(normalizedQuery)
    const matchesStatus =
      statusFilter === 'all' || client.status === statusFilter
    const matchesIndustry =
      industryFilter === 'all' || client.company.industry === industryFilter

    return matchesQuery && matchesStatus && matchesIndustry
  })
}

export function getClientSummary(clients: Client[], now = new Date()) {
  const newClientThreshold = new Date(now)
  newClientThreshold.setDate(newClientThreshold.getDate() - 30)

  return {
    total: clients.length,
    new: clients.filter(
      (client) => new Date(client.createdAt) >= newClientThreshold,
    ).length,
    active: clients.filter((client) => client.status === 'active').length,
  }
}

export function useClientDirectory() {
  const [clients, setClients] = useState<Client[]>([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [industryFilter, setIndustryFilter] = useState('all')
  const [storageError, setStorageError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => { const refresh=()=>{ try { setClients(clientRepository.list()); setStorageError(null) } catch(e) { setStorageError(e instanceof Error?e.message:'Workspace data unavailable.') } }; window.addEventListener('insight-workspace-changed',refresh); window.addEventListener('storage',refresh); return ()=>{window.removeEventListener('insight-workspace-changed',refresh);window.removeEventListener('storage',refresh)} }, [])
  useEffect(() => {
    try {
      setClients(clientRepository.list())
    } catch (error) {
      setStorageError(
        error instanceof ClientStorageError
          ? error.message
          : 'The client directory could not be loaded.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  const industries = useMemo(
    () =>
      Array.from(
        new Set(
          clients
            .map((client) => client.company.industry)
            .filter((industry): industry is string => Boolean(industry)),
        ),
      ).sort((first, second) => first.localeCompare(second)),
    [clients],
  )
  const filteredClients = useMemo(
    () => filterClients(clients, query, statusFilter, industryFilter),
    [clients, query, statusFilter, industryFilter],
  )
  const summary = useMemo(() => getClientSummary(clients), [clients])

  async function addClient(draft: ClientDraft) {
    let newClient: Client

    try {
      newClient = await commitWorkspaceMutation(() => {
        const created = clientRepository.create(draft)
        const contactName = [created.primaryContact.firstName, created.primaryContact.lastName].join(' ')
        activityService.recordClientCreated({
          entityId: created.id,
          title: created.company.name,
          description: `${contactName} · ${clientStatusLabels[created.status]}`,
          metadata: { status: created.status, ...(created.company.industry ? { industry: created.company.industry } : {}) },
        })
        return created
      }, { kind: 'client.create' })
      setClients((currentClients) => [newClient, ...currentClients])
      setStorageError(null)
    } catch (error) {
      setStorageError(
        error instanceof ClientStorageError
          ? error.message
          : 'The client could not be saved.',
      )
      return false
    }

    return true
  }

  async function updateClient(id: string, draft: ClientDraft) {
    try {
      const updated = await commitWorkspaceMutation(() => {
        const saved = clientRepository.update(id, draft)
        activityService.recordGeneric({ eventType: 'client.updated', module: 'clients', action: 'updated', entityId: id, title: saved.company.name })
        return saved
      }, { kind: 'client.update', recordId: id })
      setClients((current) => current.map((client) => client.id === id ? updated : client))
      return true
    } catch (error) {
      setStorageError(error instanceof ClientStorageError ? error.message : 'The client could not be updated.')
      return false
    }
  }

  async function deleteClient(id: string) {
    try {
      const client = clients.find((item) => item.id === id)
      await commitWorkspaceMutation(() => {
        clientRepository.remove(id)
        if (client) activityService.recordGeneric({ eventType: 'client.deleted', module: 'clients', action: 'deleted', entityId: id, title: client.company.name })
      }, { kind: 'client.archive', recordId: id })
      setClients((current) => current.filter((item) => item.id !== id))
      return true
    } catch (error) {
      setStorageError(error instanceof ClientStorageError ? error.message : 'The client could not be deleted.')
      return false
    }
  }

  return {
    clients,
    filteredClients,
    industries,
    summary,
    query,
    statusFilter,
    industryFilter,
    storageError,
    isLoading,
    setQuery,
    setStatusFilter,
    setIndustryFilter,
    addClient,
    updateClient,
    deleteClient,
  }
}
