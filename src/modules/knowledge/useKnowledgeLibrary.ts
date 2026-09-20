import { useEffect, useMemo, useState } from 'react'
import { activityService } from '../../shared/activity/activity.service'
import { commitWorkspaceMutation } from '../../shared/cloud/workspaceCoordinator'
import {
  KnowledgeStorageError,
  knowledgeRepository,
} from './knowledge.repository'
import {
  processingStatusLabels,
  sourceKindLabels,
  type KnowledgeEntry,
  type KnowledgeEntryDraft,
  type KnowledgeSourceKind,
  type ProcessingStatus,
} from './knowledge.types'

type SourceFilter = KnowledgeSourceKind | 'all'
type StatusFilter = ProcessingStatus | 'all'

export function filterKnowledgeEntries(
  entries: KnowledgeEntry[],
  query: string,
  sourceFilter: SourceFilter,
  statusFilter: StatusFilter,
) {
  const normalizedQuery = query.trim().toLowerCase()

  return entries.filter((entry) => {
    const searchableText = [
      entry.content.title,
      entry.content.summary,
      ...entry.content.tags,
    ]
      .join(' ')
      .toLowerCase()

    const matchesQuery =
      normalizedQuery === '' || searchableText.includes(normalizedQuery)
    const matchesSource =
      sourceFilter === 'all' || entry.provenance.kind === sourceFilter
    const matchesStatus =
      statusFilter === 'all' || entry.processing.status === statusFilter

    return matchesQuery && matchesSource && matchesStatus
  })
}

export function useKnowledgeLibrary() {
  const [entries, setEntries] = useState<KnowledgeEntry[]>([])
  const [query, setQuery] = useState('')
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [storageError, setStorageError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const refresh = () => { try { setEntries(knowledgeRepository.list()); setStorageError(null) } catch (error) { setStorageError(error instanceof Error ? error.message : 'Workspace data unavailable.') } }
    window.addEventListener('insight-workspace-changed', refresh)
    window.addEventListener('storage', refresh)
    return () => { window.removeEventListener('insight-workspace-changed', refresh); window.removeEventListener('storage', refresh) }
  }, [])

  useEffect(() => {
    try {
      setEntries(knowledgeRepository.list())
    } catch (error) {
      setStorageError(
        error instanceof KnowledgeStorageError
          ? error.message
          : 'The knowledge library could not be loaded.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  const filteredEntries = useMemo(() => {
    return filterKnowledgeEntries(
      entries,
      query,
      sourceFilter,
      statusFilter,
    )
  }, [entries, query, sourceFilter, statusFilter])

  async function addEntry(draft: KnowledgeEntryDraft) {
    let newEntry: KnowledgeEntry

    try {
      newEntry = await commitWorkspaceMutation(() => {
        const created = knowledgeRepository.create(draft)
        activityService.recordKnowledgeEntryCreated({
          entityId: created.id,
          title: created.content.title,
          description: `${sourceKindLabels[created.provenance.kind]} · ${processingStatusLabels[created.processing.status]}`,
          metadata: { sourceKind: created.provenance.kind, processingStatus: created.processing.status },
        })
        return created
      }, { kind: 'knowledge.create' })
      setEntries((currentEntries) => [newEntry, ...currentEntries])
      setStorageError(null)
    } catch (error) {
      setStorageError(
        error instanceof KnowledgeStorageError
          ? error.message
          : 'The knowledge entry could not be saved.',
      )
      return false
    }

    return true
  }

  return {
    entries,
    filteredEntries,
    query,
    sourceFilter,
    statusFilter,
    storageError,
    isLoading,
    setQuery,
    setSourceFilter,
    setStatusFilter,
    addEntry,
  }
}
