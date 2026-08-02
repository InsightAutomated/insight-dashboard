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
import { exportLeadsCsv, importLeadsCsv } from './lead.csv'
import type { Lead } from './lead.types'

export function LeadView({
  selectedLeadId,
  onSelectionClear,
  onConvertLead,
  onStartProject,
  onStartProposal,
  onCreateTask,
}: {
  selectedLeadId?: string
  onSelectionClear?: () => void
  onConvertLead?: (lead: Lead) => void
  onStartProject?: (lead: Lead) => void
  onStartProposal?: (lead: Lead) => void
  onCreateTask?: (lead: Lead) => void
}) {
  const pipeline = useLeadPipeline()
  const [editingLead, setEditingLead] = useState<Lead | null>(null)
  const [sort, setSort] = useState<'updated' | 'follow-up' | 'value' | 'name'>('updated')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const sortedLeads = [...pipeline.filteredLeads].sort((a, b) => {
    if (sort === 'name') return a.business.name.localeCompare(b.business.name)
    if (sort === 'value') return (b.pipeline.estimatedValueCents ?? 0) - (a.pipeline.estimatedValueCents ?? 0)
    if (sort === 'follow-up') return (a.pipeline.nextFollowUpDate ?? '9999').localeCompare(b.pipeline.nextFollowUpDate ?? '9999')
    return b.updatedAt.localeCompare(a.updatedAt)
  })

  function downloadCsv() {
    const blob = new Blob([exportLeadsCsv(pipeline.leads)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob); const link = document.createElement('a')
    link.href = url; link.download = `insight-leads-${new Date().toISOString().slice(0, 10)}.csv`; link.click(); URL.revokeObjectURL(url)
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return
    const drafts = importLeadsCsv(await file.text())
    if (drafts.length === 0) window.alert('No valid leads were found. Include a Business name column.')
    else pipeline.importLeads(drafts)
    event.target.value = ''
  }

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
          <LeadForm key={editingLead?.id ?? 'new'} initialLead={editingLead} onCancel={() => setEditingLead(null)} onSubmit={(draft) => editingLead ? pipeline.updateLead(editingLead.id, draft) : pipeline.addLead(draft)} />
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
          <div className="toolbar-row">
            <label className="field inline-field"><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="updated">Recently updated</option><option value="follow-up">Next follow-up</option><option value="value">Opportunity value</option><option value="name">Business name</option></select></label>
            <button type="button" className="secondary-button" onClick={() => fileInputRef.current?.click()}>Import CSV</button>
            <input ref={fileInputRef} className="visually-hidden" type="file" accept=".csv,text/csv" onChange={handleImport} />
            <button type="button" className="secondary-button" onClick={downloadCsv}>Export CSV</button>
          </div>

          {pipeline.isLoading ? (
            <div className="panel compact-empty-state">Loading leads…</div>
          ) : sortedLeads.length > 0 ? (
            <div className="lead-list">
              {sortedLeads.map((lead) => (
                <LeadCard
                  key={lead.id}
                  lead={lead}
                  isSelected={lead.id === selectedLeadId}
                  onEdit={() => setEditingLead(lead)}
                  onDelete={() => { if (window.confirm(`Delete ${lead.business.name}? This cannot be undone.`)) pipeline.deleteLead(lead.id) }}
                  onConvert={() => onConvertLead?.(lead)}
                  onStartProject={() => onStartProject?.(lead)}
                  onStartProposal={() => onStartProposal?.(lead)}
                  onCreateTask={() => onCreateTask?.(lead)}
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
import { useRef, useState, type ChangeEvent } from 'react'
