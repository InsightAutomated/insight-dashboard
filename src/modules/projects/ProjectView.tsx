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
  projectPrefill,
  onStartProposal,
  onCreateTask,
}: {
  selectedProjectId?: string
  onSelectionClear?: () => void
  projectPrefill?: Partial<import('./project.types').ProjectDraft> | null
  onStartProposal?: (project: import('./project.types').Project) => void
  onCreateTask?: (project: import('./project.types').Project) => void
}) {
  const portfolio = useProjectPortfolio()
  const [editingProject, setEditingProject] = useState<import('./project.types').Project | null>(null)
  const [sort, setSort] = useState<'updated' | 'target' | 'value' | 'name'>('updated')
  const sortedProjects = [...portfolio.filteredProjects].sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'value' ? (b.valueCents ?? 0) - (a.valueCents ?? 0) : sort === 'target' ? (a.schedule.targetDate ?? '9999').localeCompare(b.schedule.targetDate ?? '9999') : b.updatedAt.localeCompare(a.updatedAt))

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
          <ProjectForm key={editingProject?.id ?? JSON.stringify(projectPrefill) ?? 'new'} initialProject={editingProject} prefill={projectPrefill} onCancel={() => setEditingProject(null)} onSubmit={(draft) => editingProject ? portfolio.updateProject(editingProject.id, draft) : portfolio.addProject(draft)} />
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
          <div className="toolbar-row"><label className="field inline-field"><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="updated">Recently updated</option><option value="target">Target date</option><option value="value">Project value</option><option value="name">Project name</option></select></label></div>

          {portfolio.isLoading ? (
            <div className="panel compact-empty-state">Loading projects…</div>
          ) : sortedProjects.length > 0 ? (
            <div className="project-list">
              {sortedProjects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  isSelected={project.id === selectedProjectId}
                  onEdit={() => setEditingProject(project)}
                  onDelete={() => { if (window.confirm(`Delete ${project.name}? This cannot be undone.`)) portfolio.deleteProject(project.id) }}
                  onStartProposal={() => onStartProposal?.(project)}
                  onCreateTask={() => onCreateTask?.(project)}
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
import { useState } from 'react'
