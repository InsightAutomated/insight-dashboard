import { useCalendar } from '../../shared/useCalendar'
import { LeadWorkspace } from './LeadWorkspace'
import { FinderImport } from './finder/FinderImport'
import { duplicateMatches, needsAttention, type AttentionFilter } from './lead.rules'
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
  const now = useCalendar()
  const [workspaceId,setWorkspaceId] = useState<string | undefined>(selectedLeadId)
  const [attention,setAttention] = useState<AttentionFilter>((new URLSearchParams(location.search).get('attention') as AttentionFilter) || 'all')
  const [minScore,setMinScore] = useState('')
  const [minValue,setMinValue] = useState('')
  const [minMonthly,setMinMonthly] = useState('')
  const workspaceLead = pipeline.leads.find(l=>l.id===(workspaceId || selectedLeadId))
  const [editingLead, setEditingLead] = useState<Lead | null>(null)
  const [sort, setSort] = useState<'updated' | 'follow-up' | 'value' | 'name' | 'score' | 'monthly'>('score')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const sortedLeads = pipeline.filteredLeads.filter(l => (attention === 'duplicates' ? duplicateMatches(l,pipeline.leads,l.id).some(m=>!l.revenue?.reviewedDuplicateIds?.includes(m.lead.id)) : needsAttention(l,attention,now)) && (l.revenue?.score?.total??0)>=Number(minScore) && (l.pipeline.estimatedValueCents??0)>=Number(minValue)*100 && (l.pipeline.estimatedMonthlyCents??0)>=Number(minMonthly)*100).sort((a, b) => {
    if (sort === 'score') return (b.revenue?.score?.total ?? 0) - (a.revenue?.score?.total ?? 0)
    if (sort === 'monthly') return (b.pipeline.estimatedMonthlyCents ?? 0) - (a.pipeline.estimatedMonthlyCents ?? 0)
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
    try {
    if (file.size > 5_000_000) throw new Error('CSV exceeds the 5 MB limit.')
    const drafts = importLeadsCsv(await file.text())
    if (drafts.length === 0) window.alert('No valid leads were found. Include a Business name column.')
    else pipeline.importLeads(drafts)
    } catch(e) { window.alert(e instanceof Error ? e.message : 'Import failed. No records were imported.') }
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

      {workspaceLead && <LeadWorkspace key={workspaceLead.id} lead={workspaceLead} onRefresh={pipeline.refresh} onClose={()=>{setWorkspaceId(undefined);onSelectionClear?.()}} onProposal={()=>onStartProposal?.(workspaceLead)} />}
      <FinderImport onSaved={()=>{pipeline.refresh();setWorkspaceId(undefined);setEditingLead(null);onSelectionClear?.()}} onOpenProspect={id=>{setWorkspaceId(id);window.scrollTo({top:0,behavior:'smooth'})}} />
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
            <label className="field inline-field"><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="score">Highest score</option><option value="monthly">Monthly recurring value</option><option value="updated">Recently updated</option><option value="follow-up">Next follow-up</option><option value="value">Opportunity value</option><option value="name">Business name</option></select></label>
            <button type="button" className="secondary-button" onClick={() => fileInputRef.current?.click()}>Import CSV</button>
            <input ref={fileInputRef} className="visually-hidden" type="file" accept=".csv,text/csv" onChange={handleImport} />
            <button type="button" className="secondary-button" onClick={downloadCsv}>Export CSV</button>
          </div>

          <div className="panel form-grid revenue-filters"><label className="field"><span>Attention queue</span><select value={attention} onChange={e=>setAttention(e.target.value as AttentionFilter)}>{[['all','All prospects'],['overdue','Overdue follow-ups'],['today','Follow-ups today'],['week','Follow-ups this week'],['no-action','Missing next action or date'],['cold','High-value gone cold'],['replies','Unanswered replies'],['meetings','Upcoming meetings'],['closing','Close to closing'],['duplicates','Duplicate review']].map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label><label className="field"><span>Minimum score</span><input type="number" min="0" max="100" value={minScore} onChange={e=>setMinScore(e.target.value)}/></label><label className="field"><span>Minimum deal ($)</span><input type="number" min="0" value={minValue} onChange={e=>setMinValue(e.target.value)}/></label><label className="field"><span>Minimum monthly ($)</span><input type="number" min="0" value={minMonthly} onChange={e=>setMinMonthly(e.target.value)}/></label><p>{sortedLeads.length} matching prospects</p></div>
          {pipeline.isLoading ? (
            <div className="panel compact-empty-state">Loading leads…</div>
          ) : sortedLeads.length > 0 ? (
            <div className="lead-list">
              {sortedLeads.map((lead) => (
                <LeadCard
                  key={lead.id}
                  lead={lead}
                  isSelected={lead.id === selectedLeadId}
                  onWorkspace={() => {setWorkspaceId(lead.id);window.scrollTo({top:0,behavior:"smooth"})}}
                  onEdit={() => setEditingLead(lead)}
                  onDelete={() => { if (window.confirm(`Archive ${lead.business.name}? History will remain available.`)) pipeline.deleteLead(lead.id) }}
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
