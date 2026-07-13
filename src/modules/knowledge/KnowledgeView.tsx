import { ViewHeading } from '../../shared/components/ViewHeading'
import { KnowledgeCard } from './components/KnowledgeCard'
import { KnowledgeFilters } from './components/KnowledgeFilters'
import { KnowledgeForm } from './components/KnowledgeForm'
import {
  processingStatusLabels,
  sourceKindLabels,
  type KnowledgeEntry,
} from './knowledge.types'
import { useKnowledgeLibrary } from './useKnowledgeLibrary'

export type KnowledgeIntent = 'create' | 'search' | null

export function KnowledgeView({
  intent = null,
  onIntentHandled,
  selectedEntryId,
  onSelectionClear,
}: {
  intent?: KnowledgeIntent
  onIntentHandled?: () => void
  selectedEntryId?: string
  onSelectionClear?: () => void
}) {
  const library = useKnowledgeLibrary()

  return (
    <>
      <ViewHeading
        eyebrow="KNOWLEDGE ENGINE"
        title="Knowledge Library"
        description="Capture useful insight, preserve where it came from, and make it easy to find again."
      />

      {library.storageError && (
        <div className="error-banner" role="alert">
          <strong>Storage problem</strong>
          <span>{library.storageError}</span>
        </div>
      )}

      <div className="knowledge-layout">
        <section className="panel knowledge-form-panel">
          <KnowledgeForm
            onSubmit={library.addEntry}
            shouldFocusTitle={intent === 'create'}
            onFocusHandled={onIntentHandled}
          />
        </section>

        <section className="knowledge-library" aria-label="Knowledge library">
          <KnowledgeFilters
            query={library.query}
            sourceFilter={library.sourceFilter}
            statusFilter={library.statusFilter}
            resultCount={library.filteredEntries.length}
            onQueryChange={(query) => {
              onSelectionClear?.()
              library.setQuery(query)
            }}
            onSourceChange={(source) => {
              onSelectionClear?.()
              library.setSourceFilter(source)
            }}
            onStatusChange={(status) => {
              onSelectionClear?.()
              library.setStatusFilter(status)
            }}
            shouldFocusSearch={intent === 'search'}
            onFocusHandled={onIntentHandled}
          />

          {library.isLoading ? (
            <div className="panel compact-empty-state">Loading library…</div>
          ) : library.filteredEntries.length > 0 ? (
            <div className="knowledge-list">
              {library.filteredEntries.map((entry) => (
                <KnowledgeCard
                  key={entry.id}
                  entry={entry}
                  isSelected={entry.id === selectedEntryId}
                />
              ))}
            </div>
          ) : (
            <div className="panel compact-empty-state">
              <h3>No matching knowledge</h3>
              <p>
                Adjust your search or filters, or capture a new entry using the
                form.
              </p>
            </div>
          )}
        </section>
      </div>
    </>
  )
}

export function KnowledgeSummaryCard({
  entryCount,
  isLoading,
  hasStorageError,
}: {
  entryCount: number
  isLoading: boolean
  hasStorageError: boolean
}) {
  return (
    <article className="summary-card">
      <span>Knowledge Entries</span>
      <strong>{isLoading || hasStorageError ? '—' : entryCount}</strong>
    </article>
  )
}

export function RecentKnowledgeWidget({
  entries,
  isLoading,
  hasStorageError,
  onOpenKnowledge,
}: {
  entries: KnowledgeEntry[]
  isLoading: boolean
  hasStorageError: boolean
  onOpenKnowledge: () => void
}) {
  const recentEntries = [...entries]
    .sort(
      (first, second) =>
        new Date(second.createdAt).getTime() -
        new Date(first.createdAt).getTime(),
    )
    .slice(0, 3)

  return (
    <section className="panel recent-knowledge-panel">
      <div className="panel-heading panel-heading-row">
        <div>
          <p className="eyebrow">KNOWLEDGE ENGINE</p>
          <h3>Recent Knowledge</h3>
        </div>
        <button
          className="panel-action"
          type="button"
          onClick={onOpenKnowledge}
        >
          Open Knowledge Engine
        </button>
      </div>

      {isLoading ? (
        <div className="dashboard-widget-state">Loading recent entries…</div>
      ) : hasStorageError ? (
        <div className="dashboard-widget-state">
          Recent knowledge is temporarily unavailable.
        </div>
      ) : recentEntries.length === 0 ? (
        <div className="dashboard-widget-state">
          <strong>No knowledge entries yet</strong>
          <p>Open the Knowledge Engine to capture the first one.</p>
        </div>
      ) : (
        <div className="recent-knowledge-list">
          {recentEntries.map((entry) => (
            <article className="recent-knowledge-row" key={entry.id}>
              <strong>{entry.content.title}</strong>
              <div className="recent-knowledge-meta">
                <span>{sourceKindLabels[entry.provenance.kind]}</span>
                <span>{processingStatusLabels[entry.processing.status]}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
