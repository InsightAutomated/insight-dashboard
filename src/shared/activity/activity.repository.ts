import { workspaceStorage, WorkspaceBusyError } from '../workspaceStorage'
import type {
  ActivityEvent,
  ActivityEventDraft,
} from './activity.types'

const STORAGE_KEY = 'insight-os.activity-timeline.v1'
const STORAGE_VERSION = 1

type StoredActivityTimeline = {
  version: typeof STORAGE_VERSION
  initializedAt: string
  events: ActivityEvent[]
}

export type ActivityAppendResult = {
  event: ActivityEvent
  created: boolean
}

export class ActivityStorageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ActivityStorageError'
  }
}

function createId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }

  return `activity-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function readStoredTimeline(): StoredActivityTimeline | null {
  try {
    const storedValue = workspaceStorage.getItem(STORAGE_KEY)

    if (storedValue === null) {
      return null
    }

    const timeline = JSON.parse(storedValue) as StoredActivityTimeline

    if (
      timeline.version !== STORAGE_VERSION ||
      !Array.isArray(timeline.events) ||
      typeof timeline.initializedAt !== 'string'
    ) {
      throw new Error('The saved activity timeline has an unsupported format.')
    }

    return timeline
  } catch (error) {
    if (error instanceof WorkspaceBusyError) throw error
    if (error instanceof ActivityStorageError) {
      throw error
    }

    throw new ActivityStorageError(
      'Recent activity could not be loaded from browser storage.',
    )
  }
}

function writeStoredTimeline(timeline: StoredActivityTimeline) {
  try {
    workspaceStorage.setItem(STORAGE_KEY, JSON.stringify(timeline))
  } catch {
    throw new ActivityStorageError(
      'Recent activity could not be saved to browser storage.',
    )
  }
}

function initializeTimeline(): StoredActivityTimeline {
  const timeline: StoredActivityTimeline = {
    version: STORAGE_VERSION,
    initializedAt: new Date().toISOString(),
    events: [],
  }

  writeStoredTimeline(timeline)
  return timeline
}

export const activityRepository = {
  listNewest(limit = 10): ActivityEvent[] {
    const timeline = readStoredTimeline() ?? initializeTimeline()

    return [...timeline.events]
      .sort(
        (first, second) =>
          new Date(second.occurredAt).getTime() -
          new Date(first.occurredAt).getTime(),
      )
      .slice(0, Math.max(0, limit))
  },

  append(draft: ActivityEventDraft): ActivityAppendResult {
    const timeline = readStoredTimeline() ?? initializeTimeline()

    if (draft.entityId && (draft.action === 'created' || draft.action === 'converted')) {
      const duplicate = timeline.events.find(
        (event) =>
          event.eventType === draft.eventType &&
          event.entityId === draft.entityId,
      )

      if (duplicate) {
        return { event: duplicate, created: false }
      }
    }

    const event: ActivityEvent = {
      ...draft,
      id: createId(),
      occurredAt: draft.occurredAt ?? new Date().toISOString(),
    }

    writeStoredTimeline({
      ...timeline,
      events: [event, ...timeline.events],
    })

    return { event, created: true }
  },
}
