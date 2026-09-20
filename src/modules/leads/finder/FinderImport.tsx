import { useEffect, useMemo, useRef, useState } from 'react'
import { localDate } from '../lead.rules'
import { useCalendar } from '../../../shared/useCalendar'
import { FinderReviewCard } from './FinderReviewCard'
import {
  filterFinderReviewItems,
  getFinderDailySummary,
  groupFinderSessions,
} from './finder.review.selectors'
import {
  createFinderReviewSession,
  prepareFinderReview,
  listFinderReviewSessions,
  type PreparedFinderReview,
} from './finder.review.service'
import { commitWorkspaceMutation } from '../../../shared/cloud/workspaceCoordinator'
import type { FinderReviewItemStatus, FinderReviewSession } from './finder.review.types'

const filters: Array<{ value: FinderReviewItemStatus | 'all'; label: string }> = [
  { value: 'pending', label: 'Pending' },
  { value: 'imported', label: 'Imported' },
  { value: 'skipped', label: 'Skipped' },
  { value: 'flagged_duplicate', label: 'Flagged duplicate' },
  { value: 'all', label: 'All' },
]

function replaceSession(sessions: FinderReviewSession[], updated: FinderReviewSession) {
  return sessions.map((session) => session.id === updated.id ? updated : session)
}

