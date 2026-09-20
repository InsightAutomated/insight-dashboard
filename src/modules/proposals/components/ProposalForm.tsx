import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  parseMoneyToCents,
} from '../proposal.calculations'
import type {
  ProposalSourceCatalog,
  ProposalSourceOption,
} from '../proposal.prefill'
import { organizationsMatch } from '../proposal.prefill'
import { createProposalItemId } from '../proposal.repository'
import {
  proposalConfidenceLabels,
  proposalConfidenceOptions,
  proposalLossReasonLabels,
  proposalLossReasons,
  proposalStatusLabels,
  proposalStatuses,
  type Proposal,
  type ProposalConfidence,
  type ProposalDraft,
  type ProposalLossReason,
  type ProposalStatus,
} from '../proposal.types'
import { ProposalPricingEditor } from './ProposalPricingEditor'
import { ProposalScopeEditor } from './ProposalScopeEditor'

function localToday() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function emptyDraft(): ProposalDraft {
  return {
    identity: {
      title: '',
      proposalVersion: 'Version 1',
      relatedRecord: { type: 'none' },
      businessOrOrganization: '',
      primaryContactName: '',
      contactEmail: '',
      preparedBy: '',
      issueDate: localToday(),
      expirationDate: '',
    },
    narrative: {
      executiveSummary: '',
      clientSituation: '',
      desiredOutcome: '',
      recommendedApproach: '',
      howInsightWillServe: 'Insight Automated puts people first and technology second. We reduce repetitive administrative work so your team can focus on serving customers.',
      howThisHelpsTheClient: '',
    },
    scopeItems: [{ id: createProposalItemId('scope'), title: '', description: '' }],
    pricing: {
      items: [{ id: createProposalItemId('price'), name: 'Setup project', description: 'Initial discovery, configuration, and launch support', quantityMilliunits: 1000, unitPriceCents: 0 }],
      recurringMonthlyCents: 0,
    },
    terms: {
      paymentTerms: '',
      projectAssumptions: '',
      clientResponsibilities: '',
      exclusions: '',
      additionalTerms: '',
    },
    workflow: {
      status: 'draft',
      sentDate: '',
      decisionDate: '',
      followUpDate: '',
      internalNotes: '',
    },
    internal: {},
  }
}

function proposalToDraft(proposal: Proposal): ProposalDraft {
  return {
    identity: { ...proposal.identity, relatedRecord: { ...proposal.identity.relatedRecord } },
    narrative: { ...proposal.narrative },
    scopeItems: proposal.scopeItems.map((item) => ({ ...item })),
    pricing: {
      ...proposal.pricing,
      items: proposal.pricing.items.map((item) => ({ ...item })),
    },
    terms: { ...proposal.terms },
    workflow: { ...proposal.workflow },
    internal: { ...proposal.internal },
  }
}

