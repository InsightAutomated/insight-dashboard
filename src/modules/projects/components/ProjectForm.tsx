import { useState, type FormEvent } from 'react'
import {
  projectPriorities,
  projectPriorityLabels,
  projectStatuses,
  projectStatusLabels,
  projectTypeLabels,
  projectTypes,
  type ProjectDraft,
  type Project,
  type ProjectPriority,
  type ProjectStatus,
  type ProjectType,
} from '../project.types'

type ProjectFormProps = {
  onSubmit: (draft: ProjectDraft) => Promise<boolean>
  initialProject?: Project | null
  prefill?: Partial<ProjectDraft> | null
  onCancel?: () => void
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

export function ProjectForm({ onSubmit, initialProject, prefill, onCancel }: ProjectFormProps) {
  const source = initialProject ?? prefill
  const [name, setName] = useState(source?.name ?? '')
  const [description, setDescription] = useState(source?.description ?? '')
  const [type, setType] = useState<ProjectType>(source?.type ?? 'internal')
  const [status, setStatus] = useState<ProjectStatus>(source?.status ?? 'planned')
  const [priority, setPriority] = useState<ProjectPriority>(source?.priority ?? 'medium')
  const [owner, setOwner] = useState(source?.owner ?? 'Steve')
  const [clientOrOrganization, setClientOrOrganization] = useState(source?.clientOrOrganization ?? '')
  const [startDate, setStartDate] = useState(source?.schedule?.startDate ?? new Date().toISOString().slice(0, 10))
  const [targetDate, setTargetDate] = useState(source?.schedule?.targetDate ?? '')
  const [notes, setNotes] = useState(source?.notes ?? '')
  const [tags, setTags] = useState(source?.tags?.join(', ') ?? '')
  const [value, setValue] = useState(source?.valueCents ? String(source.valueCents / 100) : '')
  const [nextStep, setNextStep] = useState(source?.nextStep ?? '')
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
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

    const wasSaved = await onSubmit({
      name: name.trim(),
      description: description.trim(),
      type,
      status,
      priority,
      owner: owner.trim(),
      clientOrOrganization: clientOrOrganization.trim() || undefined,
      clientId: source?.clientId,
      leadId: source?.leadId,
      valueCents: value ? Math.round(Number(value) * 100) : undefined,
      nextStep: nextStep.trim() || undefined,
      schedule: {
        startDate,
        targetDate: targetDate || undefined,
      },
      notes: notes.trim() || undefined,
      tags: normalizedTags,
    })

    if (wasSaved && !initialProject) {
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
    if (wasSaved && initialProject) onCancel?.()
  }

  return (
    <form className="project-form" onSubmit={handleSubmit} noValidate>
      <div className="panel-heading">
        <p className="eyebrow">CAPTURE</p>
        <h3>{initialProject ? 'Edit project' : 'Add project'}</h3>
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

      <div className="form-grid">
        <label className="field"><span>Project value ($)</span><input type="number" min="0" step="0.01" value={value} onChange={(event) => setValue(event.target.value)} /></label>
        <label className="field"><span>Next step</span><input value={nextStep} onChange={(event) => setNextStep(event.target.value)} /></label>
      </div>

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
        {initialProject ? 'Update project' : 'Save project'}
      </button>
      {initialProject && <button type="button" className="secondary-button" onClick={onCancel}>Cancel</button>}
    </form>
  )
}
