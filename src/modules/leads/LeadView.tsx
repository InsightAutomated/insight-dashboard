import { ViewHeading } from '../../shared/components/ViewHeading'
import { LeadCard } from './components/LeadCard'
import { LeadFilters } from './components/LeadFilters'
import { LeadForm } from './components/LeadForm'
import {
  leadStageLabels,
  leadStages,
  type LeadStage,
} from './lead.types'
import { useLeadPipeline } from './useLeadPipeline'

export function LeadView({
  selectedLeadId,
  onSelectionClear,
}: {
  selectedLeadId?: string
  onSelectionClear?: () => void
}) {
  const pipeline = useLeadPipeline()

  return (
    <>
      <ViewHeading
        eyebrow="LEAD ENGINE"
        title="Lead Pipeline"
        description="Capture prospective businesses, track their pipeline stage, and keep contact context in one place."
      />

      {pipeline.storageError && (
        <div className="error-banner" role="alert">
          <strong>Storage problem</strong>
          <span>{pipeline.storageError}</span>
        </div>
      )}

      <div className="lead-layout">
        <section className="panel lead-form-panel">
          <LeadForm onSubmit={pipeline.addLead} />
        </section>

        <section className="lead-pipeline" aria-label="Lead pipeline">
          <LeadFilters
            query={pipeline.query}
            stageFilter={pipeline.stageFilter}
            statusFilter={pipeline.statusFilter}
            resultCount={pipeline.filteredLeads.length}
            onQueryChange={(query) => {
              onSelectionClear?.()
              pipeline.setQuery(query)
            }}
            onStageChange={(stage) => {
              onSelectionClear?.()
              pipeline.setStageFilter(stage)
            }}
            onStatusChange={(status) => {
              onSelectionClear?.()
              pipeline.setStatusFilter(status)
            }}
          />

          {pipeline.isLoading ? (
            <div className="panel compact-empty-state">Loading leads…</div>
          ) : pipeline.filteredLeads.length > 0 ? (
            <div className="lead-list">
              {pipeline.filteredLeads.map((lead) => (
                <LeadCard
                  key={lead.id}
                  lead={lead}
                  isSelected={lead.id === selectedLeadId}
                />
              ))}
            </div>
          ) : (
            <div className="panel compact-empty-state">
              <h3>No matching leads</h3>
              <p>
                Adjust your search or filters, or add a lead using the form.
              </p>
            </div>
          )}
        </section>
      </div>
    </>
  )
}

export function LeadPipelineSummary({
  totalLeads,
  stageTotals,
  isLoading,
  hasStorageError,
}: {
  totalLeads: number
  stageTotals: Record<LeadStage, number>
  isLoading: boolean
  hasStorageError: boolean
}) {
  return (
    <section className="panel lead-summary-panel">
      <div className="lead-summary-total">
        <p className="eyebrow">LEAD PIPELINE</p>
        <span>Total Leads</span>
        <strong>{isLoading || hasStorageError ? '—' : totalLeads}</strong>
      </div>

      <div className="lead-stage-summary">
        {leadStages.map((stage) => (
          <div key={stage}>
            <span>{leadStageLabels[stage]}</span>
            <strong>
              {isLoading || hasStorageError ? '—' : stageTotals[stage]}
            </strong>
          </div>
        ))}
      </div>
    </section>
  )
}
