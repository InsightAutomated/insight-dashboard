import { useState, type FormEvent } from 'react'
import {
  projectPriorities,
  projectPriorityLabels,
  projectStatuses,
  projectStatusLabels,
  projectTypeLabels,
  projectTypes,
  type ProjectDraft,
  type ProjectPriority,
  type ProjectStatus,
  type ProjectType,
} from '../project.types'

type ProjectFormProps = {
  onSubmit: (draft: ProjectDraft) => boolean
}

type FormErrors = Partial<
  Record<'name' | 'description' | 'owner' | 'startDate' | 'targetDate', string>
>

function validateProjectDates(
  startDate: string,
  targetDate: string,
) {
  const dateErrors: Pick<FormErrors, 'startDate' | 'targetDate'> = {}

  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    dateErrors.startDate = 'Choose a valid start date.'
  }

  if (targetDate && targetDate < startDate) {
    dateErrors.targetDate = 'Target date cannot be before the start date.'
  }

  return dateErrors
}

export function ProjectForm({ onSubmit }: ProjectFormProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState<ProjectType>('internal')
  const [status, setStatus] = useState<ProjectStatus>('planned')
  const [priority, setPriority] = useState<ProjectPriority>('medium')
  const [owner, setOwner] = useState('')
  const [clientOrOrganization, setClientOrOrganization] = useState('')
  const [startDate, setStartDate] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const [notes, setNotes] = useState('')
  const [tags, setTags] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})

  function validate() {
    const nextErrors: FormErrors = validateProjectDates(
      startDate,
      targetDate,
    )

    if (name.trim().length < 2) {
      nextErrors.name = 'Enter a project name with at least 2 characters.'
    }

    if (description.trim().length < 10) {
      nextErrors.description =
        'Enter a description with at least 10 characters.'
    }

    if (owner.trim().length < 2) {
      nextErrors.owner = 'Enter an owner with at least 2 characters.'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!validate()) {
      return
    }

    const normalizedTags = Array.from(
      new Set(
        tags
          .split(',')
          .map((tag) => tag.trim().toLowerCase())
          .filter(Boolean),
      ),
    )

    const wasSaved = onSubmit({
      name: name.trim(),
      description: description.trim(),
      type,
      status,
      priority,
      owner: owner.trim(),
      clientOrOrganization: clientOrOrganization.trim() || undefined,
      schedule: {
        startDate,
        targetDate: targetDate || undefined,
      },
      notes: notes.trim() || undefined,
      tags: normalizedTags,
    })

    if (wasSaved) {
      setName('')
      setDescription('')
      setType('internal')
      setStatus('planned')
      setPriority('medium')
      setOwner('')
      setClientOrOrganization('')
      setStartDate('')
      setTargetDate('')
      setNotes('')
      setTags('')
      setErrors({})
    }
  }

  return (
    <form className="project-form" onSubmit={handleSubmit} noValidate>
      <div className="panel-heading">
        <p className="eyebrow">CAPTURE</p>
        <h3>Add project</h3>
      </div>

      <label className="field">
        <span>Project name *</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? 'project-name-error' : undefined}
        />
        {errors.name && (
          <small id="project-name-error" className="field-error">
            {errors.name}
          </small>
        )}
      </label>

      <label className="field">
        <span>Description *</span>
        <textarea
          rows={4}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={
            errors.description ? 'project-description-error' : undefined
          }
        />
        {errors.description && (
          <small id="project-description-error" className="field-error">
            {errors.description}
          </small>
        )}
      </label>

      <div className="form-grid project-classification-grid">
        <label className="field">
          <span>Project type</span>
          <select
            value={type}
            onChange={(event) => setType(event.target.value as ProjectType)}
          >
            {projectTypes.map((projectType) => (
              <option key={projectType} value={projectType}>
                {projectTypeLabels[projectType]}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Status</span>
          <select
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as ProjectStatus)
            }
          >
            {projectStatuses.map((projectStatus) => (
              <option key={projectStatus} value={projectStatus}>
                {projectStatusLabels[projectStatus]}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Priority</span>
          <select
            value={priority}
            onChange={(event) =>
              setPriority(event.target.value as ProjectPriority)
            }
          >
            {projectPriorities.map((projectPriority) => (
              <option key={projectPriority} value={projectPriority}>
                {projectPriorityLabels[projectPriority]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="form-grid">
        <label className="field">
          <span>Owner *</span>
          <input
            value={owner}
            onChange={(event) => setOwner(event.target.value)}
            aria-invalid={Boolean(errors.owner)}
            aria-describedby={errors.owner ? 'project-owner-error' : undefined}
          />
          {errors.owner && (
            <small id="project-owner-error" className="field-error">
              {errors.owner}
            </small>
          )}
        </label>

        <label className="field">
          <span>Client or organization</span>
          <input
            value={clientOrOrganization}
            onChange={(event) => setClientOrOrganization(event.target.value)}
          />
        </label>
      </div>

      <div className="form-grid">
        <label className="field">
          <span>Start date *</span>
          <input
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            aria-invalid={Boolean(errors.startDate)}
            aria-describedby={
              errors.startDate ? 'project-start-date-error' : undefined
            }
          />
          {errors.startDate && (
            <small id="project-start-date-error" className="field-error">
              {errors.startDate}
            </small>
          )}
        </label>

        <label className="field">
          <span>Target date</span>
          <input
            type="date"
            value={targetDate}
            onChange={(event) => setTargetDate(event.target.value)}
            aria-invalid={Boolean(errors.targetDate)}
            aria-describedby={
              errors.targetDate ? 'project-target-date-error' : undefined
            }
          />
          {errors.targetDate && (
            <small id="project-target-date-error" className="field-error">
              {errors.targetDate}
            </small>
          )}
        </label>
      </div>

      <label className="field">
        <span>Notes</span>
        <textarea
          rows={3}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </label>

      <label className="field">
        <span>Tags</span>
        <input
          value={tags}
          placeholder="website, training, launch"
          onChange={(event) => setTags(event.target.value)}
        />
        <small>Separate tags with commas.</small>
      </label>

      <button className="primary-button" type="submit">
        Save project
      </button>
    </form>
  )
}
