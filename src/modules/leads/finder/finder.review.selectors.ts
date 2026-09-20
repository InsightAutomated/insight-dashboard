import { localDate } from '../lead.rules'
import type {
  FinderDailySummary,
  FinderReviewItem,
  FinderReviewItemStatus,
  FinderReviewSession,
} from './finder.review.types'

export type FinderSessionDateGroup = {
  key: 'today' | 'yesterday' | 'previous-seven-days' | 'older'
  label: 'Today' | 'Yesterday' | 'Previous 7 days' | 'Older'
  sessions: FinderReviewSession[]
}

function addDays(date: Date, days: number) {
  const value = new Date(date)
  value.setDate(value.getDate() + days)
  return localDate(value)
}

export function finderSessionDate(session: FinderReviewSession) {
  return localDate(new Date(session.createdAt))
}

export function getFinderDailySummary(
  sessions: readonly FinderReviewSession[],
  date = localDate(),
): FinderDailySummary {
  const matching = sessions.filter((session) => finderSessionDate(session) === date)
  const totalCount = matching.reduce((sum, session) => sum + session.totalCount, 0)
  const pendingCount = matching.reduce((sum, session) => sum + session.pendingCount, 0)
  return {
    date,
    sessionCount: matching.length,
    totalCount,
    pendingCount,
    importedCount: matching.reduce((sum, session) => sum + session.importedCount, 0),
    skippedCount: matching.reduce((sum, session) => sum + session.skippedCount, 0),
    duplicateFlaggedCount: matching.reduce((sum, session) => sum + session.duplicateFlaggedCount, 0),
    complete: matching.length > 0 && pendingCount === 0,
  }
}

export function groupFinderSessions(
  sessions: readonly FinderReviewSession[],
  now = new Date(),
): FinderSessionDateGroup[] {
  const today = localDate(now)
  const yesterday = addDays(now, -1)
  const sevenDaysAgo = addDays(now, -7)
  const groups: FinderSessionDateGroup[] = [
    { key: 'today', label: 'Today', sessions: [] },
    { key: 'yesterday', label: 'Yesterday', sessions: [] },
    { key: 'previous-seven-days', label: 'Previous 7 days', sessions: [] },
    { key: 'older', label: 'Older', sessions: [] },
  ]
  for (const session of [...sessions].sort((left, right) => right.createdAt.localeCompare(left.createdAt))) {
    const date = finderSessionDate(session)
    if (date === today) groups[0].sessions.push(session)
    else if (date === yesterday) groups[1].sessions.push(session)
    else if (date >= sevenDaysAgo && date < yesterday) groups[2].sessions.push(session)
    else groups[3].sessions.push(session)
  }
  return groups.filter((group) => group.sessions.length > 0)
}

export function filterFinderReviewItems(
  items: readonly FinderReviewItem[],
  filter: FinderReviewItemStatus | 'all',
) {
  return filter === 'all' ? [...items] : items.filter((item) => item.status === filter)
}

