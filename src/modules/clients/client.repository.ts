import type { Client, ClientDraft } from './client.types'

const STORAGE_KEY = 'insight-os.client-directory.v1'
const STORAGE_VERSION = 1

type StoredClientDirectory = {
  version: typeof STORAGE_VERSION
  initializedAt: string
  clients: Client[]
}

export class ClientStorageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ClientStorageError'
  }
}

function createId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }

  return `client-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function readStoredDirectory(): StoredClientDirectory | null {
  try {
    const storedValue = window.localStorage.getItem(STORAGE_KEY)

    if (storedValue === null) {
      return null
    }

    const directory = JSON.parse(storedValue) as StoredClientDirectory

    if (
      directory.version !== STORAGE_VERSION ||
      typeof directory.initializedAt !== 'string' ||
      !Array.isArray(directory.clients)
    ) {
      throw new Error('The saved client directory has an unsupported format.')
    }

    return directory
  } catch {
    throw new ClientStorageError(
      'The saved client directory could not be read. Your browser storage may be unavailable or corrupted.',
    )
  }
}

function writeStoredDirectory(directory: StoredClientDirectory) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(directory))
  } catch {
    throw new ClientStorageError(
      'The client directory could not be saved. Check that browser storage is available and has free space.',
    )
  }
}

function initializeDirectory(): StoredClientDirectory {
  const directory: StoredClientDirectory = {
    version: STORAGE_VERSION,
    initializedAt: new Date().toISOString(),
    clients: [],
  }

  writeStoredDirectory(directory)
  return directory
}

export const clientRepository = {
  list(): Client[] {
    return (readStoredDirectory() ?? initializeDirectory()).clients
  },

  create(draft: ClientDraft): Client {
    const directory = readStoredDirectory() ?? initializeDirectory()
    const now = new Date().toISOString()
    const client: Client = {
      ...draft,
      id: createId(),
      provenance: {
        kind: 'manual',
        capturedAt: draft.provenance?.capturedAt ?? now,
        sourceLabel: draft.provenance?.sourceLabel,
        externalId: draft.provenance?.externalId,
        metadata: draft.provenance?.metadata,
      },
      recordOrigin: 'user',
      createdAt: now,
      updatedAt: now,
    }

    writeStoredDirectory({
      ...directory,
      clients: [client, ...directory.clients],
    })

    return client
  },

  update(id: string, draft: ClientDraft): Client {
    const directory = readStoredDirectory() ?? initializeDirectory()
    const existing = directory.clients.find((client) => client.id === id)
    if (!existing) throw new ClientStorageError('The client could not be found.')
    const updated: Client = {
      ...draft, id, recordOrigin: existing.recordOrigin, provenance: existing.provenance,
      createdAt: existing.createdAt, updatedAt: new Date().toISOString(),
    }
    writeStoredDirectory({ ...directory, clients: directory.clients.map((client) => client.id === id ? updated : client) })
    return updated
  },

  remove(id: string) {
    const directory = readStoredDirectory() ?? initializeDirectory()
    writeStoredDirectory({ ...directory, clients: directory.clients.filter((client) => client.id !== id) })
  },
}
