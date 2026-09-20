import { projectRepository } from '../projects/project.repository'
import { clientRepository } from '../clients/client.repository'
import { proposalStatuses, proposalRelatedRecordTypes } from './proposal.types'
import { leadRepository } from '../leads/lead.repository'
import { calculateProposalTotals } from './proposal.calculations'
import { validDate } from '../leads/lead.rules'
import { workspaceTransaction, workspaceStorage, WorkspaceBusyError } from '../../shared/workspaceStorage'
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
    const storedValue = workspaceStorage.getItem(STORAGE_KEY)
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
  } catch (error) {
    if (error instanceof WorkspaceBusyError) throw error
    throw new ProposalStorageError(
      'The saved proposal library could not be read. Your browser storage may be unavailable or corrupted.',
    )
  }
}

function writeLibrary(library: StoredProposalLibrary) {
  try {
    workspaceStorage.setItem(STORAGE_KEY, JSON.stringify(library))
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
    return workspaceTransaction(() => {
    validateProposal(draft)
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
    syncProspect(proposal)
    return proposal
    })
  },

  update(id: string, draft: ProposalDraft): Proposal {
    return workspaceTransaction(() => {
    validateProposal(draft)
    const library = readLibrary() ?? initializeLibrary()
    const existing = library.proposals.find((proposal) => proposal.id === id)
    if (!existing) {
      throw new ProposalStorageError('The proposal could not be found.')
    }
    if (existing.workflow.status === 'accepted' && draft.workflow.status !== 'accepted') throw new ProposalStorageError('An accepted proposal cannot be moved back to an open or lost status. Update its terms in place, or archive the linked client if the contract later ends.')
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
    syncProspect(updated)
    return updated
    })
  },
}

export function createProposalItemId(prefix: 'scope' | 'price') {
  return createId(prefix)
}

function validateProposal(draft: ProposalDraft) {
  if(!proposalStatuses.includes(draft.workflow.status)||!proposalRelatedRecordTypes.includes(draft.identity.relatedRecord.type)) throw new ProposalStorageError('Invalid proposal status or relationship.')
  const related=draft.identity.relatedRecord
  if(related.type!=='none'&&!related.id) throw new ProposalStorageError('Choose a related record.')
  if(related.type==='project'&&!projectRepository.list().some(p=>p.id===related.id)) throw new ProposalStorageError('Related project not found.')
  if(related.type==='client'&&!clientRepository.list().some(c=>c.id===related.id)) throw new ProposalStorageError('Related client not found.')
  if (!draft.scopeItems.length || draft.scopeItems.some(item=>!item.id || !item.title.trim() || !item.description.trim())) throw new ProposalStorageError('Every proposal needs at least one complete scope item.')
  if (!draft.pricing.items.length || draft.pricing.items.some(item=>!item.id || !item.name.trim() || !item.description.trim() || !Number.isSafeInteger(item.quantityMilliunits) || item.quantityMilliunits <= 0 || !Number.isSafeInteger(item.unitPriceCents) || item.unitPriceCents < 0 || !Number.isSafeInteger(item.quantityMilliunits * item.unitPriceCents))) throw new ProposalStorageError('Every pricing item needs safe nonnegative integer-cent pricing and a positive quantity.')
  if ((draft.pricing.discountCents !== undefined && (!Number.isSafeInteger(draft.pricing.discountCents) || draft.pricing.discountCents < 0)) || (draft.pricing.recurringMonthlyCents !== undefined && (!Number.isSafeInteger(draft.pricing.recurringMonthlyCents) || draft.pricing.recurringMonthlyCents < 0)) || (draft.pricing.taxRateBasisPoints !== undefined && (!Number.isSafeInteger(draft.pricing.taxRateBasisPoints) || draft.pricing.taxRateBasisPoints < 0 || draft.pricing.taxRateBasisPoints > 10_000))) throw new ProposalStorageError('Enter safe nonnegative discount, recurring, and tax values.')
  const totals = calculateProposalTotals(draft.pricing)
  if (!draft.identity.title.trim() || !Number.isSafeInteger(totals.totalCents) || totals.totalCents < 0 || !Number.isSafeInteger(totals.recurringMonthlyCents) || totals.recurringMonthlyCents < 0) throw new ProposalStorageError('Enter valid proposal pricing and title.')
  if ([draft.identity.issueDate,draft.identity.expirationDate,draft.workflow.sentDate,draft.workflow.decisionDate,draft.workflow.followUpDate,draft.workflow.expectedCloseDate].some(value=>!validDate(value)) || (draft.workflow.probability !== undefined && (!Number.isFinite(draft.workflow.probability) || draft.workflow.probability < 0 || draft.workflow.probability > 100))) throw new ProposalStorageError('Enter valid proposal dates and a probability from 0 to 100.')
}
function syncProspect(proposal: Proposal) {
  const leadId = getProposalLeadId(proposal)
  if (!leadId) return
  const lead = leadRepository.list().find(l=>l.id===leadId)
  if (!lead) throw new ProposalStorageError('The linked prospect does not exist.')
  const competingAccepted = proposalRepository.list().find(p=>p.id!==proposal.id && getProposalLeadId(p)===lead.id && p.workflow.status==='accepted')
  if (competingAccepted && proposal.workflow.status==='accepted') throw new ProposalStorageError('This prospect already has an accepted proposal. Keep revisions in the accepted proposal or create a separate opportunity.')
  if (competingAccepted || (lead.pipeline.stage==='won' && proposal.workflow.status!=='accepted')) { leadRepository.recordActivity(lead.id,`Proposal ${proposal.proposalNumber}: ${proposal.workflow.status}`); return }
  const totals=calculateProposalTotals(proposal.pricing)
  const stage=proposal.workflow.status==='accepted'?'won':proposal.workflow.status==='declined'?'lost':proposal.workflow.status==='sent'?'proposal-sent':lead.pipeline.stage
  leadRepository.update(lead.id,{...lead,pipeline:{...lead.pipeline,stage,estimatedValueCents:totals.taxableCents,estimatedMonthlyCents:totals.recurringMonthlyCents,probability:proposal.workflow.probability ?? lead.pipeline.probability,expectedCloseDate:proposal.workflow.expectedCloseDate ?? lead.pipeline.expectedCloseDate,nextFollowUpDate:proposal.workflow.followUpDate ?? lead.pipeline.nextFollowUpDate,lossReason:proposal.internal.lossReason ?? lead.pipeline.lossReason,recommendedService:proposal.identity.title}},`Proposal ${proposal.proposalNumber}: ${proposal.workflow.status}`)
}

export function getProposalLeadId(proposal: Proposal): string | undefined {
 const related=proposal.identity.relatedRecord
 return related.type==='lead'?related.id:related.type==='project'?projectRepository.list().find(p=>p.id===related.id)?.leadId:undefined
}
