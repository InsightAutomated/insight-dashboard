import { useEffect, useRef } from 'react'
import {
  projectPriorityLabels,
  projectStatusLabels,
  projectTypeLabels,
  type Project,
} from '../project.types'

const localDateFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

function formatProjectDate(date: string) {
  return localDateFormatter.format(new Date(`${date}T00:00:00`))
}

export function ProjectCard({
  project,
  isSelected = false,
  onEdit, onDelete, onStartProposal, onCreateTask,
}: {
  project: Project
  isSelected?: boolean
  onEdit?: () => void
  onDelete?: () => void
  onStartProposal?: () => void
  onCreateTask?: () => void
}) {
  const cardRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!isSelected || !cardRef.current) {
      return
    }

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    cardRef.current.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'center',
    })
    cardRef.current.focus({ preventScroll: true })
  }, [isSelected])

  return (
    <article
      ref={cardRef}
      className={`project-card ${isSelected ? 'search-target' : ''}`}
      tabIndex={-1}
    >
      <div className="project-card-header">
        <div>
          <div className="project-badges">
            <span className={`project-badge status-${project.status}`}>
              {projectStatusLabels[project.status]}
            </span>
            <span className="project-badge">
              {projectTypeLabels[project.type]}
            </span>
            <span className={`project-badge priority-${project.priority}`}>
              {projectPriorityLabels[project.priority]}
            </span>
            {project.recordOrigin === 'seed' && (
              <span className="project-badge seed-badge">
                Starter example
              </span>
            )}
          </div>
          <h3>{project.name}</h3>
        </div>
        <time dateTime={project.updatedAt}>
          Updated{' '}
          {new Intl.DateTimeFormat(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }).format(new Date(project.updatedAt))}
        </time>
      </div>

      <p className="project-description">{project.description}</p>

      <div className="project-card-details">
        <p>
          <span>Owner</span>
          {project.owner}
        </p>
        {project.clientOrOrganization && (
          <p>
            <span>Client or organization</span>
            {project.clientOrOrganization}
          </p>
        )}
        <p>
          <span>Start date</span>
          {formatProjectDate(project.schedule.startDate)}
        </p>
        {project.schedule.targetDate && (
          <p>
            <span>Target date</span>
            {formatProjectDate(project.schedule.targetDate)}
          </p>
        )}
      </div>

      {project.notes && <p className="project-notes">{project.notes}</p>}

      {project.tags.length > 0 && (
        <ul className="tag-list" aria-label="Project tags">
          {project.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      )}
      <div className="record-metrics">
        <span><small>Value</small><strong>{new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format((project.valueCents ?? 0) / 100)}</strong></span>
        <span><small>Next step</small><strong>{project.nextStep || 'Not set'}</strong></span>
      </div>
      <div className="record-actions">
        <button type="button" className="secondary-button" onClick={onEdit}>Edit</button>
        <button type="button" className="secondary-button" onClick={onStartProposal}>Start proposal</button>
        <button type="button" className="secondary-button" onClick={onCreateTask}>Add task</button>
        <button type="button" className="danger-button" onClick={onDelete}>Delete</button>
      </div>
    </article>
  )
}
