import { useEffect, useMemo, useState } from 'react'
import { ViewHeading } from '../../shared/components/ViewHeading'
import { safeHttpUrl } from '../../shared/safeUrl'
import { loadFireServiceLibrary } from './fireService.api'
import { searchNfpa, searchRequirements } from './fireService.search'
import { fireServiceFilters, type FireRequirement, type FireServiceFilter, type FireServiceLibrary, type NfpaRecord } from './fireService.types'

type Tab = 'requirements' | 'nfpa'

export function FireServiceComplianceView() {
  const [library, setLibrary] = useState<FireServiceLibrary | null>(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<FireServiceFilter[]>([])
  const [tab, setTab] = useState<Tab>('requirements')

  useEffect(() => {
    let active = true
    loadFireServiceLibrary().then((value) => { if (active) setLibrary(value) }).catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : 'The library could not be loaded.') })
    return () => { active = false }
  }, [])

  const requirements = useMemo(() => searchRequirements(library?.requirements ?? [], query, filters), [library, query, filters])
  const nfpa = useMemo(() => searchNfpa(library?.nfpa ?? [], query, filters), [library, query, filters])
  function toggleFilter(filter: FireServiceFilter) { setFilters((current) => current.includes(filter) ? current.filter((item) => item !== filter) : [...current, filter]) }

  return <>
    <ViewHeading eyebrow="FLORIDA FIRE-RESCUE" title="Fire Service Compliance" description="Search Florida laws, administrative rules, OSHA requirements, NFPA incorporations, EMS rules, and training compliance from the curated local source library." />
    {error && <p className="error-banner" role="alert">{error}</p>}
    <section className="fire-service-stats" aria-label="Library summary">
      <article><strong>{library?.metadata.requirements ?? '—'}</strong><span>compliance requirements</span></article>
      <article><strong>{library?.metadata.nfpaRows ?? '—'}</strong><span>NFPA incorporation records</span></article>
      <article><strong>{library?.metadata.sources ?? '—'}</strong><span>authoritative sources</span></article>
      <article><strong>{library?.metadata.asOf || 'Loading'}</strong><span>research as of</span></article>
    </section>
    <section className="panel fire-service-controls">
      <label className="field fire-service-search"><span>Search the regulatory library</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try 69A-62.001, 1910.134, NFPA 1403, or annual firefighter training" /></label>
      <div className="fire-service-filter-list" aria-label="Compliance filters">{fireServiceFilters.map((filter) => <button type="button" key={filter} className={filters.includes(filter) ? 'active' : ''} aria-pressed={filters.includes(filter)} onClick={() => toggleFilter(filter)}>{filter}</button>)}{filters.length > 0 && <button type="button" className="clear" onClick={() => setFilters([])}>Clear filters</button>}</div>
      <p className="fire-service-search-help">Searches titles, requirement summaries, citations, incorporated standards, editions, applicability, frequency, documentation, status, and notes.</p>
    </section>
    <div className="fire-service-tabs" role="tablist" aria-label="Fire Service compliance views">
      <button type="button" role="tab" aria-selected={tab === 'requirements'} className={tab === 'requirements' ? 'active' : ''} onClick={() => setTab('requirements')}>Requirements <span>{requirements.length}</span></button>
      <button type="button" role="tab" aria-selected={tab === 'nfpa'} className={tab === 'nfpa' ? 'active' : ''} onClick={() => setTab('nfpa')}>NFPA Incorporation Index <span>{nfpa.length}</span></button>
    </div>
    {!library && !error && <section className="panel fire-service-empty">Loading the Florida Fire-Rescue source library…</section>}
    {library && tab === 'requirements' && <section className="fire-service-results" aria-label="Compliance requirements">{requirements.length ? requirements.map((record) => <RequirementCard key={record.id} record={record} />) : <EmptyResult />}</section>}
    {library && tab === 'nfpa' && <section className="fire-service-results" aria-label="NFPA incorporation index"><div className="panel nfpa-notice"><strong>NFPA access boundary</strong><span>{library.metadata.copyrightNotice} The index identifies the Florida authority and edition; licensed or NFPA read-only access may be required for the standard text.</span></div>{nfpa.length ? nfpa.map((record) => <NfpaCard key={record.id} record={record} />) : <EmptyResult />}</section>}
  </>
}

function RequirementCard({ record }: { record: FireRequirement }) {
  const sourceUrl = safeHttpUrl(record.url)
  return <article className="panel compliance-card">
    <header><div><p className="eyebrow">{record.authority || record.domain}</p><h3>{record.citation || record.title}</h3></div><span className="compliance-status">{record.status || 'Status not stated'}</span></header>
    <p className="compliance-summary">{record.summary}</p>
    <dl className="compliance-facts"><Fact label="Governing authority" value={record.authority} /><Fact label="Exact citation" value={record.citation} /><Fact label="Applicability" value={record.applicability} /><Fact label="Training frequency" value={record.frequency} /><Fact label="Documentation" value={record.documentation} /><Fact label="Incorporated standard" value={record.standard} /><Fact label="Edition" value={record.edition} /><Fact label="Priority" value={record.priority} /></dl>
    {record.notes && <p className="compliance-notes"><strong>Implementation note:</strong> {record.notes}</p>}
    <footer><div>{record.categories.map((category) => <span key={category}>{category}</span>)}</div>{sourceUrl && <a href={sourceUrl} target="_blank" rel="noreferrer">Open authoritative source →</a>}</footer>
  </article>
}

function NfpaCard({ record }: { record: NfpaRecord }) {
  const sourceUrl = safeHttpUrl(record.url)
  return <article className="panel compliance-card nfpa-card">
    <header><div><p className="eyebrow">{record.standard || 'NFPA reference'}</p><h3>{record.title || 'Title not identified in the public source'}</h3></div><span className={`compliance-status ${record.classification.startsWith('Incorporated') ? 'mandatory' : ''}`}>{record.classification}</span></header>
    <dl className="compliance-facts"><Fact label="Edition / year" value={record.edition} /><Fact label="Specific section" value={record.section} /><Fact label="Florida authority" value={record.floridaAuthority} /><Fact label="Legal status" value={record.legalStatus} /><Fact label="Current / proposed" value={record.status} /><Fact label="Who needs it" value={record.priority} /><Fact label="Access" value={record.access} /></dl>
    {record.notes && <p className="compliance-notes">{record.notes}</p>}
    {sourceUrl && <footer><div /><a href={sourceUrl} target="_blank" rel="noreferrer">Open Florida source →</a></footer>}
  </article>
}

function Fact({ label, value }: { label: string; value: string }) { return <div><dt>{label}</dt><dd>{value || 'Not specified'}</dd></div> }
function EmptyResult() { return <div className="panel fire-service-empty"><strong>No matching records.</strong><span>Try a broader phrase, exact citation, or clear one or more filters.</span></div> }
