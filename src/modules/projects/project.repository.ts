import { workspaceStorage, WorkspaceBusyError } from '../../shared/workspaceStorage'
import { starterProjects } from './project.seed'
import { projectPriorities, projectStatuses, projectTypes, type Project, type ProjectDraft } from './project.types'
import { validDate } from '../leads/lead.rules'

const STORAGE_KEY = 'insight-os.project-portfolio.v1'
const STORAGE_VERSION = 1

type StoredProjectPortfolio = {
  version: typeof STORAGE_VERSION
  initializedAt: string
  projects: Project[]
}

export class ProjectStorageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProjectStorageError'
  }
}

function createId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }

  return `project-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function readStoredPortfolio(): StoredProjectPortfolio | null {
  try {
    const storedValue = workspaceStorage.getItem(STORAGE_KEY)

    if (storedValue === null) {
      return null
    }

    const portfolio = JSON.parse(storedValue) as StoredProjectPortfolio

    if (
      portfolio.version !== STORAGE_VERSION ||
      !Array.isArray(portfolio.projects) ||
      typeof portfolio.initializedAt !== 'string'
    ) {
      throw new Error('The saved project portfolio has an unsupported format.')
    }

    return portfolio
  } catch (error) {
    if (error instanceof WorkspaceBusyError) throw error
    if (error instanceof ProjectStorageError) {
      throw error
    }

    throw new ProjectStorageError(
      'The saved project portfolio could not be read. Your browser storage may be unavailable or corrupted.',
    )
  }
}

function writeStoredPortfolio(portfolio: StoredProjectPortfolio) {
  try {
    workspaceStorage.setItem(STORAGE_KEY, JSON.stringify(portfolio))
  } catch {
    throw new ProjectStorageError(
      'The project portfolio could not be saved. Check that browser storage is available and has free space.',
    )
  }
}

function validateProject(draft: ProjectDraft) {
  if (!draft.name.trim() || draft.name.trim().length < 2 || !draft.description.trim() || !draft.owner.trim() || !projectTypes.includes(draft.type) || !projectStatuses.includes(draft.status) || !projectPriorities.includes(draft.priority) || !Array.isArray(draft.tags)) throw new ProjectStorageError('Enter a project name, description, owner, type, status, priority, and tags.')
  if (!validDate(draft.schedule.startDate) || !validDate(draft.schedule.targetDate) || (draft.schedule.targetDate && draft.schedule.targetDate < draft.schedule.startDate)) throw new ProjectStorageError('Enter valid project dates in chronological order.')
  if (draft.valueCents !== undefined && (!Number.isSafeInteger(draft.valueCents) || draft.valueCents < 0)) throw new ProjectStorageError('Project value must be a safe nonnegative amount in cents.')
}

function initializePortfolio(): StoredProjectPortfolio {
  const portfolio: StoredProjectPortfolio = {
    version: STORAGE_VERSION,
    initializedAt: new Date().toISOString(),
    projects: starterProjects.map((project) => ({
      ...project,
      schedule: { ...project.schedule },
      tags: [...project.tags],
    })),
  }

  writeStoredPortfolio(portfolio)
  return portfolio
}

export const projectRepository = {
  list(): Project[] {
    const portfolio = readStoredPortfolio() ?? initializePortfolio()
    return portfolio.projects
  },

  create(draft: ProjectDraft): Project {
    validateProject(draft)
    const portfolio = readStoredPortfolio() ?? initializePortfolio()
    const now = new Date().toISOString()
    const project: Project = {
      ...draft,
      id: createId(),
      recordOrigin: 'user',
      createdAt: now,
      updatedAt: now,
    }

    writeStoredPortfolio({
      ...portfolio,
      projects: [project, ...portfolio.projects],
    })

    return project
  },

  update(id: string, draft: ProjectDraft): Project {
    validateProject(draft)
    const portfolio = readStoredPortfolio() ?? initializePortfolio()
    const existing = portfolio.projects.find((project) => project.id === id)
    if (!existing) throw new ProjectStorageError('The project could not be found.')
    const updated: Project = { ...draft, id, recordOrigin: existing.recordOrigin, createdAt: existing.createdAt, updatedAt: new Date().toISOString() }
    writeStoredPortfolio({ ...portfolio, projects: portfolio.projects.map((project) => project.id === id ? updated : project) })
    return updated
  },

  remove(id: string) {
    const portfolio = readStoredPortfolio() ?? initializePortfolio()
    const leads=JSON.parse(workspaceStorage.getItem('insight-os.lead-pipeline.v1') || '{"leads":[]}').leads
    if(leads.some((lead:{revenue?:{projectId?:string}})=>lead.revenue?.projectId===id)) throw new ProjectStorageError('This project is linked to a won opportunity. Mark it cancelled or completed using Edit to preserve its history.')
    writeStoredPortfolio({ ...portfolio, projects: portfolio.projects.filter((project) => project.id !== id) })
  },
}
