import {
  globalSearchModuleLabels,
  globalSearchResultTypeLabels,
  type GlobalSearchRecord,
  type GlobalSearchResult,
} from '../search/globalSearch.types'
import { useGlobalSearch } from '../search/useGlobalSearch'

type GlobalSearchProps = {
  records: GlobalSearchRecord[]
  isLoading: boolean
  onSelectResult: (result: GlobalSearchResult) => void
}

export function GlobalSearch({
  records,
  isLoading,
  onSelectResult,
}: GlobalSearchProps) {
  const search = useGlobalSearch(records)

  return (
    <section className="panel global-search-panel">
      <div className="panel-heading">
        <p className="eyebrow">GLOBAL SEARCH</p>
        <h3>Find anything</h3>
      </div>

      <label className="field global-search-field">
        <span>Search records, activity, and conversations</span>
        <input
          type="search"
          value={search.query}
          placeholder="Search across Insight OS"
          aria-controls="global-search-results"
          onChange={(event) => search.setQuery(event.target.value)}
        />
      </label>

      <div id="global-search-results" aria-live="polite">
        {!search.hasMeaningfulQuery ? (
          search.query.trim().length > 0 && (
            <p className="global-search-hint">
              Enter at least 2 characters to search.
            </p>
          )
        ) : isLoading ? (
          <div className="global-search-state">Searching current records…</div>
        ) : search.results.length === 0 ? (
          <div className="global-search-state">
            <strong>No matching results</strong>
            <p>Try a project, business, contact, topic, owner, or status.</p>
          </div>
        ) : (
          <div className="global-search-groups">
            {search.knowledgeResults.length > 0 && (
              <SearchResultGroup
                module="knowledge"
                results={search.knowledgeResults}
                onSelectResult={onSelectResult}
              />
            )}
            {search.leadResults.length > 0 && (
              <SearchResultGroup
                module="leads"
                results={search.leadResults}
                onSelectResult={onSelectResult}
              />
            )}
            {search.projectResults.length > 0 && (
              <SearchResultGroup
                module="projects"
                results={search.projectResults}
                onSelectResult={onSelectResult}
              />
            )}
            {search.clientResults.length > 0 && (
              <SearchResultGroup
                module="clients"
                results={search.clientResults}
                onSelectResult={onSelectResult}
              />
            )}
            {search.proposalResults.length > 0 && (
              <SearchResultGroup
                module="proposals"
                results={search.proposalResults}
                onSelectResult={onSelectResult}
              />
            )}
            {search.taskResults.length > 0 && <SearchResultGroup module="tasks" results={search.taskResults} onSelectResult={onSelectResult} />}
            {search.researchResults.length > 0 && <SearchResultGroup module="research" results={search.researchResults} onSelectResult={onSelectResult} />}
            {search.assistantResults.length > 0 && <SearchResultGroup module="assistant" results={search.assistantResults} onSelectResult={onSelectResult} />}
          </div>
        )}
      </div>
    </section>
  )
}

function SearchResultGroup({
  module,
  results,
  onSelectResult,
}: {
  module: GlobalSearchResult['module']
  results: GlobalSearchResult[]
  onSelectResult: (result: GlobalSearchResult) => void
}) {
  return (
    <section className="global-search-group" aria-label={`${globalSearchModuleLabels[module]} results`}>
      <div className="global-search-group-heading">
        <h4>{globalSearchModuleLabels[module]}</h4>
        <span>{results.length}</span>
      </div>
      <div className="global-search-result-list">
        {results.map((result) => (
          <button
            className="global-search-result"
            key={result.id}
            type="button"
            onClick={() => onSelectResult(result)}
          >
            <span>{globalSearchResultTypeLabels[result.resultType]}</span>
            <strong>{result.title}</strong>
            <p>{result.context}</p>
          </button>
        ))}
      </div>
    </section>
  )
}
