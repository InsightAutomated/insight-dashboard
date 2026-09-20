import { useState } from 'react'
import { normalizeFinderResult } from './finder.contract'
import type { FinderSaveChoice, FinderSaveResult } from './finder.service'
import {
  importFinderReviewItem,
  resolveFinderReviewItem,
} from './finder.review.service'
import type { FinderReviewItem, FinderReviewSession } from './finder.review.types'
import { commitWorkspaceMutation } from '../../../shared/cloud/workspaceCoordinator'

export function FinderReviewCard({
  sessionId,
  item,
  onOpenProspect,
  onChanged,
  onSaved,
}: {
  sessionId: string
  item: FinderReviewItem
  onOpenProspect: (id: string) => void
  onChanged: (session: FinderReviewSession) => void
  onSaved: () => void
}) {
  const candidate = normalizeFinderResult(item.prospect)
  const [matchPrompt, setMatching] = useState<(Extract<FinderSaveResult, { matches: unknown }> & { evidence: string }) | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const duplicateEvidence = JSON.stringify({ status: item.currentDuplicateAnalysis.status, matches: item.currentDuplicateAnalysis.matches })
  const matching = matchPrompt?.evidence === duplicateEvidence ? matchPrompt : null

  async function save(choice: FinderSaveChoice = {}) {
    setError('')
    setBusy(true)
    try {
      const outcome = await commitWorkspaceMutation(() => importFinderReviewItem(sessionId, item.id, choice), { kind: 'finder.import', sessionId, itemId: item.id })
      if ('matches' in outcome.result) {
        const analysis = outcome.session.items.find(record => record.id === item.id)!.currentDuplicateAnalysis
        onChanged(outcome.session)
        setMatching({ ...outcome.result, evidence: JSON.stringify({ status: analysis.status, matches: analysis.matches }) })
      }
      else {
        setMatching(null)
        onChanged(outcome.session)
        onSaved()
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Import failed. Existing data was preserved.')
    } finally {
      setBusy(false)
    }
  }

  async function resolve(action: 'skipped' | 'flagged_duplicate') {
    setError('')
    setBusy(true)
    try {
      setMatching(null)
      onChanged(await commitWorkspaceMutation(() => resolveFinderReviewItem(sessionId, item.id, action), { kind: `finder.${action}`, sessionId, itemId: item.id }))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The review action could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  const details: [string, string | undefined][] = [
    ['Industry', candidate.result.industry],
    ['Location', candidate.result.location ?? [candidate.result.city, candidate.result.state].filter(Boolean).join(', ')],
    ['Phone', candidate.result.phone],
    ['Email', candidate.result.email],
    ['Primary contact', candidate.result.primaryContact],
    ['Contact role', candidate.result.contactRole],
  ]
  const duplicateChanged = JSON.stringify({ status: item.initialDuplicateAnalysis.status, matches: item.initialDuplicateAnalysis.matches }) !== JSON.stringify({ status: item.currentDuplicateAnalysis.status, matches: item.currentDuplicateAnalysis.matches })

  return <article className="panel finder-review-card" aria-label={`Finder result: ${candidate.result.companyName}`}>
    <header className="finder-card-heading">
      <div><div className="lead-badges"><span className={`lead-badge finder-status-${item.status}`}>{item.status.replace('_', ' ')}</span><span className="lead-badge">{item.sourceLabel}</span></div><h3>{candidate.result.companyName}</h3></div>
      {item.reviewedAt && <time dateTime={item.reviewedAt}>{new Date(item.reviewedAt).toLocaleString()}</time>}
    </header>
    {item.normalizedFromHistorical && <p><strong>Origin:</strong> Normalized from historical Finder format</p>}
    <p><strong>Duplicate status:</strong> {item.currentDuplicateAnalysis.status}{duplicateChanged ? ` · refreshed from ${item.initialDuplicateAnalysis.status}` : ''}</p>
    {item.currentDuplicateAnalysis.matches.length > 0 && <details><summary>Review {item.currentDuplicateAnalysis.matches.length} existing match{item.currentDuplicateAnalysis.matches.length === 1 ? '' : 'es'}</summary>{item.currentDuplicateAnalysis.matches.map((match) => <p key={match.leadId}>{match.status} · {match.companyName} · {match.reasons.join(', ')} <button type="button" className="secondary-button" onClick={() => onOpenProspect(match.leadId)}>Open existing prospect</button></p>)}</details>}
    {candidate.result.website && <p><strong>Website:</strong> <a href={candidate.result.website} target="_blank" rel="noreferrer">{candidate.result.website}</a></p>}
    {details.filter((detail): detail is [string, string] => Boolean(detail[1])).map(([label, value]) => <p key={label}><strong>{label}:</strong> {value}</p>)}
    <details open={item.status === 'pending'}><summary>Review prospect details and sources ({candidate.result.sources?.length ?? 0})</summary>
      <p><strong>Summary</strong></p><p className="preserve-lines">{candidate.summary}</p>
      {candidate.result.painPoints && <><p><strong>Pain points</strong></p><p className="preserve-lines">{candidate.result.painPoints}</p></>}
      {candidate.result.automationOpportunities && <><p><strong>Automation opportunities</strong></p><p className="preserve-lines">{candidate.result.automationOpportunities}</p></>}
      {candidate.result.recommendedService && <p><strong>Recommended service:</strong> {candidate.result.recommendedService}</p>}
      {candidate.result.outreachAngle && <p><strong>Outreach angle:</strong> {candidate.result.outreachAngle}</p>}
      {item.historicalContext?.estimatedInsightValue && <p><strong>Historical estimated Insight value:</strong> {item.historicalContext.estimatedInsightValue} <em>(review context only; not imported as V1 data)</em></p>}
      {candidate.result.sources?.map((source, index) => <p key={`${source.url}:${index}`}><a href={source.url} target="_blank" rel="noreferrer">{source.title ?? source.url}</a></p>)}
      {candidate.findings.map((finding, index) => <p key={index}><strong>{finding.kind === 'fact' ? 'Sourced fact' : finding.kind === 'inference' ? 'Inference / recommendation' : 'Unverified'}:</strong> {finding.text} {finding.sourceUrl && <a href={finding.sourceUrl} target="_blank" rel="noreferrer">Source</a>}</p>)}
    </details>
    {item.transformedFields.length > 0 && <details><summary>Historical normalization</summary><p>{item.transformedFields.join(' · ')}</p></details>}
    {item.status === 'pending' && <><p>New prospects enter {candidate.draft.pipeline.stage === 'new' ? 'New' : 'Researching'} with a follow-up today. The existing score starts at 0/100; unevaluated factors stay unknown until reviewed.</p><div className="record-actions"><button type="button" className="primary-button" disabled={busy} onClick={() => save()}>Import new lead</button><button type="button" className="secondary-button" disabled={busy} onClick={() => resolve('skipped')}>Skip</button><button type="button" className="secondary-button" disabled={busy} onClick={() => resolve('flagged_duplicate')}>Flag duplicate</button></div></>}
    {item.status === 'imported' && item.linkedLeadId && <p role="status"><strong>{item.importOutcome === 'updated' ? 'Research attached' : item.importOutcome === 'already-saved' ? 'Already imported' : 'Imported'}</strong> · Linked to a prospect. <button type="button" className="secondary-button" onClick={() => onOpenProspect(item.linkedLeadId!)}>Open Prospect</button></p>}
    {item.status === 'skipped' && <p role="status"><strong>Skipped.</strong> No lead was created.</p>}
    {item.status === 'flagged_duplicate' && <p role="status"><strong>Flagged as duplicate.</strong> No lead was merged or created.</p>}
    {item.status === 'pending' && matching && <div className="finder-match-resolution"><p role="status">{matching.status === 'strong-match' ? 'An existing prospect blocks new-lead creation' : 'A possible duplicate requires review before separate import'}</p>{matching.matches.map((match) => <div key={match.lead.id}><p>{match.lead.business.name} · {match.reasons.join(', ')} · {match.lead.pipeline.status}</p><button type="button" className="secondary-button" onClick={() => onOpenProspect(match.lead.id)}>Open existing prospect</button>{' '}<button type="button" className="secondary-button" disabled={busy} onClick={() => save({ existingLeadId: match.lead.id })}>Attach reviewed Finder research</button></div>)}<p>Attachment preserves the existing stage, identity, score, follow-up, and curated summary. It only fills empty contact fields and adds reviewed research.</p>{matching.status === 'possible-match' && <button type="button" className="secondary-button" disabled={busy} onClick={() => save({ reviewedWeakIds: matching.matches.map((match) => match.lead.id) })}>Reviewed — import as a separate prospect</button>}</div>}
    {error && <p role="alert">{error}</p>}
  </article>
}
