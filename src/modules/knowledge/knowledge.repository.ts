import { starterKnowledgeEntries } from './knowledge.seed'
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
    const storedValue = window.localStorage.getItem(STORAGE_KEY)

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
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(library))
  } catch {
    throw new KnowledgeStorageError(
      'The knowledge library could not be saved. Check that browser storage is available and has free space.',
    )
  }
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