export function FinderImport({ onOpenProspect, onSaved }: { onOpenProspect: (id: string) => void; onSaved: () => void }) {
  const [report, setReport] = useState('')
  const [sessions, setSessions] = useState<FinderReviewSession[]>([])
  const [activeSessionId, setActiveSessionId] = useState<string>()
  const [filter, setFilter] = useState<FinderReviewItemStatus | 'all'>('pending')
  const [preparedDuplicate, setPreparedDuplicate] = useState<PreparedFinderReview | null>(null)
  const [error, setError] = useState('')
  const [importOpen, setImportOpen] = useState(false)
  const initialized = useRef(false)
  const now = useCalendar()
  const today = localDate(now)

  function loadSessions() {
    try {
      const loaded = listFinderReviewSessions()
      setSessions(loaded)
      setActiveSessionId(current => loaded.some(session => session.id === current) ? current : (loaded.find(session => session.pendingCount > 0) ?? loaded[0])?.id)
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Finder reviews could not be loaded.')
    }
  }

  useEffect(() => {
    if (initialized.current) return
    initialized.current = true
    try {
      const stored = listFinderReviewSessions()
      const resumable = stored.find((session) => session.status === 'in_progress')
      if (resumable) {
        setSessions(stored)
        setActiveSessionId(resumable.id)
      } else {
        setSessions(stored)
        setActiveSessionId(stored[0]?.id)
        setFilter(stored[0]?.pendingCount ? 'pending' : 'all')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Finder reviews could not be loaded.')
    }
  }, [])

  useEffect(() => {
    const refresh = () => loadSessions()
    window.addEventListener('insight-workspace-changed', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener('insight-workspace-changed', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])

  const summary = useMemo(() => getFinderDailySummary(sessions, today), [sessions, today])
  const groups = useMemo(() => groupFinderSessions(sessions, new Date(`${today}T12:00:00`)), [sessions, today])
  const activeSession = sessions.find((session) => session.id === activeSessionId)
  const visibleItems = activeSession ? filterFinderReviewItems(activeSession.items, filter) : []
  const todayLabel = new Date(`${summary.date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

  function selectSession(id: string) {
    setError('')
    try {
      const session = listFinderReviewSessions().find((record) => record.id === id)
      if (!session) throw new Error('The Finder review session is no longer available.')
      setSessions((current) => replaceSession(current, session))
      setActiveSessionId(id)
      setFilter(session.pendingCount > 0 ? 'pending' : 'all')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The Finder review could not be reopened.')
    }
  }

  async function createPrepared(prepared: PreparedFinderReview, allowDuplicate = false) {
    try {
      const session = await commitWorkspaceMutation(() => createFinderReviewSession(prepared, { allowDuplicate }), { kind: 'finder.session.create', allowDuplicate })
      setSessions((current) => [session, ...current])
      setActiveSessionId(session.id)
      setFilter('pending')
      setPreparedDuplicate(null)
      setReport('')
      setImportOpen(false)
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The Finder review session could not be created.')
    }
  }

  function review() {
    setError('')
    setPreparedDuplicate(null)
    try {
      const prepared = prepareFinderReview(report)
      if (prepared.existingSession) setPreparedDuplicate(prepared)
      else void createPrepared(prepared)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not read Finder report.')
    }
  }

  function reviewPending() {
    const session = sessions.find((record) => record.pendingCount > 0 && localDate(new Date(record.createdAt)) === localDate())
      ?? sessions.find((record) => record.pendingCount > 0)
    if (session) selectSession(session.id)
    setFilter('pending')
  }

  function openMatchingSession(sessionId: string) {
    selectSession(sessionId)
    setPreparedDuplicate(null)
    setReport('')
    setImportOpen(false)
  }

  return <section className="finder-daily-workspace" aria-label="Prospect Finder daily review">
    <section className="panel finder-today-panel">
      <div className="panel-heading-row">
        <div className="panel-heading"><p className="eyebrow">PROSPECT FINDER — TODAY</p><h3>Today: {todayLabel}</h3></div>
        {summary.pendingCount > 0 && <button type="button" className="primary-button" onClick={reviewPending}>Review pending prospects</button>}
        {summary.sessionCount === 0 && <button type="button" className="primary-button" onClick={() => setImportOpen(true)}>Paste Finder results</button>}
      </div>
      {summary.sessionCount === 0 ? <div className="finder-empty-state"><strong>No Prospect Finder results have been reviewed today.</strong><span>Paste a Finder V1 result set to create today’s persistent review session.</span></div> : <>
        <p>{summary.totalCount} prospect{summary.totalCount === 1 ? '' : 's'} received across {summary.sessionCount} Finder run{summary.sessionCount === 1 ? '' : 's'}.</p>
        <div className="finder-metrics"><span><small>Pending</small><strong>{summary.pendingCount}</strong></span><span><small>Imported</small><strong>{summary.importedCount}</strong></span><span><small>Skipped</small><strong>{summary.skippedCount}</strong></span><span><small>Duplicates</small><strong>{summary.duplicateFlaggedCount}</strong></span></div>
        {summary.complete && <p role="status"><strong>Today’s Finder review is complete.</strong></p>}
      </>}
    </section>

    <details className="panel finder-import-panel" open={importOpen} onToggle={(event) => setImportOpen(event.currentTarget.open)}>
      <summary>Review Prospect Finder results</summary>
      <p>Paste complete Finder V1 JSON, historical Finder JSON, or a complete numbered Finder report. A persistent review session is created after validation; nothing is imported until you choose an action on a prospect.</p>
      <label className="field"><span>Prospect Finder report</span><textarea rows={6} maxLength={250000} value={report} onChange={(event) => setReport(event.target.value)} placeholder="Paste Finder V1 JSON, old Finder JSON, or a numbered Finder report…" /></label>
      <button type="button" className="secondary-button" onClick={review}>Review results</button>
      {preparedDuplicate?.existingSession && <div className="finder-duplicate-session" role="alert"><strong>These results appear to match a Finder run already reviewed {localDate(new Date(preparedDuplicate.existingSession.createdAt)) === localDate() ? 'today' : 'previously'}.</strong><p>Open the existing review to continue its history, or intentionally create a separate review session.</p><div className="record-actions"><button type="button" className="primary-button" onClick={() => openMatchingSession(preparedDuplicate.existingSession!.id)}>Open existing review</button><button type="button" className="secondary-button" onClick={() => void createPrepared(preparedDuplicate, true)}>Create new review session</button></div></div>}
    </details>

    {error && <div className="error-banner" role="alert"><strong>Finder review problem</strong><span>{error}</span></div>}

    {sessions.length > 0 && <section className="panel finder-runs-panel">
      <div className="panel-heading"><p className="eyebrow">REVIEW HISTORY</p><h3>Recent Finder runs</h3></div>
      {groups.map((group) => <div className="finder-run-group" key={group.key}><h4>{group.label}</h4><div className="finder-run-list">{group.sessions.map((session) => <article className={session.id === activeSessionId ? 'active' : ''} key={session.id}><div><strong>{new Date(session.createdAt).toLocaleString()}</strong><small>{session.sourceLabel} · {session.status === 'completed' ? 'Complete' : 'In progress'}</small></div><div className="finder-run-counts"><span>{session.totalCount} found</span><span>{session.pendingCount} pending</span><span>{session.importedCount} imported</span><span>{session.skippedCount} skipped</span><span>{session.duplicateFlaggedCount} duplicates</span></div><button type="button" className="secondary-button" onClick={() => selectSession(session.id)}>{session.pendingCount > 0 ? 'Resume review' : 'Open history'}</button></article>)}</div></div>)}
    </section>}

    {activeSession && <section className="finder-active-review">
      <div className="panel finder-review-toolbar"><div><p className="eyebrow">ACTIVE FINDER REVIEW</p><h3>{new Date(activeSession.createdAt).toLocaleString()}</h3><p>{activeSession.sourceMetadata?.normalizationMessage}</p></div><div className="finder-filter-list" aria-label="Finder review filters">{filters.map((option) => { const count = option.value === 'all' ? activeSession.totalCount : activeSession.items.filter((item) => item.status === option.value).length; return <button type="button" className={filter === option.value ? 'active' : ''} aria-pressed={filter === option.value} key={option.value} onClick={() => setFilter(option.value)}>{option.label} <span>{count}</span></button> })}</div></div>
      {activeSession.status === 'completed' && <div className="panel finder-complete-state"><strong>This Finder review is complete.</strong><span>Every prospect has a recorded action and review time.</span></div>}
      {visibleItems.length > 0 ? <div className="finder-review-list">{visibleItems.map((item) => <FinderReviewCard key={item.id} sessionId={activeSession.id} item={item} onOpenProspect={onOpenProspect} onChanged={(session) => setSessions((current) => replaceSession(current, session))} onSaved={onSaved} />)}</div> : <div className="panel finder-empty-state"><strong>No {filter === 'all' ? '' : filter.replace('_', ' ')} prospects in this session.</strong><span>Choose another filter to review the session history.</span></div>}
    </section>}
  </section>
}
