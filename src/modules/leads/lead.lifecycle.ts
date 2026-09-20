import { clientRepository } from '../clients/client.repository'

import { projectRepository } from '../projects/project.repository'

import { taskRepository } from '../tasks/task.repository'

import { domain, localDate } from './lead.rules'

import type { Lead } from './lead.types'

// Called inside the lead transaction. The original prospect remains the history anchor.

export function connectWonClient(lead: Lead): Lead {

  if (lead.pipeline.stage !== 'won' || lead.recordOrigin === 'seed') return lead

  const clients = clientRepository.list()

  let client = clients.find(c => c.id === lead.revenue?.clientId || c.provenance.externalId === lead.id)

  if (!client) {

    const collision = clients.find(c => (domain(c.company.website) && domain(c.company.website) === domain(lead.business.website)) || c.company.name.trim().toLowerCase() === lead.business.name.trim().toLowerCase())

    if (collision) throw new Error(`Possible existing client: ${collision.company.name}. Link that client in the prospect workspace before marking won.`)

    const names = (lead.primaryContact.name ?? '').trim().split(/\s+/)

    client = clientRepository.create({ company: { ...lead.business }, primaryContact: { firstName: names[0] || '', lastName: names.slice(1).join(' '), email: lead.primaryContact.email, cellPhone: lead.primaryContact.phone, position: lead.primaryContact.role }, relationshipProfile: { about: lead.business.notes }, personalProfile: {}, businessProfile: { currentChallenges: lead.revenue?.painPoints || lead.business.notes }, insightRelationship: { clientSince: localDate(), referralSource: lead.provenance.sourceLabel || lead.provenance.kind, notes: `Prospect history: /leads/${lead.id}` }, status: 'active', health: 'healthy', provenance: { kind: 'manual', sourceLabel: 'Prospect conversion', externalId: lead.id } })

  }

  let project = projectRepository.list().find(p => p.id === lead.revenue?.projectId || p.leadId === lead.id)

  if (!project) project = projectRepository.create({ name: `${lead.business.name} — onboarding`, description: lead.pipeline.recommendedService || 'Confirm scope and begin onboarding.', type: 'client', status: 'planned', priority: 'high', owner: lead.pipeline.owner || 'Steve', clientId: client.id, leadId: lead.id, clientOrOrganization: lead.business.name, valueCents: lead.pipeline.estimatedValueCents, nextStep: 'Confirm kickoff and scope', schedule: { startDate: localDate() }, tags: ['client-work'] })

  else if (!project.clientId) project = projectRepository.update(project.id, { ...project, clientId: client.id })

  return { ...lead, revenue: { ...lead.revenue, clientId: client.id, projectId: project.id } }

}

export function syncFollowUpTask(lead: Lead) {

  const marker = `managed-follow-up:${lead.id}`

  const tasks = taskRepository.list()

  const task = tasks.find(t => t.managedLeadId === lead.id || t.notes === marker)

  const actionable = !['won','lost'].includes(lead.pipeline.stage) && lead.pipeline.status !== 'archived' && !!lead.pipeline.nextFollowUpDate

  if (!actionable) { if (task && !['completed','cancelled'].includes(task.status)) taskRepository.update(task.id, { ...task, status: 'cancelled' }); return }

  const draft = { title: lead.pipeline.nextAction || `Follow up with ${lead.business.name}`, relatedType: 'lead' as const, relatedId: lead.id, relatedLabel: lead.business.name, dueDate: lead.pipeline.nextFollowUpDate, priority: 'high' as const, status: 'open' as const, managedLeadId:lead.id }

  if (!task) taskRepository.create(draft)

  else if (task.dueDate !== draft.dueDate || task.title !== draft.title || ['completed', 'cancelled'].includes(task.status)) taskRepository.update(task.id, draft)

}

