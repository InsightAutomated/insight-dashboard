import { ViewHeading } from '../../shared/components/ViewHeading'
import { KnowledgeCard } from './components/KnowledgeCard'
import { KnowledgeFilters } from './components/KnowledgeFilters'
import { KnowledgeForm } from './components/KnowledgeForm'
import { useKnowledgeLibrary } from './useKnowledgeLibrary'

export function KnowledgeView() {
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
          <KnowledgeForm onSubmit={library.addEntry} />
        </section>

        <section className="knowledge-library" aria-label="Knowledge library">
          <KnowledgeFilters
            query={library.query}
            sourceFilter={library.sourceFilter}
            statusFilter={library.statusFilter}
            resultCount={library.filteredEntries.length}
            onQueryChange={library.setQuery}
            onSourceChange={library.setSourceFilter}
            onStatusChange={library.setStatusFilter}
          />

          {library.isLoading ? (
            <div className="panel compact-empty-state">Loading library…</div>
          ) : library.filteredEntries.length > 0 ? (
            <div className="knowledge-list">
              {library.filteredEntries.map((entry) => (
                <KnowledgeCard key={entry.id} entry={entry} />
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

export function KnowledgeSummaryCard() {
  const { entries, isLoading, storageError } = useKnowledgeLibrary()

  return (
    <article className="summary-card">
      <span>Knowledge Entries</span>
      <strong>{isLoading || storageError ? '—' : entries.length}</strong>
    </article>
  )
}
