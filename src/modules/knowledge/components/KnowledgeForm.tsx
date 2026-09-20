import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  knowledgeSourceKinds,
  processingStatuses,
  processingStatusLabels,
  sourceKindLabels,
  type KnowledgeEntryDraft,
  type KnowledgeSourceKind,
  type ProcessingStatus,
} from '../knowledge.types'

type KnowledgeFormProps = {
  onSubmit: (draft: KnowledgeEntryDraft) => Promise<boolean>
  shouldFocusTitle?: boolean
  onFocusHandled?: () => void
}

type FormErrors = Partial<
  Record<'title' | 'summary' | 'sourceUrl', string>
>

export function KnowledgeForm({
  onSubmit,
  shouldFocusTitle = false,
  onFocusHandled,
}: KnowledgeFormProps) {
  const titleInputRef = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [tags, setTags] = useState('')
  const [sourceKind, setSourceKind] =
    useState<KnowledgeSourceKind>('manual')
  const [sourceLabel, setSourceLabel] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [status, setStatus] = useState<ProcessingStatus>('draft')
  const [errors, setErrors] = useState<FormErrors>({})

  useEffect(() => {
    if (!shouldFocusTitle) {
      return
    }

    titleInputRef.current?.focus()
    onFocusHandled?.()
  }, [onFocusHandled, shouldFocusTitle])

  function validate() {
    const nextErrors: FormErrors = {}

    if (title.trim().length < 3) {
      nextErrors.title = 'Enter a title with at least 3 characters.'
    }

    if (summary.trim().length < 10) {
      nextErrors.summary = 'Enter a summary with at least 10 characters.'
    }

    if (sourceUrl.trim()) {
      try {
        const url = new URL(sourceUrl.trim())
        if (!['http:', 'https:'].includes(url.protocol)) {
          nextErrors.sourceUrl = 'Use an http or https source link.'
        }
      } catch {
        nextErrors.sourceUrl = 'Enter a complete, valid source link.'
      }
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!validate()) {
      return
    }

    const uniqueTags = Array.from(
      new Set(
        tags
          .split(',')
          .map((tag) => tag.trim().toLowerCase())
          .filter(Boolean),
      ),
    )

    const wasSaved = await onSubmit({
      content: {
        title: title.trim(),
        summary: summary.trim(),
        tags: uniqueTags,
      },
      provenance: {
        kind: sourceKind,
        sourceLabel: sourceLabel.trim() || undefined,
        sourceUrl: sourceUrl.trim() || undefined,
      },
      processingStatus: status,
    })

    if (wasSaved) {
      setTitle('')
      setSummary('')
      setTags('')
      setSourceKind('manual')
      setSourceLabel('')
      setSourceUrl('')
      setStatus('draft')
      setErrors({})
    }
  }

  return (
    <form className="knowledge-form" onSubmit={handleSubmit} noValidate>
      <div className="panel-heading">
        <p className="eyebrow">CAPTURE</p>
        <h3>Add knowledge</h3>
      </div>

      <label className="field">
        <span>Title *</span>
        <input
          ref={titleInputRef}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? 'title-error' : undefined}
        />
        {errors.title && (
          <small id="title-error" className="field-error">
            {errors.title}
          </small>
        )}
      </label>

      <label className="field">
        <span>Summary *</span>
        <textarea
          rows={5}
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
          aria-invalid={Boolean(errors.summary)}
          aria-describedby={errors.summary ? 'summary-error' : undefined}
        />
        {errors.summary && (
          <small id="summary-error" className="field-error">
            {errors.summary}
          </small>
        )}
      </label>

      <label className="field">
        <span>Tags</span>
        <input
          value={tags}
          placeholder="strategy, operations, client"
          onChange={(event) => setTags(event.target.value)}
        />
        <small>Separate tags with commas.</small>
      </label>

      <div className="form-grid">
        <label className="field">
          <span>Source kind</span>
          <select
            value={sourceKind}
            onChange={(event) =>
              setSourceKind(event.target.value as KnowledgeSourceKind)
            }
          >
            {knowledgeSourceKinds.map((kind) => (
              <option key={kind} value={kind}>
                {sourceKindLabels[kind]}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Status</span>
          <select
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as ProcessingStatus)
            }
          >
            {processingStatuses.map((processingStatus) => (
              <option key={processingStatus} value={processingStatus}>
                {processingStatusLabels[processingStatus]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="field">
        <span>Source label</span>
        <input
          value={sourceLabel}
          placeholder="Conversation, document, channel, or site name"
          onChange={(event) => setSourceLabel(event.target.value)}
        />
      </label>

      <label className="field">
        <span>Source link</span>
        <input
          type="url"
          value={sourceUrl}
          placeholder="https://"
          onChange={(event) => setSourceUrl(event.target.value)}
          aria-invalid={Boolean(errors.sourceUrl)}
          aria-describedby={errors.sourceUrl ? 'source-url-error' : undefined}
        />
        {errors.sourceUrl && (
          <small id="source-url-error" className="field-error">
            {errors.sourceUrl}
          </small>
        )}
      </label>

      <button className="primary-button" type="submit">
        Save entry
      </button>
    </form>
  )
}
