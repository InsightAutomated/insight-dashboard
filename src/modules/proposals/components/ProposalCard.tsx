import { useEffect, useRef } from 'react'
import { calculateProposalTotals, formatCents } from '../proposal.calculations'
import {
  proposalConfidenceLabels,
  proposalLossReasonLabels,
  proposalRelatedRecordTypeLabels,
  proposalStatusLabels,
  type Proposal,
} from '../proposal.types'

const dateFormatter = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' })

export function ProposalCard({ proposal, isSelected = false, onEdit, onPreview }: {
  proposal: Proposal
  isSelected?: boolean
  onEdit: () => void
  onPreview: () => void
}) {
  const cardRef = useRef<HTMLElement>(null)
  const totals = calculateProposalTotals(proposal.pricing)

  useEffect(() => {
    if (!isSelected || !cardRef.current) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    cardRef.current.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
    cardRef.current.focus({ preventScroll: true })
  }, [isSelected])

  return (
    <article ref={cardRef} className={`proposal-card ${isSelected ? 'search-target' : ''}`} tabIndex={-1}>
      <div className="proposal-card-header">
        <div>
          <div className="proposal-badges">
            <span className={`proposal-badge status-${proposal.workflow.status}`}>{proposalStatusLabels[proposal.workflow.status]}</span>
            <span className="proposal-badge">{proposal.proposalNumber}</span>
            <span className="proposal-badge">{proposal.identity.proposalVersion}</span>
          </div>
          <h3>{proposal.identity.title}</h3>
          <p>{proposal.identity.businessOrOrganization}</p>
        </div>
        <strong className="proposal-card-value">{formatCents(totals.totalCents)}</strong>
      </div>
      <div className="proposal-card-details">
        <p><span>Prepared by</span>{proposal.identity.preparedBy}</p>
        <p><span>Issue date</span>{dateFormatter.format(new Date(`${proposal.identity.issueDate}T00:00:00`))}</p>
        <p><span>Source</span>{proposalRelatedRecordTypeLabels[proposal.identity.relatedRecord.type]}</p>
        <p><span>Scope</span>{proposal.scopeItems.length} {proposal.scopeItems.length === 1 ? 'item' : 'items'}</p>
        {totals.recurringMonthlyCents > 0 && <p><span>Monthly</span>{formatCents(totals.recurringMonthlyCents)}</p>}
        {proposal.internal.confidence && <p><span>Confidence</span>{proposalConfidenceLabels[proposal.internal.confidence]}</p>}
        {proposal.internal.lossReason && <p><span>Loss reason</span>{proposalLossReasonLabels[proposal.internal.lossReason]}</p>}
      </div>
      <p className="proposal-benefit"><span>How this helps the client</span>{proposal.narrative.howThisHelpsTheClient}</p>
      <div className="proposal-card-actions">
        <button type="button" className="secondary-button" onClick={onEdit}>Edit proposal</button>
        <button type="button" className="primary-button" onClick={onPreview}>Preview proposal</button>
      </div>
    </article>
  )
}
