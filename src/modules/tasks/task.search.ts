import type { GlobalSearchRecord } from '../../shared/search/globalSearch.types'
import type { Task } from './task.types'
export function createTaskSearchRecords(tasks: Task[]): GlobalSearchRecord[] { return tasks.map((task) => ({ id: `task:${task.id}`, module: 'tasks', resultType: 'task', entityId: task.id, title: task.title, context: task.relatedLabel ?? 'Task', updatedAt: task.updatedAt, titleSearchText: task.title.toLowerCase(), searchableText: [task.title, task.notes, task.relatedLabel].filter(Boolean).join(' ').toLowerCase() })) }
