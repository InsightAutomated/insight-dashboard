import { workspaceStorage, WorkspaceBusyError } from '../../shared/workspaceStorage'
import { starterKnowledgeEntries } from './knowledge.seed'
import { knowledgeSourceKinds, processingStatuses } from './knowledge.types'
import type {
  KnowledgeEntry,
  KnowledgeEntryDraft,
} from './knowledge.types'

const STORAGE_KEY = 'insight-os.knowledge-library.v1'
const STORAGE_VERSION = 1

type StoredKnowledgeLibrary = {
  version: typeof STORAGE_VERSION
  initializedAt: string
  entries: KnowledgeEntry[]
}

export class KnowledgeStorageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'KnowledgeStorageError'
  }
}

function createId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }

  return `knowledge-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function readStoredLibrary(): StoredKnowledgeLibrary | null {
  try {
    const storedValue = workspaceStorage.getItem(STORAGE_KEY)

    if (storedValue === null) {
      return null
    }

    const library = JSON.parse(storedValue) as StoredKnowledgeLibrary

    if (
      library.version !== STORAGE_VERSION ||
      !Array.isArray(library.entries) ||
      typeof library.initializedAt !== 'string'
    ) {
      throw new Error('The saved library has an unsupported format.')
    }

    return library
  } catch (error) {
    if (error instanceof WorkspaceBusyError) throw error
    if (error instanceof KnowledgeStorageError) {
      throw error
    }

    throw new KnowledgeStorageError(
      'The saved knowledge library could not be read. Your browser storage may be unavailable or corrupted.',
    )
  }
}

function writeStoredLibrary(library: StoredKnowledgeLibrary) {
  try {
    workspaceStorage.setItem(STORAGE_KEY, JSON.stringify(library))
  } catch {
    throw new KnowledgeStorageError(
      'The knowledge library could not be saved. Check that browser storage is available and has free space.',
    )
  }
}

function validateEntry(draft: KnowledgeEntryDraft) {
  if (draft.content.title.trim().length < 2 || draft.content.summary.trim().length < 2 || !Array.isArray(draft.content.tags) || !knowledgeSourceKinds.includes(draft.provenance.kind) || !processingStatuses.includes(draft.processingStatus)) throw new KnowledgeStorageError('Enter a knowledge title, summary, source, status, and tags.')
  if (draft.provenance.sourceUrl && !/^https?:\/\//i.test(draft.provenance.sourceUrl)) throw new KnowledgeStorageError('Knowledge source links must use http or https.')
  if (draft.provenance.capturedAt && Number.isNaN(Date.parse(draft.provenance.capturedAt))) throw new KnowledgeStorageError('Enter a valid knowledge capture date.')
}

function initializeLibrary(): StoredKnowledgeLibrary {
  const initializedAt = new Date().toISOString()
  const library: StoredKnowledgeLibrary = {
    version: STORAGE_VERSION,
    initializedAt,
    entries: starterKnowledgeEntries.map((entry) => ({
      ...entry,
      content: { ...entry.content, tags: [...entry.content.tags] },
      provenance: { ...entry.provenance },
      processing: { ...entry.processing },
    })),
  }

  writeStoredLibrary(library)
  return library
}

export const knowledgeRepository = {
  list(): KnowledgeEntry[] {
    const library = readStoredLibrary() ?? initializeLibrary()
    return library.entries
  },

  create(draft: KnowledgeEntryDraft): KnowledgeEntry {
    validateEntry(draft)
    const library = readStoredLibrary() ?? initializeLibrary()
    const now = new Date().toISOString()
    const entry: KnowledgeEntry = {
      id: createId(),
      content: draft.content,
      provenance: {
        ...draft.provenance,
        capturedAt: draft.provenance.capturedAt ?? now,
      },
      processing: { status: draft.processingStatus },
      recordOrigin: 'user',
      createdAt: now,
      updatedAt: now,
    }

    writeStoredLibrary({
      ...library,
      entries: [entry, ...library.entries],
    })

    return entry
  },
}
