import { useEffect, useMemo, useState } from 'react'
import { activityService } from '../../shared/activity/activity.service'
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

  function addEntry(draft: KnowledgeEntryDraft) {
    let newEntry: KnowledgeEntry

    try {
      newEntry = knowledgeRepository.create(draft)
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

    activityService.recordKnowledgeEntryCreated({
      entityId: newEntry.id,
      title: newEntry.content.title,
      description: `${sourceKindLabels[newEntry.provenance.kind]} · ${processingStatusLabels[newEntry.processing.status]}`,
      metadata: {
        sourceKind: newEntry.provenance.kind,
        processingStatus: newEntry.processing.status,
      },
    })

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
