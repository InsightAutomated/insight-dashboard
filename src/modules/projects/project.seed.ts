import type { Project } from './project.types'

export const starterProjects: Project[] = [
  {
    id: 'starter-internal-operations-project',
    name: 'Starter Example: Internal Operations Upgrade',
    description:
      'Example internal initiative used to demonstrate an active project.',
    type: 'internal',
    status: 'active',
    priority: 'high',
    owner: 'Example Owner',
    schedule: {
      startDate: '2026-07-01',
      targetDate: '2026-08-15',
    },
    notes: 'Replace this starter example with a real internal project.',
    tags: ['operations', 'internal'],
    recordOrigin: 'seed',
    createdAt: '2026-07-01T13:00:00.000Z',
    updatedAt: '2026-07-01T13:00:00.000Z',
  },
  {
    id: 'starter-training-project',
    name: 'Starter Example: Training Program Rollout',
    description:
      'Example training initiative used to demonstrate planned work.',
    type: 'training',
    status: 'planned',
    priority: 'medium',
    owner: 'Example Owner',
    schedule: { startDate: '2026-08-01' },
    tags: ['training', 'planning'],
    recordOrigin: 'seed',
    createdAt: '2026-07-02T15:30:00.000Z',
    updatedAt: '2026-07-02T15:30:00.000Z',
  },
]
