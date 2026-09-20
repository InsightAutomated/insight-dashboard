import { workspaceTransaction } from '../../../shared/workspaceStorage'
import { leadRepository } from '../lead.repository'
import { stageFinderReport, type FinderReviewBatch } from './finder.import'
import {
  finderReviewRepository,
  fingerprintFinderBatch,
  refreshFinderReviewDuplicates,
} from './finder.review.repository'
import { analyzeFinderCandidateDuplicates } from './finder.duplicates'
import type {
  FinderReviewAction,
  FinderReviewSession,
} from './finder.review.types'
import {
  saveFinderResult,
  type FinderSaveChoice,
  type FinderSaveResult,
} from './finder.service'

export type PreparedFinderReview = {
  batch: FinderReviewBatch
  fingerprint: string
  existingSession?: FinderReviewSession
}

export function prepareFinderReview(raw: string): PreparedFinderReview {
  const batch = stageFinderReport(raw, leadRepository.list())
  const fingerprint = fingerprintFinderBatch(batch)
  return {
    batch,
    fingerprint,
    existingSession: finderReviewRepository.findMatchingBatch(batch),
  }
}

export function createFinderReviewSession(
  prepared: Pick<PreparedFinderReview, 'batch'>,
  options: { allowDuplicate?: boolean } = {},
) {
  return workspaceTransaction(() => {
    const leads = leadRepository.list()
    return finderReviewRepository.create({ ...prepared.batch, items: prepared.batch.items.map(item => ({
      ...item, duplicate: analyzeFinderCandidateDuplicates(item.candidate, leads),
    })) }, options)
  })
}

export function listFinderReviewSessions() {
  const sessions = finderReviewRepository.list()
  const leads = leadRepository.list()
  return sessions.map(session => refreshFinderReviewDuplicates(session, leads))
}

/** Reopening refreshes duplicate evidence only for still-pending records. */
export function reopenFinderReviewSession(sessionId: string) {
  return finderReviewRepository.refreshPendingDuplicates(sessionId, leadRepository.list())
}

export function resolveFinderReviewItem(
  sessionId: string,
  itemId: string,
  action: Exclude<FinderReviewAction, 'imported'>,
) {
  return workspaceTransaction(() => {
    finderReviewRepository.refreshPendingDuplicates(sessionId, leadRepository.list())
    return finderReviewRepository.resolveItem(sessionId, itemId, action)
  })
}

export type FinderReviewImportResult = {
  result: FinderSaveResult
  session: FinderReviewSession
}

/**
 * Lead, research, activity, managed follow-up, and queue state commit together.
 * Match prompts leave the review item pending until the user makes a final choice.
 */
export function importFinderReviewItem(
  sessionId: string,
  itemId: string,
  choice: FinderSaveChoice = {},
): FinderReviewImportResult {
  return workspaceTransaction(() => {
    const session = finderReviewRepository.refreshPendingDuplicates(sessionId, leadRepository.list())
    const item = session?.items.find((record) => record.id === itemId)
    if (!session || !item) throw new Error('The Finder review item is no longer available.')
    if (item.status !== 'pending') throw new Error('This Finder prospect has already been reviewed. Previous actions are preserved.')
    const result = saveFinderResult(item.prospect, choice)
    if (!('lead' in result)) return { result, session }
    leadRepository.recordActivity(result.lead.id, `Linked to Prospect Finder review session ${session.id}`)
    const linkedResult = {
      ...result,
      lead: leadRepository.list().find((lead) => lead.id === result.lead.id) ?? result.lead,
    }
    const updated = finderReviewRepository.resolveItem(sessionId, itemId, 'imported', {
      linkedLeadId: linkedResult.lead.id,
      importOutcome: result.status,
    })
    return { result: linkedResult, session: refreshFinderReviewDuplicates(updated, leadRepository.list()) }
  })
}
