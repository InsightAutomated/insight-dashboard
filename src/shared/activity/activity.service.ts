import { activityRepository } from './activity.repository'
import type {
  ActivityEventDraft,
  ActivityMetadataValue,
} from './activity.types'

type CreationEventInput = {
  entityId: string
  title: string
  description?: string
  metadata?: Record<string, ActivityMetadataValue>
}

type ActivityListener = () => void

const listeners = new Set<ActivityListener>()

function recordEvent(draft: ActivityEventDraft) {
  try {
    const result = activityRepository.append(draft)

    if (result.created) {
      listeners.forEach((listener) => {
        try {
          listener()
        } catch {
          // A subscriber cannot change whether the activity was recorded.
        }
      })
    }

    return result.created
  } catch {
    return false
  }
}

export const activityService = {
  recordKnowledgeEntryCreated(input: CreationEventInput) {
    return recordEvent({
      eventType: 'knowledge.entry.created',
      module: 'knowledge',
      action: 'created',
      ...input,
    })
  },

  recordLeadCreated(input: CreationEventInput) {
    return recordEvent({
      eventType: 'lead.created',
      module: 'leads',
      action: 'created',
      ...input,
    })
  },

  recordLeadUpdated(input: CreationEventInput) {
    return recordEvent({ eventType: 'lead.updated', module: 'leads', action: 'updated', ...input })
  },

  recordLeadDeleted(input: CreationEventInput) {
    return recordEvent({ eventType: 'lead.deleted', module: 'leads', action: 'deleted', ...input })
  },

  recordLeadConverted(input: CreationEventInput) {
    return recordEvent({ eventType: 'lead.converted', module: 'leads', action: 'converted', ...input })
  },

  recordProjectCreated(input: CreationEventInput) {
    return recordEvent({
      eventType: 'project.created',
      module: 'projects',
      action: 'created',
      ...input,
    })
  },

  recordClientCreated(input: CreationEventInput) {
    return recordEvent({
      eventType: 'client.created',
      module: 'clients',
      action: 'created',
      ...input,
    })
  },

  recordProposalCreated(input: CreationEventInput) {
    return recordEvent({
      eventType: 'proposal.created',
      module: 'proposals',
      action: 'created',
      ...input,
    })
  },

  recordGeneric(draft: ActivityEventDraft) {
    return recordEvent(draft)
  },

  subscribe(listener: ActivityListener) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}
