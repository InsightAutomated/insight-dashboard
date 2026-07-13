import {
  clientStatuses,
  clientStatusLabels,
  type ClientStatus,
} from '../client.types'

type ClientFiltersProps = {
  query: string
  statusFilter: ClientStatus | 'all'
  industryFilter: string
  industries: string[]
  resultCount: number
  onQueryChange: (query: string) => void
  onStatusChange: (status: ClientStatus | 'all') => void
  onIndustryChange: (industry: string) => void
}

export function ClientFilters({
  query,
  statusFilter,
  industryFilter,
  industries,
  resultCount,
  onQueryChange,
  onStatusChange,
  onIndustryChange,
}: ClientFiltersProps) {
  return (
    <div className="client-filters">
      <label className="field search-field">
        <span>Search clients</span>
        <input
          type="search"
          value={query}
          placeholder="Search companies, people, relationship details, or goals"
          onChange={(event) => onQueryChange(event.target.value)}
        />
      </label>

      <label className="field">
        <span>Status</span>
        <select
          value={statusFilter}
          onChange={(event) =>
            onStatusChange(event.target.value as ClientStatus | 'all')
          }
        >
          <option value="all">All statuses</option>
          {clientStatuses.map((status) => (
            <option key={status} value={status}>
              {clientStatusLabels[status]}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Industry</span>
        <select
          value={industryFilter}
          onChange={(event) => onIndustryChange(event.target.value)}
        >
          <option value="all">All industries</option>
          {industries.map((industry) => (
            <option key={industry} value={industry}>
              {industry}
            </option>
          ))}
        </select>
      </label>

      <p className="filter-count" aria-live="polite">
        {resultCount} {resultCount === 1 ? 'client' : 'clients'}
      </p>
    </div>
  )
}