export function ProposalForm({
  sourceCatalog,
  editingProposal,
  onCreate,
  onUpdate,
  onCancelEdit,
  initialSourceKey,
}: {
  sourceCatalog: ProposalSourceCatalog
  editingProposal: Proposal | null
  onCreate: (draft: ProposalDraft) => Promise<Proposal | null>
  onUpdate: (id: string, draft: ProposalDraft) => Promise<Proposal | null>
  onCancelEdit: () => void
  initialSourceKey?: string | null
}) {
  const [draft, setDraft] = useState<ProposalDraft>(emptyDraft)
  const [sourceKey, setSourceKey] = useState('none')
  const [relatedProjectId, setRelatedProjectId] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const appliedInitialSource = useRef<string | null>(null)

  useEffect(() => {
    setDraft(editingProposal ? proposalToDraft(editingProposal) : emptyDraft())
    setSourceKey(
      editingProposal?.identity.relatedRecord.id
        ? `${editingProposal.identity.relatedRecord.type}:${editingProposal.identity.relatedRecord.id}`
        : initialSourceKey ?? 'none',
    )
    setRelatedProjectId(
      editingProposal?.identity.relatedRecord.relatedProjectId ?? '',
    )
    if (editingProposal) {
      const heading = document.getElementById('proposal-form-title')
      heading?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      heading?.focus({ preventScroll: true })
    }
  }, [editingProposal, initialSourceKey])

  const selectedSource = useMemo(
    () =>
      sourceCatalog.primary.find(
        (option) => `${option.type}:${option.id}` === sourceKey,
      ),
    [sourceCatalog.primary, sourceKey],
  )
  const projectOptions = useMemo(() => {
    const organization =
      selectedSource?.organization ?? draft.identity.businessOrOrganization
    return [...sourceCatalog.projects].sort((first, second) => {
      const firstMatch = organizationsMatch(first.organization, organization)
      const secondMatch = organizationsMatch(second.organization, organization)
      return Number(secondMatch) - Number(firstMatch)
    })
  }, [draft.identity.businessOrOrganization, selectedSource, sourceCatalog.projects])

  function applyPrimarySource() {
    if (!selectedSource) {
      setDraft((current) => ({
        ...current,
        identity: {
          ...current.identity,
          relatedRecord: { type: 'none' },
        },
      }))
      return
    }
    applyPrefill(selectedSource, false)
  }

  function applyPrefill(source: ProposalSourceOption, asRelatedProject: boolean) {
    setDraft((current) => {
      const identity = source.prefill.identity
      const relatedRecord = asRelatedProject
        ? {
            ...current.identity.relatedRecord,
            relatedProjectId: source.id,
          }
        : (identity?.relatedRecord ?? current.identity.relatedRecord)
      const suggestedNarrative = source.prefill.narrative
      const narrative = asRelatedProject
        ? {
            ...current.narrative,
            clientSituation:
              suggestedNarrative?.clientSituation ||
              current.narrative.clientSituation,
            desiredOutcome:
              suggestedNarrative?.desiredOutcome ||
              current.narrative.desiredOutcome,
            recommendedApproach:
              suggestedNarrative?.recommendedApproach ||
              current.narrative.recommendedApproach,
            howInsightWillServe:
              suggestedNarrative?.howInsightWillServe ||
              current.narrative.howInsightWillServe,
            howThisHelpsTheClient:
              suggestedNarrative?.howThisHelpsTheClient ||
              current.narrative.howThisHelpsTheClient,
            executiveSummary:
              suggestedNarrative?.executiveSummary ||
              current.narrative.executiveSummary,
          }
        : {
            ...current.narrative,
            ...suggestedNarrative,
          }
      const suggestedInternalNotes = source.prefill.workflow?.internalNotes
      const workflow = {
        ...current.workflow,
        ...source.prefill.workflow,
        internalNotes:
          asRelatedProject && suggestedInternalNotes
            ? [current.workflow.internalNotes, suggestedInternalNotes]
                .filter(Boolean)
                .join('\n')
            : (source.prefill.workflow?.internalNotes ??
              current.workflow.internalNotes),
      }
      return {
        ...current,
        identity: {
          ...current.identity,
          ...identity,
          relatedRecord,
          issueDate: current.identity.issueDate,
          preparedBy:
            identity?.preparedBy || current.identity.preparedBy,
          primaryContactName:
            identity?.primaryContactName ?? current.identity.primaryContactName,
          contactEmail:
            identity?.contactEmail ?? current.identity.contactEmail,
          businessOrOrganization:
            identity?.businessOrOrganization ||
            current.identity.businessOrOrganization,
        },
        narrative,
        scopeItems: source.prefill.scopeItems ?? current.scopeItems,
        pricing: source.prefill.pricing ?? current.pricing,
        workflow,
      }
    })
    if (asRelatedProject) setRelatedProjectId(source.id)
  }

  useEffect(() => {
    if (!editingProposal && initialSourceKey && selectedSource && appliedInitialSource.current !== initialSourceKey) {
      applyPrefill(selectedSource, false)
      appliedInitialSource.current = initialSourceKey
    }
  }, [editingProposal, initialSourceKey, selectedSource])

  function validate() {
    const nextErrors: string[] = []
    const requiredText: Array<[string, string]> = [
      ['Proposal title', draft.identity.title],
      ['Proposal version', draft.identity.proposalVersion],
      ['Business or organization', draft.identity.businessOrOrganization],
      ['Prepared by', draft.identity.preparedBy],
      ['Issue date', draft.identity.issueDate],
      ['Executive summary', draft.narrative.executiveSummary],
      ['Client situation', draft.narrative.clientSituation],
      ['Desired outcome', draft.narrative.desiredOutcome],
      ['Recommended approach', draft.narrative.recommendedApproach],
      ['How Insight will serve the client', draft.narrative.howInsightWillServe],
      ['How this proposal helps the client', draft.narrative.howThisHelpsTheClient],
      ['Payment terms', draft.terms.paymentTerms],
    ]
    requiredText.forEach(([label, value]) => {
      if (!value.trim()) nextErrors.push(`${label} is required.`)
    })
    if (
      draft.identity.contactEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.identity.contactEmail)
    ) nextErrors.push('Enter a valid contact email.')
    if (
      draft.identity.expirationDate &&
      draft.identity.expirationDate < draft.identity.issueDate
    ) nextErrors.push('Expiration date cannot be before the issue date.')
    if (
      draft.workflow.sentDate &&
      draft.workflow.sentDate < draft.identity.issueDate
    ) nextErrors.push('Sent date cannot be before the issue date.')
    if (
      draft.workflow.decisionDate &&
      draft.workflow.sentDate &&
      draft.workflow.decisionDate < draft.workflow.sentDate
    ) nextErrors.push('Decision date cannot be before the sent date.')
    if (
      draft.scopeItems.length === 0 ||
      draft.scopeItems.some((item) => !item.title.trim() || !item.description.trim())
    ) nextErrors.push('Every scope item needs a title and description.')
    if (
      draft.pricing.items.length === 0 ||
      draft.pricing.items.some(
        (item) =>
          !item.name.trim() ||
          !item.description.trim() ||
          item.quantityMilliunits <= 0 ||
          item.unitPriceCents < 0,
      )
    ) nextErrors.push('Every pricing item needs a name, description, positive quantity, and valid unit price.')
    setErrors(nextErrors)
    return nextErrors.length === 0
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validate()) return
    const saved = await (editingProposal
      ? onUpdate(editingProposal.id, draft)
      : onCreate(draft))
    if (saved) {
      setDraft(emptyDraft())
      setSourceKey('none')
      setRelatedProjectId('')
      setErrors([])
      if (editingProposal) onCancelEdit()
    }
  }

  return (
    <form className="proposal-form" onSubmit={handleSubmit} noValidate>
      <div className="panel-heading">
        <p className="eyebrow">PEOPLE FIRST</p>
        <h3 id="proposal-form-title" tabIndex={-1}>{editingProposal ? `Edit ${editingProposal.proposalNumber}` : 'Build proposal'}</h3>
        <p>Focus on the client’s outcome, the people they serve, and a clear path forward.</p>
      </div>

      {errors.length > 0 && (
        <div className="error-banner proposal-error-summary" role="alert">
          <strong>Please review the proposal</strong>
          <ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul>
        </div>
      )}

      <fieldset className="proposal-form-section proposal-source-section">
        <legend>Start from known information</legend>
        <p className="section-guidance">Applying a source copies an editable snapshot. It never changes the original record.</p>
        <div className="proposal-source-controls">
          <label className="field">
            <span>Lead, client, project, or none</span>
            <select value={sourceKey} onChange={(event) => setSourceKey(event.target.value)}>
              <option value="none">None — start manually</option>
              {sourceCatalog.primary.map((source) => <option key={`${source.type}:${source.id}`} value={`${source.type}:${source.id}`}>{source.label}</option>)}
            </select>
          </label>
          <button type="button" className="secondary-button" onClick={applyPrimarySource}>Apply source</button>
        </div>
        {(selectedSource?.type === 'lead' || selectedSource?.type === 'client') && projectOptions.length > 0 && (
          <div className="proposal-source-controls">
            <label className="field">
              <span>Related project, if available</span>
              <select value={relatedProjectId} onChange={(event) => setRelatedProjectId(event.target.value)}>
                <option value="">No related project</option>
                {projectOptions.map((project) => <option key={project.id} value={project.id}>{organizationsMatch(project.organization, selectedSource.organization) ? 'Suggested · ' : ''}{project.label}</option>)}
              </select>
            </label>
            <button type="button" className="secondary-button" disabled={!relatedProjectId} onClick={() => {
              const project = sourceCatalog.projects.find((option) => option.id === relatedProjectId)
              if (project) applyPrefill(project, true)
            }}>Apply project</button>
          </div>
        )}
      </fieldset>

      <fieldset className="proposal-form-section">
        <legend>Identity</legend>
        {editingProposal && <p className="proposal-number-lock"><span>Permanent proposal number</span><strong>{editingProposal.proposalNumber}</strong></p>}
        <div className="form-grid">
          <Field label="Proposal title *" value={draft.identity.title} onChange={(value) => setDraft({ ...draft, identity: { ...draft.identity, title: value } })} />
          <Field label="Proposal version *" value={draft.identity.proposalVersion} onChange={(value) => setDraft({ ...draft, identity: { ...draft.identity, proposalVersion: value } })} />
          <Field label="Proposal template" value={draft.identity.proposalTemplate ?? ''} placeholder="Reserved for future template support" onChange={(value) => setDraft({ ...draft, identity: { ...draft.identity, proposalTemplate: value || undefined } })} />
          <Field label="Business or organization *" value={draft.identity.businessOrOrganization} onChange={(value) => setDraft({ ...draft, identity: { ...draft.identity, businessOrOrganization: value } })} />
          <Field label="Primary contact" value={draft.identity.primaryContactName ?? ''} onChange={(value) => setDraft({ ...draft, identity: { ...draft.identity, primaryContactName: value || undefined } })} />
          <Field label="Contact email" type="email" value={draft.identity.contactEmail ?? ''} onChange={(value) => setDraft({ ...draft, identity: { ...draft.identity, contactEmail: value || undefined } })} />
          <Field label="Prepared by *" value={draft.identity.preparedBy} onChange={(value) => setDraft({ ...draft, identity: { ...draft.identity, preparedBy: value } })} />
          <Field label="Issue date *" type="date" value={draft.identity.issueDate} onChange={(value) => setDraft({ ...draft, identity: { ...draft.identity, issueDate: value } })} />
          <Field label="Expiration date" type="date" value={draft.identity.expirationDate ?? ''} onChange={(value) => setDraft({ ...draft, identity: { ...draft.identity, expirationDate: value || undefined } })} />
        </div>
      </fieldset>

      <fieldset className="proposal-form-section proposal-outcomes-section">
        <legend>Client outcomes</legend>
        <Text label="Executive summary *" value={draft.narrative.executiveSummary} onChange={(value) => setDraft({ ...draft, narrative: { ...draft.narrative, executiveSummary: value } })} />
        <div className="form-grid">
          <Text label="Client situation *" value={draft.narrative.clientSituation} onChange={(value) => setDraft({ ...draft, narrative: { ...draft.narrative, clientSituation: value } })} />
          <Text label="Desired outcome *" value={draft.narrative.desiredOutcome} onChange={(value) => setDraft({ ...draft, narrative: { ...draft.narrative, desiredOutcome: value } })} />
          <Text label="Recommended approach *" value={draft.narrative.recommendedApproach} onChange={(value) => setDraft({ ...draft, narrative: { ...draft.narrative, recommendedApproach: value } })} />
          <Text label="How Insight will serve the client *" value={draft.narrative.howInsightWillServe} onChange={(value) => setDraft({ ...draft, narrative: { ...draft.narrative, howInsightWillServe: value } })} />
        </div>
        <label className="field proposal-help-field">
          <span>How this proposal helps the client *</span>
          <small>Explain practical benefits for the client and the customers they serve—not merely technical features.</small>
          <textarea rows={5} value={draft.narrative.howThisHelpsTheClient} onChange={(event) => setDraft({ ...draft, narrative: { ...draft.narrative, howThisHelpsTheClient: event.target.value } })} />
        </label>
      </fieldset>

      <ProposalScopeEditor items={draft.scopeItems} onChange={(scopeItems) => setDraft({ ...draft, scopeItems })} />
      <ProposalPricingEditor pricing={draft.pricing} onChange={(pricing) => setDraft({ ...draft, pricing })} />

      <fieldset className="proposal-form-section">
        <legend>Terms</legend>
        <Text label="Payment terms *" value={draft.terms.paymentTerms} onChange={(value) => setDraft({ ...draft, terms: { ...draft.terms, paymentTerms: value } })} />
        <div className="form-grid">
          <Text label="Project assumptions" value={draft.terms.projectAssumptions ?? ''} onChange={(value) => setDraft({ ...draft, terms: { ...draft.terms, projectAssumptions: value || undefined } })} />
          <Text label="Client responsibilities" value={draft.terms.clientResponsibilities ?? ''} onChange={(value) => setDraft({ ...draft, terms: { ...draft.terms, clientResponsibilities: value || undefined } })} />
          <Text label="Exclusions" value={draft.terms.exclusions ?? ''} onChange={(value) => setDraft({ ...draft, terms: { ...draft.terms, exclusions: value || undefined } })} />
          <Text label="Additional terms" value={draft.terms.additionalTerms ?? ''} onChange={(value) => setDraft({ ...draft, terms: { ...draft.terms, additionalTerms: value || undefined } })} />
        </div>
      </fieldset>

      <fieldset className="proposal-form-section">
        <legend>Status and follow-up</legend><Field label="Expected close date" type="date" value={draft.workflow.expectedCloseDate ?? ''} onChange={value=>setDraft({...draft,workflow:{...draft.workflow,expectedCloseDate:value||undefined}})}/><label className="field"><span>Probability % (blank uses stage default)</span><input type="number" min="0" max="100" value={draft.workflow.probability??''} onChange={e=>setDraft({...draft,workflow:{...draft.workflow,probability:e.target.value===''?undefined:Number(e.target.value)}})}/></label>
        <div className="form-grid">
          <label className="field"><span>Status</span><select value={draft.workflow.status} onChange={(event) => setDraft({ ...draft, workflow: { ...draft.workflow, status: event.target.value as ProposalStatus } })}>{proposalStatuses.map((status) => <option key={status} value={status}>{proposalStatusLabels[status]}</option>)}</select></label>
          <Field label="Sent date" type="date" value={draft.workflow.sentDate ?? ''} onChange={(value) => setDraft({ ...draft, workflow: { ...draft.workflow, sentDate: value || undefined } })} />
          <Field label="Decision date" type="date" value={draft.workflow.decisionDate ?? ''} onChange={(value) => setDraft({ ...draft, workflow: { ...draft.workflow, decisionDate: value || undefined } })} />
          <Field label="Follow-up date" type="date" value={draft.workflow.followUpDate ?? ''} onChange={(value) => setDraft({ ...draft, workflow: { ...draft.workflow, followUpDate: value || undefined } })} />
        </div>
        <Text label="Internal notes" value={draft.workflow.internalNotes ?? ''} onChange={(value) => setDraft({ ...draft, workflow: { ...draft.workflow, internalNotes: value || undefined } })} />
      </fieldset>

      <fieldset className="proposal-form-section proposal-internal-section">
        <legend>Internal only — never printed</legend>
        <div className="form-grid">
          <label className="field"><span>Internal cost</span><MoneyInput value={draft.internal.internalCostCents} onCommit={(value) => setDraft({ ...draft, internal: { ...draft.internal, internalCostCents: value } })} /></label>
          <label className="field"><span>Proposal confidence</span><select value={draft.internal.confidence ?? ''} onChange={(event) => setDraft({ ...draft, internal: { ...draft.internal, confidence: (event.target.value || undefined) as ProposalConfidence | undefined } })}><option value="">Not assessed</option>{proposalConfidenceOptions.map((confidence) => <option key={confidence} value={confidence}>{proposalConfidenceLabels[confidence]}</option>)}</select></label>
          <label className="field"><span>Loss reason</span><select value={draft.internal.lossReason ?? ''} onChange={(event) => setDraft({ ...draft, internal: { ...draft.internal, lossReason: (event.target.value || undefined) as ProposalLossReason | undefined } })}><option value="">Not applicable</option>{proposalLossReasons.map((reason) => <option key={reason} value={reason}>{proposalLossReasonLabels[reason]}</option>)}</select></label>
        </div>
      </fieldset>

      <div className="proposal-form-actions">
        <button className="primary-button" type="submit">{editingProposal ? 'Save changes' : 'Create proposal'}</button>
        {editingProposal && <button className="secondary-button" type="button" onClick={onCancelEdit}>Cancel edit</button>}
      </div>
    </form>
  )
}

function Field({ label, value, onChange, type = 'text', placeholder }: { label: string; value: string; onChange: (value: string) => void; type?: string; placeholder?: string }) {
  return <label className="field"><span>{label}</span><input type={type} value={value} placeholder={placeholder} onInput={(event) => { if(type==='date') onChange(event.currentTarget.value) }} onChange={(event) => onChange(event.target.value)} /></label>
}

function Text({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="field"><span>{label}</span><textarea rows={4} value={value} onChange={(event) => onChange(event.target.value)} /></label>
}

function MoneyInput({ value, onCommit }: { value?: number; onCommit: (value?: number) => void }) {
  const formatted = value === undefined ? '' : (value / 100).toFixed(2)
  const [text, setText] = useState(formatted)

  useEffect(() => {
    setText(formatted)
  }, [formatted])

  return (
    <input
      inputMode="decimal"
      value={text}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => {
        if (text.trim() === '') {
          onCommit(undefined)
          return
        }
        const parsed = parseMoneyToCents(text)
        if (parsed === null) {
          setText(formatted)
          return
        }
        onCommit(parsed)
        setText((parsed / 100).toFixed(2))
      }}
    />
  )
}
