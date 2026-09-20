import { activityRepository } from '../activity/activity.repository'
import type { GlobalSearchRecord } from './globalSearch.types'

export function createActivitySearchRecords(): GlobalSearchRecord[] {
  return activityRepository.listNewest(100).map((event) => ({ id: `activity:${event.id}`, module: event.module, resultType: 'activity-event', entityId: event.entityId || event.id, title: event.title, context: event.description || `${event.action} activity`, updatedAt: event.occurredAt, titleSearchText: event.title.toLowerCase(), searchableText: [event.title, event.description, event.action, event.module].filter(Boolean).join(' ').toLowerCase() }))
}
export function createConversationSearchRecords(): GlobalSearchRecord[] {
  try {
    const items = JSON.parse(localStorage.getItem('insight-os.routed-conversation.v1') || '[]')
    if (!Array.isArray(items)) return []
    const now = new Date().toISOString()
    return items.map((item, index) => ({ id: `conversation:${index}`, module: 'assistant', resultType: 'conversation-message', entityId: String(index), title: item.role === 'user' ? String(item.content).slice(0, 90) : `Assistant · ${item.metadata?.worker?.label || 'Response'}`, context: String(item.content).slice(0, 240), updatedAt: now, titleSearchText: String(item.content).toLowerCase(), searchableText: [item.content, item.metadata?.worker?.label, item.metadata?.provider].filter(Boolean).join(' ').toLowerCase() }))
  } catch { return [] }
}
