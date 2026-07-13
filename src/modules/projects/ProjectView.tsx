import { ViewHeading } from '../../shared/components/ViewHeading'
import { ProjectCard } from './components/ProjectCard'
import { ProjectFilters } from './components/ProjectFilters'
import { ProjectForm } from './components/ProjectForm'
import {
  projectStatuses,
  projectStatusLabels,
  type ProjectStatus,
} from './project.types'
import { useProjectPortfolio } from './useProjectPortfolio'

export function ProjectView({
  selectedProjectId,
  onSelectionClear,
}: {
  selectedProjectId?: string
  onSelectionClear?: () => void
}) {
  const portfolio = useProjectPortfolio()

  return (
    <>
      <ViewHeading
        eyebrow="PROJECTS"
        title="Project Portfolio"
        description="Manage client work, internal builds, training initiatives, products, and personal projects."
      />

      {portfolio.storageError && (
        <div className="error-banner" role="alert">
          <strong>Storage problem</strong>
          <span>{portfolio.storageError}</span>
        </div>
      )}

      <div className="project-layout">
        <section className="panel project-form-panel">
          <ProjectForm onSubmit={portfolio.addProject} />
        </section>

        <section className="project-portfolio" aria-label="Project portfolio">
          <ProjectFilters
            query={portfolio.query}
            statusFilter={portfolio.statusFilter}
            typeFilter={portfolio.typeFilter}
            resultCount={portfolio.filteredProjects.length}
            onQueryChange={(query) => {
              onSelectionClear?.()
              portfolio.setQuery(query)
            }}
            onStatusChange={(status) => {
              onSelectionClear?.()
              portfolio.setStatusFilter(status)
            }}
            onTypeChange={(type) => {
              onSelectionClear?.()
              portfolio.setTypeFilter(type)
            }}
          />

          {portfolio.isLoading ? (
            <div className="panel compact-empty-state">Loading projects…</div>
          ) : portfolio.filteredProjects.length > 0 ? (
            <div className="project-list">
              {portfolio.filteredProjects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  isSelected={project.id === selectedProjectId}
                />
              ))}
            </div>
          ) : (
            <div className="panel compact-empty-state">
              <h3>No matching projects</h3>
              <p>
                Adjust your search or filters, or add a project using the form.
              </p>
            </div>
          )}
        </section>
      </div>
    </>
  )
}

export function ProjectSummaryCard({
  totalProjects,
  isLoading,
  hasStorageError,
}: {
  totalProjects: number
  isLoading: boolean
  hasStorageError: boolean
}) {
  return (
    <article className="summary-card">
      <span>Total Projects</span>
      <strong>{isLoading || hasStorageError ? '—' : totalProjects}</strong>
    </article>
  )
}

export function ProjectPortfolioSummary({
  statusTotals,
  isLoading,
  hasStorageError,
}: {
  statusTotals: Record<ProjectStatus, number>
  isLoading: boolean
  hasStorageError: boolean
}) {
  return (
    <section className="panel project-summary-panel">
      <div className="panel-heading">
        <p className="eyebrow">PROJECT PORTFOLIO</p>
        <h3>Projects by Status</h3>
      </div>
      <div className="project-status-summary">
        {projectStatuses.map((status) => (
          <div key={status}>
            <span>{projectStatusLabels[status]}</span>
            <strong>
              {isLoading || hasStorageError ? '—' : statusTotals[status]}
            </strong>
          </div>
        ))}
      </div>
    </section>
  )
}
