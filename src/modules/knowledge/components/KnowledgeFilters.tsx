import { useEffect, useRef } from 'react'
import {
  knowledgeSourceKinds,
  processingStatuses,
  processingStatusLabels,
  sourceKindLabels,
  type KnowledgeSourceKind,
  type ProcessingStatus,
} from '../knowledge.types'

type KnowledgeFiltersProps = {
  query: string
  sourceFilter: KnowledgeSourceKind | 'all'
  statusFilter: ProcessingStatus | 'all'
  resultCount: number
  onQueryChange: (query: string) => void
  onSourceChange: (source: KnowledgeSourceKind | 'all') => void
  onStatusChange: (status: ProcessingStatus | 'all') => void
  shouldFocusSearch?: boolean
  onFocusHandled?: () => void
}

export function KnowledgeFilters({
  query,
  sourceFilter,
  statusFilter,
  resultCount,
  onQueryChange,
  onSourceChange,
  onStatusChange,
  shouldFocusSearch = false,
  onFocusHandled,
}: KnowledgeFiltersProps) {
  const searchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!shouldFocusSearch) {
      return
    }

    searchInputRef.current?.focus()
    onFocusHandled?.()
  }, [onFocusHandled, shouldFocusSearch])

  return (
    <div className="knowledge-filters">
      <label className="field search-field">
        <span>Search library</span>
        <input
          ref={searchInputRef}
          type="search"
          value={query}
          placeholder="Search titles, summaries, and tags"
          onChange={(event) => onQueryChange(event.target.value)}
        />
      </label>

      <label className="field">
        <span>Source</span>
        <select
          value={sourceFilter}
          onChange={(event) =>
            onSourceChange(event.target.value as KnowledgeSourceKind | 'all')
          }
        >
          <option value="all">All sources</option>
          {knowledgeSourceKinds.map((sourceKind) => (
            <option key={sourceKind} value={sourceKind}>
              {sourceKindLabels[sourceKind]}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Status</span>
        <select
          value={statusFilter}
          onChange={(event) =>
            onStatusChange(event.target.value as ProcessingStatus | 'all')
          }
        >
          <option value="all">All statuses</option>
          {processingStatuses.map((status) => (
            <option key={status} value={status}>
              {processingStatusLabels[status]}
            </option>
          ))}
        </select>
      </label>

      <p className="filter-count" aria-live="polite">
        {resultCount} {resultCount === 1 ? 'entry' : 'entries'}
      </p>
    </div>
  )
}
