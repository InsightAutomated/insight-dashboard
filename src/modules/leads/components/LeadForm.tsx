import { useState, type FormEvent } from 'react'
import {
  leadSourceKindLabels,
  leadSourceKinds,
  leadStageLabels,
  leadStages,
  leadStatusLabels,
  leadStatuses,
  type LeadDraft,
  type LeadSourceKind,
  type LeadStage,
  type LeadStatus,
} from '../lead.types'

type LeadFormProps = {
  onSubmit: (draft: LeadDraft) => boolean
}

type FormErrors = Partial<
  Record<'businessName' | 'email' | 'phone' | 'website', string>
>

export function LeadForm({ onSubmit }: LeadFormProps) {
  const [businessName, setBusinessName] = useState('')
  const [contactName, setContactName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [website, setWebsite] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [industry, setIndustry] = useState('')
  const [notes, setNotes] = useState('')
  const [stage, setStage] = useState<LeadStage>('new')
  const [status, setStatus] = useState<LeadStatus>('active')
  const [sourceKind, setSourceKind] = useState<LeadSourceKind>('manual')
  const [errors, setErrors] = useState<FormErrors>({})

  function validate() {
    const nextErrors: FormErrors = {}

    if (businessName.trim().length < 2) {
      nextErrors.businessName =
        'Enter a business name with at least 2 characters.'
    }

    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.'
    }

    if (phone.trim() && phone.replace(/\D/g, '').length < 7) {
      nextErrors.phone = 'Enter a phone number with at least 7 digits.'
    }

    if (website.trim()) {
      try {
        const url = new URL(website.trim())
        if (!['http:', 'https:'].includes(url.protocol)) {
          nextErrors.website = 'Use an http or https website address.'
        }
      } catch {
        nextErrors.website = 'Enter a complete, valid website address.'
      }
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!validate()) {
      return
    }

    const wasSaved = onSubmit({
      business: {
        name: businessName.trim(),
        website: website.trim() || undefined,
        city: city.trim() || undefined,
        state: state.trim() || undefined,
        industry: industry.trim() || undefined,
        notes: notes.trim() || undefined,
      },
      primaryContact: {
        name: contactName.trim() || undefined,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
      },
      pipeline: { stage, status },
      provenance: { kind: sourceKind },
    })

    if (wasSaved) {
      setBusinessName('')
      setContactName('')
      setEmail('')
      setPhone('')
      setWebsite('')
      setCity('')
      setState('')
      setIndustry('')
      setNotes('')
      setStage('new')
      setStatus('active')
      setSourceKind('manual')
      setErrors({})
    }
  }

  return (
    <form className="lead-form" onSubmit={handleSubmit} noValidate>
      <div className="panel-heading">
        <p className="eyebrow">CAPTURE</p>
        <h3>Add lead</h3>
      </div>

      <label className="field">
        <span>Business name *</span>
        <input
          value={businessName}
          onChange={(event) => setBusinessName(event.target.value)}
          aria-invalid={Boolean(errors.businessName)}
          aria-describedby={
            errors.businessName ? 'lead-business-name-error' : undefined
          }
        />
        {errors.businessName && (
          <small id="lead-business-name-error" className="field-error">
            {errors.businessName}
          </small>
        )}
      </label>

      <label className="field">
        <span>Contact name</span>
        <input
          value={contactName}
          onChange={(event) => setContactName(event.target.value)}
        />
      </label>

      <div className="form-grid">
        <label className="field">
          <span>Email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'lead-email-error' : undefined}
          />
          {errors.email && (
            <small id="lead-email-error" className="field-error">
              {errors.email}
            </small>
          )}
        </label>

        <label className="field">
          <span>Phone</span>
          <input
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? 'lead-phone-error' : undefined}
          />
          {errors.phone && (
            <small id="lead-phone-error" className="field-error">
              {errors.phone}
            </small>
          )}
        </label>
      </div>

      <label className="field">
        <span>Website</span>
        <input
          type="url"
          value={website}
          placeholder="https://"
          onChange={(event) => setWebsite(event.target.value)}
          aria-invalid={Boolean(errors.website)}
          aria-describedby={errors.website ? 'lead-website-error' : undefined}
        />
        {errors.website && (
          <small id="lead-website-error" className="field-error">
            {errors.website}
          </small>
        )}
      </label>

      <div className="form-grid lead-location-grid">
        <label className="field">
          <span>City</span>
          <input
            value={city}
            onChange={(event) => setCity(event.target.value)}
          />
        </label>

        <label className="field">
          <span>State</span>
          <input
            value={state}
            onChange={(event) => setState(event.target.value)}
          />
        </label>

        <label className="field">
          <span>Industry</span>
          <input
            value={industry}
            onChange={(event) => setIndustry(event.target.value)}
          />
        </label>
      </div>

      <label className="field">
        <span>Notes</span>
        <textarea
          rows={4}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </label>

      <div className="form-grid">
        <label className="field">
          <span>Pipeline stage</span>
          <select
            value={stage}
            onChange={(event) => setStage(event.target.value as LeadStage)}
          >
            {leadStages.map((leadStage) => (
              <option key={leadStage} value={leadStage}>
                {leadStageLabels[leadStage]}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Status</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as LeadStatus)}
          >
            {leadStatuses.map((leadStatus) => (
              <option key={leadStatus} value={leadStatus}>
                {leadStatusLabels[leadStatus]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="field">
        <span>Source</span>
        <select
          value={sourceKind}
          onChange={(event) =>
            setSourceKind(event.target.value as LeadSourceKind)
          }
        >
          {leadSourceKinds.map((kind) => (
            <option key={kind} value={kind}>
              {leadSourceKindLabels[kind]}
            </option>
          ))}
        </select>
      </label>

      <button className="primary-button" type="submit">
        Save lead
      </button>
    </form>
  )
}
