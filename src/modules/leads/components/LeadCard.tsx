import { localDate } from '../lead.rules'
import { safeHttpUrl } from '../../../shared/safeUrl'
import { useEffect, useRef } from 'react'
import {
  leadSourceKindLabels,
  leadStageLabels,
  leadStatusLabels,
  type Lead,
} from '../lead.types'

type LeadCardProps = {
  lead: Lead
  isSelected?: boolean
  onWorkspace?: () => void
  onEdit?: () => void
  onDelete?: () => void
  onConvert?: () => void
  onStartProject?: () => void
  onStartProposal?: () => void
  onCreateTask?: () => void
}

export function LeadCard({ lead, isSelected = false, onWorkspace, onEdit, onDelete, onConvert, onStartProject, onStartProposal, onCreateTask }: LeadCardProps) {
  const cardRef = useRef<HTMLElement>(null)
  const website = safeHttpUrl(lead.business.website)
  const location = [lead.business.city, lead.business.state]
    .filter(Boolean)
    .join(', ')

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
      className={`lead-card ${isSelected ? 'search-target' : ''}`}
      tabIndex={-1}
    >
      <div className="lead-card-header">
        <div>
          <div className="lead-badges">
            <span className={`lead-badge stage-${lead.pipeline.stage}`}>
              {leadStageLabels[lead.pipeline.stage]}
            </span>
            <span className="lead-badge">
              {leadStatusLabels[lead.pipeline.status]}
            </span>
            <span className="lead-badge">
              {lead.provenance.sourceLabel || leadSourceKindLabels[lead.provenance.kind]}
            </span>
            {lead.recordOrigin === 'seed' && (
              <span className="lead-badge seed-badge">Starter example</span>
            )}
          </div>
          <h3>{lead.business.name}</h3>
        </div>
        <time dateTime={lead.updatedAt}>
          {new Intl.DateTimeFormat('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }).format(new Date(lead.updatedAt))}
        </time>
      </div>

      <div className="lead-card-details">
        {lead.primaryContact.name && (
          <p>
            <span>Contact</span>
            {lead.primaryContact.name}
          </p>
        )}
        {lead.primaryContact.email && (
          <p>
            <span>Email</span>
            <a href={`mailto:${lead.primaryContact.email}`}>
              {lead.primaryContact.email}
            </a>
          </p>
        )}
        {lead.primaryContact.phone && (
          <p>
            <span>Phone</span>
            <a href={`tel:${lead.primaryContact.phone}`}>
              {lead.primaryContact.phone}
            </a>
          </p>
        )}
        {website && (
          <p>
            <span>Website</span>
            <a href={website} target="_blank" rel="noreferrer">
              {lead.business.website}
            </a>
          </p>
        )}
        {location && (
          <p>
            <span>Location</span>
            {location}
          </p>
        )}
        {lead.business.industry && (
          <p>
            <span>Industry</span>
            {lead.business.industry}
          </p>
        )}
      </div>

      {lead.business.notes && (
        <p className="lead-notes">{lead.business.notes}</p>
      )}
      <div className="record-metrics"><span><small>Prospect score</small><strong>{lead.revenue?.score?.total ?? "Unscored"}</strong></span><span><small>Monthly recurring</small><strong>${((lead.pipeline.estimatedMonthlyCents ?? 0)/100).toLocaleString()}</strong></span>
        <span><small>Opportunity</small><strong>{new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format((lead.pipeline.estimatedValueCents ?? 0) / 100)}</strong></span>
        <span><small>Next follow-up</small><strong className={lead.pipeline.nextFollowUpDate && lead.pipeline.nextFollowUpDate < localDate() ? 'overdue-text' : ''}>{lead.pipeline.nextFollowUpDate || 'Not scheduled'}</strong></span>
        <span><small>Next action</small><strong>{lead.pipeline.nextAction || 'Needs next action'}</strong></span>
      </div>
      <div className="record-actions"><button type="button" className="primary-button" onClick={onWorkspace}>Open prospect workspace</button>
        <button type="button" className="secondary-button" onClick={onEdit}>Edit</button>
        <button type="button" className="secondary-button" onClick={onConvert}>Convert to client</button>
        <button type="button" className="secondary-button" onClick={onStartProject}>Start project</button>
        <button type="button" className="secondary-button" onClick={onStartProposal}>Start proposal</button>
        <button type="button" className="secondary-button" onClick={onCreateTask}>Add task</button>
        <button type="button" className="danger-button" onClick={onDelete}>Archive</button>
      </div>
    </article>
  )
}
