import type { Lead } from './lead.types'

export const starterLeads: Lead[] = [
  {
    id: 'starter-landscaping-lead',
    business: {
      name: 'Starter Example: Northstar Landscaping',
      website: 'https://example.com/northstar-landscaping',
      city: 'Columbus',
      state: 'OH',
      industry: 'Landscaping',
      notes: 'Example lead used to demonstrate the early research stage.',
    },
    primaryContact: {
      name: 'Jordan Lee',
      email: 'jordan@example.com',
      phone: '(555) 010-0142',
    },
    pipeline: { stage: 'researching', status: 'active' },
    provenance: {
      kind: 'referral',
      sourceLabel: 'Starter referral example',
      capturedAt: '2026-07-08T14:00:00.000Z',
    },
    recordOrigin: 'seed',
    createdAt: '2026-07-08T14:00:00.000Z',
    updatedAt: '2026-07-08T14:00:00.000Z',
  },
  {
    id: 'starter-dental-lead',
    business: {
      name: 'Starter Example: Harbor Family Dental',
      city: 'Richmond',
      state: 'VA',
      industry: 'Dental',
      notes: 'Example lead ready for an initial conversation.',
    },
    primaryContact: {
      name: 'Morgan Rivera',
      email: 'morgan@example.com',
    },
    pipeline: { stage: 'new', status: 'active' },
    provenance: {
      kind: 'website',
      sourceLabel: 'Starter website example',
      capturedAt: '2026-07-09T16:30:00.000Z',
    },
    recordOrigin: 'seed',
    createdAt: '2026-07-09T16:30:00.000Z',
    updatedAt: '2026-07-09T16:30:00.000Z',
  },
]
