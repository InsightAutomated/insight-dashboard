import {
  proposalRelatedRecordTypeLabels,
  proposalRelatedRecordTypes,
  proposalStatusLabels,
  proposalStatuses,
  type ProposalRelatedRecordType,
  type ProposalStatus,
} from '../proposal.types'

export function ProposalFilters({
  query,
  statusFilter,
  sourceFilter,
  resultCount,
  onQueryChange,
  onStatusChange,
  onSourceChange,
}: {
  query: string
  statusFilter: ProposalStatus | 'all'
  sourceFilter: ProposalRelatedRecordType | 'all'
  resultCount: number
  onQueryChange: (query: string) => void
  onStatusChange: (status: ProposalStatus | 'all') => void
  onSourceChange: (source: ProposalRelatedRecordType | 'all') => void
}) {
  return (
    <div className="proposal-filters">
      <label className="field search-field">
        <span>Search proposals</span>
        <input type="search" value={query} placeholder="Search titles, numbers, clients, scope, pricing, or notes" onChange={(event) => onQueryChange(event.target.value)} />
      </label>
      <label className="field">
        <span>Status</span>
        <select value={statusFilter} onChange={(event) => onStatusChange(event.target.value as ProposalStatus | 'all')}>
          <option value="all">All statuses</option>
          {proposalStatuses.map((status) => <option key={status} value={status}>{proposalStatusLabels[status]}</option>)}
        </select>
      </label>
      <label className="field">
        <span>Source</span>
        <select value={sourceFilter} onChange={(event) => onSourceChange(event.target.value as ProposalRelatedRecordType | 'all')}>
          <option value="all">All sources</option>
          {proposalRelatedRecordTypes.map((source) => <option key={source} value={source}>{proposalRelatedRecordTypeLabels[source]}</option>)}
        </select>
      </label>
      <p className="filter-count" aria-live="polite">{resultCount} {resultCount === 1 ? 'proposal' : 'proposals'}</p>
    </div>
  )
}
