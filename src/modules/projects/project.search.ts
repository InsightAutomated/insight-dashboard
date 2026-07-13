import type { GlobalSearchRecord } from '../../shared/search/globalSearch.types'
import {
  projectPriorityLabels,
  projectStatusLabels,
  projectTypeLabels,
  type Project,
} from './project.types'

export function createProjectSearchRecords(
  projects: Project[],
): GlobalSearchRecord[] {
  return projects.map((project) => {
    const typeLabel = projectTypeLabels[project.type]
    const statusLabel = projectStatusLabels[project.status]
    const priorityLabel = projectPriorityLabels[project.priority]
    const context = [
      typeLabel,
      statusLabel,
      priorityLabel,
      project.owner,
      project.clientOrOrganization,
    ]
      .filter(Boolean)
      .join(' · ')

    return {
      id: `projects:${project.id}`,
      entityId: project.id,
      module: 'projects',
      resultType: 'project',
      title: project.name,
      context,
      updatedAt: project.updatedAt,
      titleSearchText: project.name.toLowerCase(),
      searchableText: [
        project.name,
        project.description,
        project.owner,
        project.clientOrOrganization,
        project.notes,
        ...project.tags,
        project.type,
        typeLabel,
        project.status,
        statusLabel,
        project.priority,
        priorityLabel,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
    }
  })
}
