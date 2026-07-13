import {
  leadStageLabels,
  leadStages,
  leadStatusLabels,
  leadStatuses,
  type LeadStage,
  type LeadStatus,
} from '../lead.types'

type LeadFiltersProps = {
  query: string
  stageFilter: LeadStage | 'all'
  statusFilter: LeadStatus | 'all'
  resultCount: number
  onQueryChange: (query: string) => void
  onStageChange: (stage: LeadStage | 'all') => void
  onStatusChange: (status: LeadStatus | 'all') => void
}

export function LeadFilters({
  query,
  stageFilter,
  statusFilter,
  resultCount,
  onQueryChange,
  onStageChange,
  onStatusChange,
}: LeadFiltersProps) {
  return (
    <div className="lead-filters">
      <label className="field search-field">
        <span>Search leads</span>
        <input
          type="search"
          value={query}
          placeholder="Search business, contact, location, industry, or notes"
          onChange={(event) => onQueryChange(event.target.value)}
        />
      </label>

      <label className="field">
        <span>Stage</span>
        <select
          value={stageFilter}
          onChange={(event) =>
            onStageChange(event.target.value as LeadStage | 'all')
          }
        >
          <option value="all">All stages</option>
          {leadStages.map((stage) => (
            <option key={stage} value={stage}>
              {leadStageLabels[stage]}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Status</span>
        <select
          value={statusFilter}
          onChange={(event) =>
            onStatusChange(event.target.value as LeadStatus | 'all')
          }
        >
          <option value="all">All statuses</option>
          {leadStatuses.map((status) => (
            <option key={status} value={status}>
              {leadStatusLabels[status]}
            </option>
          ))}
        </select>
      </label>

      <p className="filter-count" aria-live="polite">
        {resultCount} {resultCount === 1 ? 'lead' : 'leads'}
      </p>
    </div>
  )
}
