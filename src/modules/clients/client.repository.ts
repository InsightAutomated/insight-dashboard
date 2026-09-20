import { workspaceStorage, WorkspaceBusyError } from '../../shared/workspaceStorage'
import { clientHealthOptions, clientStatuses, preferredContactMethods, type Client, type ClientDraft } from './client.types'
import { domain, validDate } from '../leads/lead.rules'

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
    const storedValue = workspaceStorage.getItem(STORAGE_KEY)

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
  } catch (error) {
    if (error instanceof WorkspaceBusyError) throw error
    throw new ClientStorageError(
      'The saved client directory could not be read. Your browser storage may be unavailable or corrupted.',
    )
  }
}

function writeStoredDirectory(directory: StoredClientDirectory) {
  try {
    workspaceStorage.setItem(STORAGE_KEY, JSON.stringify(directory))
  } catch {
    throw new ClientStorageError(
      'The client directory could not be saved. Check that browser storage is available and has free space.',
    )
  }
}

function validateClient(draft: ClientDraft) {
  if (!draft.company?.name?.trim() || draft.company.name.trim().length < 2 || !draft.primaryContact || !draft.relationshipProfile || !draft.personalProfile || !draft.businessProfile || !draft.insightRelationship) throw new ClientStorageError('Enter a company name and complete client record.')
  if (!clientStatuses.includes(draft.status) || (draft.health && !clientHealthOptions.includes(draft.health)) || (draft.primaryContact.preferredContactMethod && !preferredContactMethods.includes(draft.primaryContact.preferredContactMethod))) throw new ClientStorageError('Choose valid client status, health, and contact values.')
  if (draft.company.website && (!/^https?:\/\//i.test(draft.company.website) || !domain(draft.company.website))) throw new ClientStorageError('Client websites must use a valid http or https URL.')
  if (draft.primaryContact.email && !/^\S+@\S+\.\S+$/.test(draft.primaryContact.email)) throw new ClientStorageError('Enter a valid client email address.')
  if (draft.company.yearsInBusiness !== undefined && (!Number.isSafeInteger(draft.company.yearsInBusiness) || draft.company.yearsInBusiness < 0)) throw new ClientStorageError('Years in business must be a nonnegative whole number.')
  const dates = [draft.primaryContact.birthday,draft.primaryContact.anniversary,draft.insightRelationship.clientSince,draft.insightRelationship.firstMeeting,draft.insightRelationship.lastMeeting,draft.insightRelationship.lastFollowUp]
  if (dates.some(value=>!validDate(value)) || (draft.insightRelationship.firstMeeting && draft.insightRelationship.lastMeeting && draft.insightRelationship.lastMeeting < draft.insightRelationship.firstMeeting)) throw new ClientStorageError('Enter valid client dates in chronological order.')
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
    validateClient(draft)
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
    validateClient(draft)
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
    const leads = JSON.parse(workspaceStorage.getItem('insight-os.lead-pipeline.v1') || '{"leads":[]}').leads
    if (leads.some((lead: {revenue?: {clientId?:string}})=>lead.revenue?.clientId===id)) throw new ClientStorageError('This client is linked to a revenue opportunity. Archive the client using Edit to preserve its history.')
    writeStoredDirectory({ ...directory, clients: directory.clients.filter((client) => client.id !== id) })
  },
}
