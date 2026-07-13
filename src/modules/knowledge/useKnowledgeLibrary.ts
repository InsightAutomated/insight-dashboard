import { useEffect, useMemo, useState } from 'react'
import {
  KnowledgeStorageError,
  knowledgeRepository,
} from './knowledge.repository'
import type {
  KnowledgeEntry,
  KnowledgeEntryDraft,
  KnowledgeSourceKind,
  ProcessingStatus,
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
    try {
      const newEntry = knowledgeRepository.create(draft)
      setEntries((currentEntries) => [newEntry, ...currentEntries])
      setStorageError(null)
      return true
    } catch (error) {
      setStorageError(
        error instanceof KnowledgeStorageError
          ? error.message
          : 'The knowledge entry could not be saved.',
      )
      return false
    }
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
