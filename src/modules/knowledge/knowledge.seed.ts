import type { KnowledgeEntry } from './knowledge.types'

export const starterKnowledgeEntries: KnowledgeEntry[] = [
  {
    id: 'starter-client-discovery',
    content: {
      title: 'Client discovery conversations reveal operational friction',
      summary:
        'Capture repeated pain points, handoff delays, and manual work during client interviews so they can inform future workflow decisions.',
      tags: ['discovery', 'clients', 'operations'],
    },
    provenance: {
      kind: 'client-interview',
      sourceLabel: 'Example client discovery interview',
      capturedAt: '2026-07-10T14:00:00.000Z',
    },
    processing: { status: 'ready' },
    recordOrigin: 'seed',
    createdAt: '2026-07-10T14:00:00.000Z',
    updatedAt: '2026-07-10T14:00:00.000Z',
  },
  {
    id: 'starter-research-source',
    content: {
      title: 'Separate source material from reusable insight',
      summary:
        'A knowledge record should preserve where an idea came from while keeping its useful summary available to other Insight OS modules.',
      tags: ['knowledge-engine', 'research', 'architecture'],
    },
    provenance: {
      kind: 'website',
      sourceLabel: 'Example research source',
      capturedAt: '2026-07-11T16:30:00.000Z',
    },
    processing: { status: 'needs-review' },
    recordOrigin: 'seed',
    createdAt: '2026-07-11T16:30:00.000Z',
    updatedAt: '2026-07-11T16:30:00.000Z',
  },
]
