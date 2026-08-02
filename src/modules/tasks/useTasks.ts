import { useEffect, useMemo, useState } from 'react'
import { activityService } from '../../shared/activity/activity.service'
import { taskRepository, TaskStorageError } from './task.repository'
import type { Task, TaskDraft, TaskPriority, TaskStatus } from './task.types'
export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]); const [query, setQuery] = useState(''); const [status, setStatus] = useState<TaskStatus | 'all'>('all'); const [priority, setPriority] = useState<TaskPriority | 'all'>('all'); const [error, setError] = useState<string | null>(null)
  useEffect(() => { try { setTasks(taskRepository.list()) } catch (e) { setError(e instanceof TaskStorageError ? e.message : 'Tasks could not be loaded.') } }, [])
  const filteredTasks = useMemo(() => tasks.filter((task) => (!query.trim() || [task.title, task.notes, task.relatedLabel].join(' ').toLowerCase().includes(query.toLowerCase())) && (status === 'all' || task.status === status) && (priority === 'all' || task.priority === priority)).sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999')), [tasks, query, status, priority])
  function createTask(draft: TaskDraft) { try { const task = taskRepository.create(draft); setTasks((all) => [task, ...all]); activityService.recordGeneric({ eventType: 'task.created', module: 'tasks', action: 'created', entityId: task.id, title: task.title }); return true } catch (e) { setError(e instanceof Error ? e.message : 'Task could not be saved.'); return false } }
  function updateTask(id: string, draft: TaskDraft) { try { const task = taskRepository.update(id, draft); setTasks((all) => all.map((item) => item.id === id ? task : item)); if (task.status === 'completed') activityService.recordGeneric({ eventType: 'task.completed', module: 'tasks', action: 'completed', entityId: id, title: task.title }); return true } catch (e) { setError(e instanceof Error ? e.message : 'Task could not be updated.'); return false } }
  function deleteTask(id: string) { try { taskRepository.remove(id); setTasks((all) => all.filter((task) => task.id !== id)); return true } catch { setError('Task could not be deleted.'); return false } }
  return { tasks, filteredTasks, query, status, priority, error, setQuery, setStatus, setPriority, createTask, updateTask, deleteTask }
}
