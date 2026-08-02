import type { Task, TaskDraft } from './task.types'
const STORAGE_KEY = 'insight-os.tasks.v1'
type Store = { version: 1; tasks: Task[] }
export class TaskStorageError extends Error {}
function read(): Store {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    if (!value) return { version: 1, tasks: [] }
    const store = JSON.parse(value) as Store
    if (store.version !== 1 || !Array.isArray(store.tasks)) throw new Error()
    return store
  } catch { throw new TaskStorageError('Tasks could not be read from browser storage.') }
}
function write(store: Store) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)) } catch { throw new TaskStorageError('Tasks could not be saved.') } }
function id() { return crypto.randomUUID?.() ?? `task-${Date.now()}-${Math.random()}` }
export const taskRepository = {
  list: () => read().tasks,
  create(draft: TaskDraft) { const store = read(); const now = new Date().toISOString(); const task: Task = { ...draft, id: id(), createdAt: now, updatedAt: now }; write({ ...store, tasks: [task, ...store.tasks] }); return task },
  update(taskId: string, draft: TaskDraft) { const store = read(); const old = store.tasks.find((task) => task.id === taskId); if (!old) throw new TaskStorageError('Task not found.'); const task: Task = { ...draft, id: taskId, createdAt: old.createdAt, updatedAt: new Date().toISOString() }; write({ ...store, tasks: store.tasks.map((item) => item.id === taskId ? task : item) }); return task },
  remove(taskId: string) { const store = read(); write({ ...store, tasks: store.tasks.filter((task) => task.id !== taskId) }) },
}
