import { clientRepository } from '../../modules/clients/client.repository'
import { knowledgeRepository } from '../../modules/knowledge/knowledge.repository'
import { leadRepository } from '../../modules/leads/lead.repository'
import { projectRepository } from '../../modules/projects/project.repository'
import { proposalRepository } from '../../modules/proposals/proposal.repository'

const pcfrPattern = /\b(pcfr|fire|rescue|apparatus|evoc|firefighter|nfpa|pumper|aerial|ems)\b/i
const businessPattern = /\b(insight|business|client|lead|project|proposal|sales|marketing|revenue|pipeline)\b/i
const clip = (value: unknown, length = 500) => String(value ?? '').slice(0, length)

export function selectWorkspaceContext(input: string, override = ''): object | undefined {
  try {
    const words = new Set(input.toLowerCase().match(/[a-z0-9-]{4,}/g) ?? [])
    const knowledge = knowledgeRepository.list()
    if (override === 'pcfr' || pcfrPattern.test(input)) {
      const entries = knowledge.filter((entry) => pcfrPattern.test([entry.content.title, entry.content.summary, ...entry.content.tags].join(' '))).slice(0, 8)
      return { scope: 'PCFR knowledge', entries: entries.map((entry) => ({ title: clip(entry.content.title, 140), summary: clip(entry.content.summary), tags: entry.content.tags.slice(0, 8) })) }
    }
    if (override === 'insight_business' || businessPattern.test(input)) {
      return {
        scope: 'Insight business records',
        leads: leadRepository.list().slice(0, 5).map((lead) => ({ business: clip(lead.business.name, 120), stage: lead.pipeline.stage, next_action: clip(lead.pipeline.nextAction, 220), value_cents: lead.pipeline.estimatedValueCents })),
        clients: clientRepository.list().slice(0, 5).map((client) => ({ company: clip(client.company.name, 120), status: client.status, goals: clip(client.businessProfile.shortTermGoals || client.businessProfile.businessGoals, 300) })),
        projects: projectRepository.list().slice(0, 5).map((project) => ({ name: clip(project.name, 140), status: project.status, description: clip(project.description, 300) })),
        proposals: proposalRepository.list().slice(0, 5).map((proposal) => ({ title: clip(proposal.identity.title, 140), status: proposal.workflow.status, client: clip(proposal.identity.businessOrOrganization, 120), objective: clip(proposal.narrative.desiredOutcome, 300) })),
      }
    }
    const matching = knowledge.filter((entry) => { const text = [entry.content.title, entry.content.summary, ...entry.content.tags].join(' ').toLowerCase(); return [...words].some((word) => text.includes(word)) }).slice(0, 5)
    return matching.length ? { scope: 'Relevant knowledge', entries: matching.map((entry) => ({ title: clip(entry.content.title, 140), summary: clip(entry.content.summary), tags: entry.content.tags.slice(0, 8) })) } : undefined
  } catch { return undefined }
}
