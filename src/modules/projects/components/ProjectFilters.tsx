import {
  projectStatuses,
  projectStatusLabels,
  projectTypeLabels,
  projectTypes,
  type ProjectStatus,
  type ProjectType,
} from '../project.types'

type ProjectFiltersProps = {
  query: string
  statusFilter: ProjectStatus | 'all'
  typeFilter: ProjectType | 'all'
  resultCount: number
  onQueryChange: (query: string) => void
  onStatusChange: (status: ProjectStatus | 'all') => void
  onTypeChange: (type: ProjectType | 'all') => void
}

export function ProjectFilters({
  query,
  statusFilter,
  typeFilter,
  resultCount,
  onQueryChange,
  onStatusChange,
  onTypeChange,
}: ProjectFiltersProps) {
  return (
    <div className="project-filters">
      <label className="field search-field">
        <span>Search projects</span>
        <input
          type="search"
          value={query}
          placeholder="Search projects, owners, organizations, notes, or tags"
          onChange={(event) => onQueryChange(event.target.value)}
        />
      </label>

      <label className="field">
        <span>Status</span>
        <select
          value={statusFilter}
          onChange={(event) =>
            onStatusChange(event.target.value as ProjectStatus | 'all')
          }
        >
          <option value="all">All statuses</option>
          {projectStatuses.map((status) => (
            <option key={status} value={status}>
              {projectStatusLabels[status]}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Type</span>
        <select
          value={typeFilter}
          onChange={(event) =>
            onTypeChange(event.target.value as ProjectType | 'all')
          }
        >
          <option value="all">All types</option>
          {projectTypes.map((type) => (
            <option key={type} value={type}>
              {projectTypeLabels[type]}
            </option>
          ))}
        </select>
      </label>

      <p className="filter-count" aria-live="polite">
        {resultCount} {resultCount === 1 ? 'project' : 'projects'}
      </p>
    </div>
  )
}
