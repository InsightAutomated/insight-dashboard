import type { Proposal, ProposalDraft } from './proposal.types'

const STORAGE_KEY = 'insight-os.proposal-library.v1'
const STORAGE_VERSION = 1

type StoredProposalLibrary = {
  version: typeof STORAGE_VERSION
  initializedAt: string
  nextProposalSequence: number
  proposals: Proposal[]
}

export class ProposalStorageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProposalStorageError'
  }
}

function createId(prefix: string) {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function readLibrary(): StoredProposalLibrary | null {
  try {
    const storedValue = window.localStorage.getItem(STORAGE_KEY)
    if (storedValue === null) return null
    const library = JSON.parse(storedValue) as StoredProposalLibrary
    if (
      library.version !== STORAGE_VERSION ||
      typeof library.initializedAt !== 'string' ||
      !Number.isSafeInteger(library.nextProposalSequence) ||
      !Array.isArray(library.proposals)
    ) {
      throw new Error('Unsupported proposal library format.')
    }
    return library
  } catch {
    throw new ProposalStorageError(
      'The saved proposal library could not be read. Your browser storage may be unavailable or corrupted.',
    )
  }
}

function writeLibrary(library: StoredProposalLibrary) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(library))
  } catch {
    throw new ProposalStorageError(
      'The proposal library could not be saved. Check that browser storage is available and has free space.',
    )
  }
}

function initializeLibrary(): StoredProposalLibrary {
  const library: StoredProposalLibrary = {
    version: STORAGE_VERSION,
    initializedAt: new Date().toISOString(),
    nextProposalSequence: 1,
    proposals: [],
  }
  writeLibrary(library)
  return library
}

function allocateProposalNumber(library: StoredProposalLibrary) {
  let sequence = library.nextProposalSequence
  let proposalNumber = `IA-PROP-${String(sequence).padStart(4, '0')}`
  const existingNumbers = new Set(
    library.proposals.map((proposal) => proposal.proposalNumber),
  )
  while (existingNumbers.has(proposalNumber)) {
    sequence += 1
    proposalNumber = `IA-PROP-${String(sequence).padStart(4, '0')}`
  }
  return { proposalNumber, nextProposalSequence: sequence + 1 }
}

export const proposalRepository = {
  list(): Proposal[] {
    return (readLibrary() ?? initializeLibrary()).proposals
  },

  create(draft: ProposalDraft): Proposal {
    const library = readLibrary() ?? initializeLibrary()
    const allocation = allocateProposalNumber(library)
    const now = new Date().toISOString()
    const proposal: Proposal = {
      ...draft,
      id: createId('proposal'),
      proposalNumber: allocation.proposalNumber,
      recordOrigin: 'user',
      createdAt: now,
      updatedAt: now,
    }
    writeLibrary({
      ...library,
      nextProposalSequence: allocation.nextProposalSequence,
      proposals: [proposal, ...library.proposals],
    })
    return proposal
  },

  update(id: string, draft: ProposalDraft): Proposal {
    const library = readLibrary() ?? initializeLibrary()
    const existing = library.proposals.find((proposal) => proposal.id === id)
    if (!existing) {
      throw new ProposalStorageError('The proposal could not be found.')
    }
    const updated: Proposal = {
      ...draft,
      id: existing.id,
      proposalNumber: existing.proposalNumber,
      recordOrigin: existing.recordOrigin,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    }
    writeLibrary({
      ...library,
      proposals: library.proposals.map((proposal) =>
        proposal.id === id ? updated : proposal,
      ),
    })
    return updated
  },
}

export function createProposalItemId(prefix: 'scope' | 'price') {
  return createId(prefix)
}
