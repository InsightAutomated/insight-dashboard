import { useEffect, useMemo, useState } from 'react'
import { activityService } from '../../shared/activity/activity.service'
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

  function addProject(draft: ProjectDraft) {
    let newProject: Project

    try {
      newProject = projectRepository.create(draft)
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

    activityService.recordProjectCreated({
      entityId: newProject.id,
      title: newProject.name,
      description: `${projectTypeLabels[newProject.type]} · ${projectStatusLabels[newProject.status]} · ${projectPriorityLabels[newProject.priority]}`,
      metadata: {
        type: newProject.type,
        status: newProject.status,
        priority: newProject.priority,
      },
    })

    return true
  }

  function updateProject(id: string, draft: ProjectDraft) {
    try {
      const updated = projectRepository.update(id, draft)
      setProjects((current) => current.map((project) => project.id === id ? updated : project))
      activityService.recordGeneric({ eventType: 'project.updated', module: 'projects', action: 'updated', entityId: id, title: updated.name })
      return true
    } catch (error) {
      setStorageError(error instanceof ProjectStorageError ? error.message : 'The project could not be updated.')
      return false
    }
  }

  function deleteProject(id: string) {
    try {
      const project = projects.find((item) => item.id === id)
      projectRepository.remove(id)
      setProjects((current) => current.filter((item) => item.id !== id))
      if (project) activityService.recordGeneric({ eventType: 'project.deleted', module: 'projects', action: 'deleted', entityId: id, title: project.name })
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
