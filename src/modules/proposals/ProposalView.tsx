import { useMemo, useState } from 'react'
import { useClientDirectory } from '../clients/useClientDirectory'
import { useLeadPipeline } from '../leads/useLeadPipeline'
import { useProjectPortfolio } from '../projects/useProjectPortfolio'
import { ViewHeading } from '../../shared/components/ViewHeading'
import { formatCents } from './proposal.calculations'
import { createProposalSourceCatalog } from './proposal.prefill'
import type { Proposal } from './proposal.types'
import { ProposalCard } from './components/ProposalCard'
import { ProposalFilters } from './components/ProposalFilters'
import { ProposalForm } from './components/ProposalForm'
import { ProposalPreview } from './components/ProposalPreview'
import { useProposalLibrary } from './useProposalLibrary'

export function ProposalView({ selectedProposalId, onSelectionClear, initialSourceKey }: { selectedProposalId?: string; onSelectionClear?: () => void; initialSourceKey?: string | null }) {
  const library = useProposalLibrary()
  const { leads } = useLeadPipeline()
  const { clients } = useClientDirectory()
  const { projects } = useProjectPortfolio()
  const [editingProposal, setEditingProposal] = useState<Proposal | null>(null)
  const [previewProposal, setPreviewProposal] = useState<Proposal | null>(null)
  const sourceCatalog = useMemo(
    () => createProposalSourceCatalog({ leads, clients, projects }),
    [clients, leads, projects],
  )

  return (
    <>
      <ViewHeading
        eyebrow="PROPOSAL ENGINE"
        title="Proposals"
        description="Turn what you know about a client into a clear, practical proposal centered on their outcomes and customers."
      />
      {library.storageError && <div className="error-banner" role="alert"><strong>Storage problem</strong><span>{library.storageError}</span></div>}

      <div className="proposal-layout">
        <section className="panel proposal-form-panel">
          <ProposalForm
            sourceCatalog={sourceCatalog}
            editingProposal={editingProposal}
            onCreate={library.createProposal}
            onUpdate={library.updateProposal}
            onCancelEdit={() => setEditingProposal(null)}
            initialSourceKey={initialSourceKey}
          />
        </section>
        <section className="proposal-library" aria-label="Proposal library">
          <ProposalFilters
            query={library.query}
            statusFilter={library.statusFilter}
            sourceFilter={library.sourceFilter}
            resultCount={library.filteredProposals.length}
            onQueryChange={(query) => { onSelectionClear?.(); library.setQuery(query) }}
            onStatusChange={(status) => { onSelectionClear?.(); library.setStatusFilter(status) }}
            onSourceChange={(source) => { onSelectionClear?.(); library.setSourceFilter(source) }}
          />
          {library.isLoading ? (
            <div className="panel compact-empty-state">Loading proposals…</div>
          ) : library.filteredProposals.length > 0 ? (
            <div className="proposal-list">
              {library.filteredProposals.map((proposal) => (
                <ProposalCard
                  key={proposal.id}
                  proposal={proposal}
                  isSelected={proposal.id === selectedProposalId}
                  onEdit={() => { onSelectionClear?.(); setEditingProposal(proposal) }}
                  onPreview={() => setPreviewProposal(proposal)}
                />
              ))}
            </div>
          ) : (
            <div className="panel compact-empty-state">
              <h3>{library.proposals.length === 0 ? 'No proposals yet' : 'No matching proposals'}</h3>
              <p>{library.proposals.length === 0 ? 'Build your first proposal when a real client opportunity is ready.' : 'Adjust your search or filters to see more proposals.'}</p>
            </div>
          )}
        </section>
      </div>
      {previewProposal && <ProposalPreview proposal={previewProposal} onClose={() => setPreviewProposal(null)} />}
    </>
  )
}

export function ProposalSummary({ summary, isLoading, hasStorageError }: {
  summary: ReturnType<typeof useProposalLibrary>['summary']
  isLoading: boolean
  hasStorageError: boolean
}) {
  const unavailable = isLoading || hasStorageError
  return (
    <section className="panel proposal-summary-panel">
      <div className="panel-heading"><p className="eyebrow">PROPOSALS</p><h3>Proposal Summary</h3></div>
      <div className="proposal-summary-grid">
        <div><span>Total</span><strong>{unavailable ? '—' : summary.total}</strong></div>
        <div><span>Draft</span><strong>{unavailable ? '—' : summary.statusCounts.draft}</strong></div>
        <div><span>Sent</span><strong>{unavailable ? '—' : summary.statusCounts.sent}</strong></div>
        <div><span>Accepted</span><strong>{unavailable ? '—' : summary.statusCounts.accepted}</strong></div>
        <div><span>Total proposed value</span><strong>{unavailable ? '—' : formatCents(summary.totalProposedValueCents)}</strong></div>
        <div><span>Recurring monthly</span><strong>{unavailable ? '—' : formatCents(summary.recurringMonthlyValueCents)}</strong></div>
      </div>
    </section>
  )
}
