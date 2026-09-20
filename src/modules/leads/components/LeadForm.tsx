import { leadRepository } from '../lead.repository'
import { duplicateMatches } from '../lead.rules'
import { useState, type FormEvent } from 'react'
import {
  leadSourceKindLabels,
  leadSourceKinds,
  leadStageLabels,
  leadStages,
  leadStatusLabels,
  leadStatuses,
  type Lead,
  type LeadDraft,
  type LeadSourceKind,
  type LeadStage,
  type LeadStatus,
} from '../lead.types'

type LeadFormProps = {
  onSubmit: (draft: LeadDraft) => Promise<boolean>
  initialLead?: Lead | null
  onCancel?: () => void
}

type FormErrors = Partial<
  Record<'businessName' | 'email' | 'phone' | 'website', string>
>

export function LeadForm({ onSubmit, initialLead, onCancel }: LeadFormProps) {
  const [businessName, setBusinessName] = useState(initialLead?.business.name ?? '')
  const [contactName, setContactName] = useState(initialLead?.primaryContact.name ?? '')
  const [email, setEmail] = useState(initialLead?.primaryContact.email ?? '')
  const [phone, setPhone] = useState(initialLead?.primaryContact.phone ?? '')
  const [website, setWebsite] = useState(initialLead?.business.website ?? '')
  const [city, setCity] = useState(initialLead?.business.city ?? '')
  const [state, setState] = useState(initialLead?.business.state ?? '')
  const [industry, setIndustry] = useState(initialLead?.business.industry ?? '')
  const [notes, setNotes] = useState(initialLead?.business.notes ?? '')
  const [stage, setStage] = useState<LeadStage>(initialLead?.pipeline.stage ?? 'new')
  const [status, setStatus] = useState<LeadStatus>(initialLead?.pipeline.status ?? 'active')
  const [sourceKind, setSourceKind] = useState<LeadSourceKind>(initialLead?.provenance.kind ?? 'manual')
  const [estimatedValue, setEstimatedValue] = useState(initialLead?.pipeline.estimatedValueCents ? String(initialLead.pipeline.estimatedValueCents / 100) : '')
  const [lastContactDate, setLastContactDate] = useState(initialLead?.pipeline.lastContactDate ?? '')
  const [nextFollowUpDate, setNextFollowUpDate] = useState(initialLead?.pipeline.nextFollowUpDate ?? '')
  const [nextAction, setNextAction] = useState(initialLead?.pipeline.nextAction ?? '')
  const [owner, setOwner] = useState(initialLead?.pipeline.owner ?? 'Steve')
  const [errors, setErrors] = useState<FormErrors>({})

  const [reviewedDuplicates,setReviewedDuplicates] = useState<string[]>(initialLead?.revenue?.reviewedDuplicateIds ?? [])
  let matches: ReturnType<typeof duplicateMatches> = []
  try { matches = duplicateMatches({business:{name:businessName,website},primaryContact:{email,phone},pipeline:{stage,status},provenance:{kind:sourceKind}},leadRepository.list(),initialLead?.id) } catch { /* Main pipeline displays storage failure. */ }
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!validate()) {
      return
    }

    const wasSaved = await onSubmit({
      revenue: { ...initialLead?.revenue, reviewedDuplicateIds: reviewedDuplicates },
      business: {
        ...initialLead?.business,
        name: businessName.trim(),
        website: website.trim() || undefined,
        city: city.trim() || undefined,
        state: state.trim() || undefined,
        industry: industry.trim() || undefined,
        notes: notes.trim() || undefined,
      },
      primaryContact: {
        ...initialLead?.primaryContact,
        name: contactName.trim() || undefined,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
      },
      pipeline: {
        ...initialLead?.pipeline,
        stage, status,
        estimatedValueCents: estimatedValue ? Math.round(Number(estimatedValue) * 100) : undefined,
        lastContactDate: lastContactDate || undefined,
        nextFollowUpDate: nextFollowUpDate || undefined,
        nextAction: nextAction.trim() || undefined,
        owner: owner.trim() || undefined,
      },
      provenance: { ...initialLead?.provenance, kind: sourceKind, capturedAt: initialLead?.provenance.capturedAt },
    })

    if (wasSaved && !initialLead) {
      setReviewedDuplicates([])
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
      setEstimatedValue(''); setLastContactDate(''); setNextFollowUpDate(''); setNextAction(''); setOwner('Steve')
      setErrors({})
    }
    if (wasSaved && initialLead) onCancel?.()
  }

  return (
    <form className="lead-form" onSubmit={handleSubmit} noValidate>
      <div className="panel-heading">
        <p className="eyebrow">CAPTURE</p>
        <h3>{initialLead ? 'Edit lead' : 'Add lead'}</h3>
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
        <label className="field"><span>Opportunity value ($)</span><input type="number" min="0" step="0.01" value={estimatedValue} onChange={(event) => setEstimatedValue(event.target.value)} /></label>
        <label className="field"><span>Lead owner</span><input value={owner} onChange={(event) => setOwner(event.target.value)} /></label>
      </div>

      <div className="form-grid">
        <label className="field"><span>Last contact</span><input type="date" value={lastContactDate} onInput={(event) => setLastContactDate(event.currentTarget.value)} onChange={(event) => setLastContactDate(event.target.value)} /></label>
        <label className="field"><span>Next follow-up</span><input type="date" value={nextFollowUpDate} onInput={(event) => setNextFollowUpDate(event.currentTarget.value)} onChange={(event) => setNextFollowUpDate(event.target.value)} /></label>
      </div>

      <label className="field"><span>Next action</span><input value={nextAction} onChange={(event) => setNextAction(event.target.value)} placeholder="Call, email, prepare estimate…" /></label>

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

      {matches.length>0 && <fieldset><legend>Possible duplicates — review before saving</legend>{matches.map(m=><label className="field" key={m.lead.id}><a href={`/leads/${m.lead.id}`}>{m.lead.business.name}: {m.reasons.join(', ')}</a><span><input type="checkbox" checked={reviewedDuplicates.includes(m.lead.id)} onChange={e=>setReviewedDuplicates(e.target.checked?[...reviewedDuplicates,m.lead.id]:reviewedDuplicates.filter(id=>id!==m.lead.id))}/> I reviewed this match; these are separate businesses</span></label>)}</fieldset>}
      <button className="primary-button" type="submit">
        {initialLead ? 'Update lead' : 'Save lead'}
      </button>
      {initialLead && <button className="secondary-button" type="button" onClick={onCancel}>Cancel</button>}
    </form>
  )
}
