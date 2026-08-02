import { starterProjects } from './project.seed'
import type { Project, ProjectDraft } from './project.types'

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
    const storedValue = window.localStorage.getItem(STORAGE_KEY)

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
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(portfolio))
  } catch {
    throw new ProjectStorageError(
      'The project portfolio could not be saved. Check that browser storage is available and has free space.',
    )
  }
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
    const portfolio = readStoredPortfolio() ?? initializePortfolio()
    const existing = portfolio.projects.find((project) => project.id === id)
    if (!existing) throw new ProjectStorageError('The project could not be found.')
    const updated: Project = { ...draft, id, recordOrigin: existing.recordOrigin, createdAt: existing.createdAt, updatedAt: new Date().toISOString() }
    writeStoredPortfolio({ ...portfolio, projects: portfolio.projects.map((project) => project.id === id ? updated : project) })
    return updated
  },

  remove(id: string) {
    const portfolio = readStoredPortfolio() ?? initializePortfolio()
    writeStoredPortfolio({ ...portfolio, projects: portfolio.projects.filter((project) => project.id !== id) })
  },
}
