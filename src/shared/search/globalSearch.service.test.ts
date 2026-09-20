import { describe, expect, it } from 'vitest'
import { searchGlobalRecords } from './globalSearch.service'
import type { GlobalSearchRecord } from './globalSearch.types'

const record = (module: GlobalSearchRecord['module'], resultType: GlobalSearchRecord['resultType']): GlobalSearchRecord => ({ id: `${module}:1`, entityId: '1', module, resultType, title: `${module} match`, context: 'search target', updatedAt: '2026-09-11T12:00:00Z', titleSearchText: `${module} match`, searchableText: `${module} match search target` })

describe('global search result routing', () => {
  it('preserves task and research result modules', () => {
    const records = [record('tasks', 'task'), record('research', 'research-record')]
    expect(searchGlobalRecords(records, 'match').map((item) => item.module)).toEqual(['research', 'tasks'])
  })

  it('supports activity and conversation result types', () => {
    const activity = { ...record('leads', 'activity-event'), searchableText: 'follow-up activity' }
    const conversation = { ...record('assistant', 'conversation-message'), searchableText: 'conversation answer' }
    expect(searchGlobalRecords([activity, conversation], 'activity')[0].resultType).toBe('activity-event')
    expect(searchGlobalRecords([activity, conversation], 'conversation')[0].module).toBe('assistant')
  })
})
