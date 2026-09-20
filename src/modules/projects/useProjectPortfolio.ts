import { useEffect, useMemo, useState } from 'react'
import { activityService } from '../../shared/activity/activity.service'
import { commitWorkspaceMutation } from '../../shared/cloud/workspaceCoordinator'
import {
  ProjectStorageError,
  projectRepository,
} from './project.repository'
import {
  projectPriorityLabels,
  projectStatusLabels,
  projectStatuses,
  projectTypeLabels,
  type Project,
  type ProjectDraft,
  type ProjectStatus,
  type ProjectType,
} from './project.types'

type StatusFilter = ProjectStatus | 'all'
type TypeFilter = ProjectType | 'all'

export function filterProjects(
  projects: Project[],
  query: string,
  statusFilter: StatusFilter,
  typeFilter: TypeFilter,
) {
  const normalizedQuery = query.trim().toLowerCase()

  return projects.filter((project) => {
    const searchableText = [
      project.name,
      project.description,
      project.owner,
      project.clientOrOrganization,
      project.notes,
      ...project.tags,
      project.type,
      projectTypeLabels[project.type],
      project.status,
      projectStatusLabels[project.status],
      project.priority,
      projectPriorityLabels[project.priority],
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()

    const matchesQuery =
      normalizedQuery === '' || searchableText.includes(normalizedQuery)
    const matchesStatus =
      statusFilter === 'all' || project.status === statusFilter
    const matchesType = typeFilter === 'all' || project.type === typeFilter

    return matchesQuery && matchesStatus && matchesType
  })
}

export function getProjectStatusTotals(projects: Project[]) {
  return projectStatuses.reduce<Record<ProjectStatus, number>>(
    (totals, status) => {
      totals[status] = projects.filter(
        (project) => project.status === status,
      ).length
      return totals
    },
    {
      planned: 0,
      active: 0,
      'on-hold': 0,
      completed: 0,
      cancelled: 0,
    },
  )
}

export function useProjectPortfolio() {
  const [projects, setProjects] = useState<Project[]>([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [storageError, setStorageError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => { const refresh=()=>{ try { setProjects(projectRepository.list()); setStorageError(null) } catch(e) { setStorageError(e instanceof Error?e.message:'Workspace data unavailable.') } }; window.addEventListener('insight-workspace-changed',refresh); window.addEventListener('storage',refresh); return ()=>{window.removeEventListener('insight-workspace-changed',refresh);window.removeEventListener('storage',refresh)} }, [])
  useEffect(() => {
    try {
      setProjects(projectRepository.list())
    } catch (error) {
      setStorageError(
        error instanceof ProjectStorageError
          ? error.message
          : 'The project portfolio could not be loaded.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  const filteredProjects = useMemo(
    () => filterProjects(projects, query, statusFilter, typeFilter),
    [projects, query, statusFilter, typeFilter],
  )
  const statusTotals = useMemo(
    () => getProjectStatusTotals(projects),
    [projects],
  )

  async function addProject(draft: ProjectDraft) {
    let newProject: Project

    try {
      newProject = await commitWorkspaceMutation(() => {
        const created = projectRepository.create(draft)
        activityService.recordProjectCreated({
          entityId: created.id,
          title: created.name,
          description: `${projectTypeLabels[created.type]} · ${projectStatusLabels[created.status]} · ${projectPriorityLabels[created.priority]}`,
          metadata: { type: created.type, status: created.status, priority: created.priority },
        })
        return created
      }, { kind: 'project.create' })
      setProjects((currentProjects) => [newProject, ...currentProjects])
      setStorageError(null)
    } catch (error) {
      setStorageError(
        error instanceof ProjectStorageError
          ? error.message
          : 'The project could not be saved.',
      )
      return false
    }

    return true
  }

  async function updateProject(id: string, draft: ProjectDraft) {
    try {
      const updated = await commitWorkspaceMutation(() => {
        const saved = projectRepository.update(id, draft)
        activityService.recordGeneric({ eventType: 'project.updated', module: 'projects', action: 'updated', entityId: id, title: saved.name })
        return saved
      }, { kind: 'project.update', recordId: id })
      setProjects((current) => current.map((project) => project.id === id ? updated : project))
      return true
    } catch (error) {
      setStorageError(error instanceof ProjectStorageError ? error.message : 'The project could not be updated.')
      return false
    }
  }

  async function deleteProject(id: string) {
    try {
      const project = projects.find((item) => item.id === id)
      await commitWorkspaceMutation(() => {
        projectRepository.remove(id)
        if (project) activityService.recordGeneric({ eventType: 'project.deleted', module: 'projects', action: 'deleted', entityId: id, title: project.name })
      }, { kind: 'project.archive', recordId: id })
      setProjects((current) => current.filter((item) => item.id !== id))
      return true
    } catch (error) {
      setStorageError(error instanceof ProjectStorageError ? error.message : 'The project could not be deleted.')
      return false
    }
  }

  return {
    projects,
    filteredProjects,
    statusTotals,
    query,
    statusFilter,
    typeFilter,
    storageError,
    isLoading,
    setQuery,
    setStatusFilter,
    setTypeFilter,
    addProject,
    updateProject,
    deleteProject,
  }
}
