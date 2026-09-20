import approvedLogo from '../../../assets/brand/insight-automated-logo-light.png'
import { calculateLineTotalCents, calculateProposalTotals, formatCents, formatMilliunits } from '../proposal.calculations'
import type { Proposal } from '../proposal.types'

const dateFormatter = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric' })

export function ProposalPreview({ proposal, onClose }: { proposal: Proposal; onClose: () => void }) {
  const totals = calculateProposalTotals(proposal.pricing)
  return (
    <div className="proposal-preview-overlay" role="dialog" aria-modal="true" aria-labelledby="proposal-preview-title">
      <div className="proposal-preview-controls">
        <button type="button" className="secondary-button" onClick={onClose}>Close</button>
        <button type="button" className="primary-button" onClick={() => window.print()}>Print / Save as PDF</button>
      </div>
      <article className="proposal-print-sheet">
        <header className="proposal-print-header">
          <img className="approved-brand-logo" src={approvedLogo} alt="Insight Automated"/>
          <div><strong>{proposal.proposalNumber}</strong><span>{proposal.identity.proposalVersion}</span></div>
        </header>
        <section className="proposal-print-title">
          <p>Prepared for {proposal.identity.businessOrOrganization}</p>
          <h1 id="proposal-preview-title">{proposal.identity.title}</h1>
          <div>
            {proposal.identity.primaryContactName && <span>{proposal.identity.primaryContactName}</span>}
            {proposal.identity.contactEmail && <span>{proposal.identity.contactEmail}</span>}
            <span>Issued {dateFormatter.format(new Date(`${proposal.identity.issueDate}T00:00:00`))}</span>
            {proposal.identity.expirationDate && <span>Valid through {dateFormatter.format(new Date(`${proposal.identity.expirationDate}T00:00:00`))}</span>}
          </div>
        </section>
        <PrintSection title="Executive Summary" content={proposal.narrative.executiveSummary} />
        <PrintSection title="Client Situation" content={proposal.narrative.clientSituation} />
        <PrintSection title="Desired Outcome" content={proposal.narrative.desiredOutcome} />
        <PrintSection title="Recommended Approach" content={proposal.narrative.recommendedApproach} />
        <PrintSection title="How Insight Will Serve You" content={proposal.narrative.howInsightWillServe} />
        <section className="proposal-print-section proposal-print-benefit">
          <h2>How This Proposal Helps the Client</h2>
          <p>{proposal.narrative.howThisHelpsTheClient}</p>
        </section>
        <section className="proposal-print-section proposal-commitment">
          <h2>Our Commitment</h2>
          <p>Insight Automated exists to help your business spend less time fighting technology and more time serving your customers.</p>
          <p>We believe technology should support people—not replace them.</p>
          <p>Our goal is to become a trusted long-term partner by building practical systems that simplify your business, strengthen your relationships, and give you more time to focus on what matters most—your people and your customers.</p>
        </section>
        <section className="proposal-print-section">
          <h2>Scope of Work</h2>
          {proposal.scopeItems.map((item) => (
            <article className="proposal-print-scope" key={item.id}>
              <h3>{item.title}</h3><p>{item.description}</p>
              {item.deliverables && <p><strong>Deliverables:</strong> {item.deliverables}</p>}
              {item.estimatedTimeline && <p><strong>Estimated timeline:</strong> {item.estimatedTimeline}</p>}
              {item.estimatedHoursMilliunits !== undefined && <p><strong>Estimated hours:</strong> {formatMilliunits(item.estimatedHoursMilliunits)}</p>}
            </article>
          ))}
        </section>
        <section className="proposal-print-section">
          <h2>Pricing</h2>
          <table><thead><tr><th>Item</th><th>Qty.</th><th>Unit price</th><th>Total</th></tr></thead>
            <tbody>{proposal.pricing.items.map((item) => <tr key={item.id}><td><strong>{item.name}</strong><span>{item.description}</span></td><td>{formatMilliunits(item.quantityMilliunits)}</td><td>{formatCents(item.unitPriceCents)}</td><td>{formatCents(calculateLineTotalCents(item.quantityMilliunits, item.unitPriceCents))}</td></tr>)}</tbody>
          </table>
          <div className="proposal-print-totals">
            <span>Subtotal <strong>{formatCents(totals.subtotalCents)}</strong></span>
            {totals.discountCents > 0 && <span>Discount <strong>−{formatCents(totals.discountCents)}</strong></span>}
            {totals.taxCents > 0 && <span>Tax <strong>{formatCents(totals.taxCents)}</strong></span>}
            <span className="proposal-print-total">Total <strong>{formatCents(totals.totalCents)}</strong></span>
            {totals.recurringMonthlyCents > 0 && <span>Recurring monthly <strong>{formatCents(totals.recurringMonthlyCents)}</strong></span>}
          </div>
        </section>
        <section className="proposal-print-section"><h2>Terms</h2>
          <PrintTerm label="Payment terms" value={proposal.terms.paymentTerms} />
          <PrintTerm label="Project assumptions" value={proposal.terms.projectAssumptions} />
          <PrintTerm label="Client responsibilities" value={proposal.terms.clientResponsibilities} />
          <PrintTerm label="Exclusions" value={proposal.terms.exclusions} />
          <PrintTerm label="Additional terms" value={proposal.terms.additionalTerms} />
        </section>
        <footer>Prepared by {proposal.identity.preparedBy} · Insight Automated</footer>
      </article>
    </div>
  )
}

function PrintSection({ title, content }: { title: string; content: string }) {
  return <section className="proposal-print-section"><h2>{title}</h2><p>{content}</p></section>
}

function PrintTerm({ label, value }: { label: string; value?: string }) {
  return value ? <p><strong>{label}:</strong> {value}</p> : null
}
