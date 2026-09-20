import { workspaceStorage, workspaceTransaction, WorkspaceBusyError } from '../../shared/workspaceStorage'
import { leadRepository } from '../leads/lead.repository'
import { validDate } from '../leads/lead.rules'
import { taskStatuses, taskRelatedTypes, taskPriorities, type Task, type TaskDraft } from './task.types'
const KEY = 'insight-os.tasks.v1'
type Store = { version: 1; tasks: Task[] }
export class TaskStorageError extends Error {}
function read(): Store { try { const raw = workspaceStorage.getItem(KEY); if (!raw) return { version: 1, tasks: [] }; const data = JSON.parse(raw) as Store; if (data.version !== 1 || !Array.isArray(data.tasks)) throw new Error(); return data } catch (error) { if (error instanceof WorkspaceBusyError) throw error; throw new TaskStorageError('Tasks could not be read from browser storage.') } }
function write(store: Store) { workspaceStorage.setItem(KEY, JSON.stringify(store)) }
function relatedRecordExists(key: string, collection: string, id: string) {
  try {
    const store = JSON.parse(workspaceStorage.getItem(key) || '{}') as Record<string, unknown>
    return Array.isArray(store[collection]) && (store[collection] as Array<{id?:string}>).some(record=>record.id===id)
  } catch { return false }
}
function validate(draft: TaskDraft) {
  if (!draft.title.trim() || !validDate(draft.dueDate) || !taskStatuses.includes(draft.status) || !taskPriorities.includes(draft.priority) || !taskRelatedTypes.includes(draft.relatedType)) throw new TaskStorageError('Enter a title, valid status, priority, relationship, and date.')
  if (draft.managedLeadId && (draft.relatedType!=='lead'||draft.managedLeadId!==draft.relatedId)) throw new TaskStorageError('Invalid managed follow-up relationship.')
  if (draft.relatedType !== 'none' && !draft.relatedId) throw new TaskStorageError('Select a related record.')
  if (draft.relatedType === 'none' && draft.relatedId) throw new TaskStorageError('Clear the related record or choose its relationship type.')
  if (draft.relatedType === 'lead' && !leadRepository.list().some(l=>l.id===draft.relatedId)) throw new TaskStorageError('The related prospect no longer exists.')
  if (draft.relatedType === 'client' && !relatedRecordExists('insight-os.client-directory.v1','clients',draft.relatedId!)) throw new TaskStorageError('The related client no longer exists.')
  if (draft.relatedType === 'project' && !relatedRecordExists('insight-os.project-portfolio.v1','projects',draft.relatedId!)) throw new TaskStorageError('The related project no longer exists.')
  if (draft.relatedType === 'proposal' && !relatedRecordExists('insight-os.proposal-library.v1','proposals',draft.relatedId!)) throw new TaskStorageError('The related proposal no longer exists.')
}
function syncManagedTask(task: Task, old: Task) {
  if ((!old.managedLeadId && old.notes !== `managed-follow-up:${old.relatedId}`) || old.relatedType !== 'lead') return
  if (task.relatedId !== old.relatedId || task.relatedType !== 'lead') throw new TaskStorageError('Managed follow-ups must stay linked to their prospect.')
  const lead = leadRepository.list().find(l=>l.id===task.relatedId)
  if (!lead) return
  if (task.status !== old.status && ['completed','cancelled'].includes(task.status) && lead.pipeline.nextFollowUpDate === old.dueDate) {
    leadRepository.update(lead.id,{...lead,pipeline:{...lead.pipeline,nextFollowUpDate:undefined,nextAction:'Choose the next action and follow-up date'}},`Follow-up ${task.status}`)
  } else if (!['completed','cancelled'].includes(task.status) && (task.dueDate !== lead.pipeline.nextFollowUpDate || task.title !== lead.pipeline.nextAction)) {
    leadRepository.update(lead.id,{...lead,pipeline:{...lead.pipeline,nextFollowUpDate:task.dueDate,nextAction:task.title}},'Follow-up updated from Tasks')
  }
}
function log(task: Task, action: string) { if (task.relatedType === 'lead' && task.relatedId) leadRepository.recordActivity(task.relatedId, `Task ${action}: ${task.title} (${task.status})`) }
export const taskRepository = {
  list: () => read().tasks,
  create(draft: TaskDraft): Task { return workspaceTransaction(() => { validate(draft); const store = read(), now = new Date().toISOString(); const task = { ...draft, id: crypto.randomUUID(), createdAt: now, updatedAt: now }; write({ ...store, tasks: [task,...store.tasks] }); log(task,'created'); return task }) },
  update(id: string, draft: TaskDraft): Task { return workspaceTransaction(() => { validate(draft); const store = read(), old = store.tasks.find(t=>t.id===id); if (!old) throw new TaskStorageError('Task not found.'); const task = { ...draft, managedLeadId:old.managedLeadId || (old.notes===`managed-follow-up:${old.relatedId}` ? old.relatedId : undefined), notes:draft.notes?.startsWith('managed-follow-up:')?undefined:draft.notes, id, createdAt: old.createdAt, updatedAt: new Date().toISOString() }; write({ ...store, tasks: store.tasks.map(t=>t.id===id ? task : t) }); log(task,'updated'); if (!['won','lost'].includes(leadRepository.list().find(l=>l.id===task.relatedId)?.pipeline.stage ?? '')) syncManagedTask(task,old); return task }) },
  remove(id: string) { return workspaceTransaction(() => {
    const store = read(), task = store.tasks.find(t=>t.id===id)
    if (!task) return
    const managed = task.relatedType === 'lead' && (task.managedLeadId === task.relatedId || task.notes === `managed-follow-up:${task.relatedId}`)
    if (managed) {
      const lead = leadRepository.list().find(l=>l.id===task.relatedId)
      if (lead && lead.pipeline.nextFollowUpDate === task.dueDate) leadRepository.update(lead.id, { ...lead, pipeline: { ...lead.pipeline, nextFollowUpDate: undefined, nextAction: 'Choose the next action and follow-up date' } }, 'Managed follow-up task deleted; next action required')
    } else log(task,'deleted')
    write({ ...store, tasks: store.tasks.filter(t=>t.id!==id) })
  }) },
}
