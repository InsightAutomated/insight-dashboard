import type { Client } from '../clients/client.types'
import type { Lead } from '../leads/lead.types'
import type { Project } from '../projects/project.types'
import { createProposalItemId } from './proposal.repository'
import type {
  ProposalDraft,
  ProposalRelatedRecordType,
} from './proposal.types'

export type ProposalSourceOption = {
  type: Exclude<ProposalRelatedRecordType, 'none'>
  id: string
  label: string
  organization?: string
  prefill: Partial<ProposalDraft>
}

export type ProposalSourceCatalog = {
  primary: ProposalSourceOption[]
  projects: ProposalSourceOption[]
}

function compactLines(values: Array<string | undefined>) {
  return values.filter(Boolean).join('\n')
}

export function createProposalSourceCatalog({
  leads,
  clients,
  projects,
}: {
  leads: Lead[]
  clients: Client[]
  projects: Project[]
}): ProposalSourceCatalog {
  const leadOptions = leads.map<ProposalSourceOption>((lead) => {
    const location = [lead.business.city, lead.business.state]
      .filter(Boolean)
      .join(', ')
    return {
      type: 'lead',
      id: lead.id,
      label: `Lead · ${lead.business.name}`,
      organization: lead.business.name,
      prefill: {
        identity: {
          title: `${lead.business.name} Proposal`,
          proposalVersion: 'Version 1',
          relatedRecord: { type: 'lead', id: lead.id },
          businessOrOrganization: lead.business.name,
          primaryContactName: lead.primaryContact.name,
          contactEmail: lead.primaryContact.email,
          preparedBy: '',
          issueDate: '',
        },
        pricing: { items: [{ id:createProposalItemId('price'), name:lead.pipeline.recommendedService || 'Implementation', description:'Confirm scope before sending.', quantityMilliunits:1000, unitPriceCents:lead.pipeline.estimatedValueCents ?? 0 }], recurringMonthlyCents:lead.pipeline.estimatedMonthlyCents ?? 0 },
        workflow: { status:'draft', probability:lead.pipeline.probability, expectedCloseDate:lead.pipeline.expectedCloseDate, followUpDate:lead.pipeline.nextFollowUpDate, internalNotes:lead.revenue?.researchSummary },
        narrative: {
          executiveSummary: '',
          clientSituation: compactLines([
            lead.business.industry
              ? `Industry: ${lead.business.industry}`
              : undefined,
            location ? `Location: ${location}` : undefined,
            lead.business.notes,
            lead.revenue?.painPoints,
          ]),
          desiredOutcome: '',
          recommendedApproach: '',
          howInsightWillServe: '',
          howThisHelpsTheClient: '',
        },
      },
    }
  })

  const clientOptions = clients.map<ProposalSourceOption>((client) => {
    const contactName = [
      client.primaryContact.preferredName || client.primaryContact.firstName,
      client.primaryContact.lastName,
    ].join(' ')
    return {
      type: 'client',
      id: client.id,
      label: `Client · ${client.company.name}`,
      organization: client.company.name,
      prefill: {
        identity: {
          title: `${client.company.name} Proposal`,
          proposalVersion: 'Version 1',
          relatedRecord: { type: 'client', id: client.id },
          businessOrOrganization: client.company.name,
          primaryContactName: contactName,
          contactEmail: client.primaryContact.email,
          preparedBy: '',
          issueDate: '',
        },
        narrative: {
          executiveSummary: '',
          clientSituation: compactLines([
            client.businessProfile.currentChallenges,
            client.businessProfile.biggestBottleneck,
          ]),
          desiredOutcome: compactLines([
            client.businessProfile.businessGoals,
            client.businessProfile.shortTermGoals,
            client.businessProfile.longTermGoals,
          ]),
          recommendedApproach: '',
          howInsightWillServe:
            client.relationshipProfile.serveBetter ?? '',
          howThisHelpsTheClient: '',
        },
        workflow: {
          status: 'draft',
          internalNotes: compactLines([
            client.relationshipProfile.communicationStyle
              ? `Communication style: ${client.relationshipProfile.communicationStyle}`
              : undefined,
            client.primaryContact.preferredContactMethod
              ? `Preferred contact: ${client.primaryContact.preferredContactMethod}`
              : undefined,
            client.primaryContact.preferredMeetingLocation
              ? `Preferred meeting location: ${client.primaryContact.preferredMeetingLocation}`
              : undefined,
          ]),
        },
      },
    }
  })

  const projectOptions = projects.map<ProposalSourceOption>((project) => ({
    type: 'project',
    id: project.id,
    label: `Project · ${project.name}`,
    organization: project.clientOrOrganization,
    prefill: {
      identity: {
        title: `${project.name} Proposal`,
        proposalVersion: 'Version 1',
        relatedRecord: { type: 'project', id: project.id },
        businessOrOrganization: project.clientOrOrganization ?? '',
        preparedBy: project.owner,
        issueDate: '',
      },
      narrative: {
        executiveSummary: '',
        clientSituation: project.notes ?? '',
        desiredOutcome: '',
        recommendedApproach: project.description,
        howInsightWillServe: '',
        howThisHelpsTheClient: '',
      },
      scopeItems: [
        {
          id: createProposalItemId('scope'),
          title: project.name,
          description: project.description,
          deliverables: project.tags.join(', ') || undefined,
          estimatedTimeline: project.schedule.targetDate
            ? `${project.schedule.startDate} to ${project.schedule.targetDate}`
            : `Starting ${project.schedule.startDate}`,
        },
      ],
      workflow: {
        status: 'draft',
        internalNotes: `Project priority: ${project.priority}`,
      },
    },
  }))

  return {
    primary: [...leadOptions, ...clientOptions, ...projectOptions],
    projects: projectOptions,
  }
}

export function organizationsMatch(
  first?: string,
  second?: string,
) {
  if (!first || !second) return false
  return first.trim().toLowerCase() === second.trim().toLowerCase()
}
