import type { RawFinderResult } from './finder.contract'
import type { FinderDuplicateStatus } from './finder.duplicates'
import type { FinderInputFormat } from './finder.import'

export const finderReviewItemStatuses = [
  'pending',
  'imported',
  'skipped',
  'flagged_duplicate',
] as const

export type FinderReviewItemStatus = (typeof finderReviewItemStatuses)[number]
export type FinderReviewAction = Exclude<FinderReviewItemStatus, 'pending'>
export type FinderReviewSessionStatus = 'in_progress' | 'completed'

export type FinderDuplicateSnapshot = {
  status: FinderDuplicateStatus
  analyzedAt: string
  matches: Array<{
    leadId: string
    companyName: string
    status: Exclude<FinderDuplicateStatus, 'UNIQUE'>
    reasons: string[]
  }>
}

export type FinderReviewItem = {
  id: string
  finderResultId: string
  prospect: RawFinderResult
  sourceFormat: FinderInputFormat
  sourceLabel: 'Current Finder V1' | 'Legacy Finder JSON' | 'Historical human-readable report'
  normalizedFromHistorical: boolean
  transformedFields: string[]
  historicalContext?: { estimatedInsightValue?: string }
  status: FinderReviewItemStatus
  reviewAction?: FinderReviewAction
  reviewedAt?: string
  linkedLeadId?: string
  importOutcome?: 'saved' | 'updated' | 'already-saved'
  initialDuplicateAnalysis: FinderDuplicateSnapshot
  currentDuplicateAnalysis: FinderDuplicateSnapshot
}

export type FinderReviewSession = {
  id: string
  createdAt: string
  updatedAt: string
  sourceType: 'prospect-finder'
  sourceLabel: string
  discoveredDate: string
  originalFormat: FinderInputFormat
  fingerprint: string
  totalCount: number
  pendingCount: number
  importedCount: number
  skippedCount: number
  duplicateFlaggedCount: number
  completedAt?: string
  status: FinderReviewSessionStatus
  sourceMetadata?: { normalizationMessage?: string }
  items: FinderReviewItem[]
}

export type FinderDailySummary = {
  date: string
  sessionCount: number
  totalCount: number
  pendingCount: number
  importedCount: number
  skippedCount: number
  duplicateFlaggedCount: number
  complete: boolean
}

