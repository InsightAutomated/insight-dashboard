export const knowledgeSourceKinds = [
  'manual',
  'document',
  'youtube',
  'website',
  'email',
  'client-interview',
] as const

export type KnowledgeSourceKind = (typeof knowledgeSourceKinds)[number]

export const processingStatuses = [
  'draft',
  'ready',
  'needs-review',
] as const

export type ProcessingStatus = (typeof processingStatuses)[number]

export type KnowledgeContent = {
  title: string
  summary: string
  tags: string[]
}

export type KnowledgeProvenance = {
  kind: KnowledgeSourceKind
  sourceLabel?: string
  sourceUrl?: string
  externalId?: string
  capturedAt: string
  metadata?: Record<string, string>
}

export type KnowledgeProcessing = {
  status: ProcessingStatus
  message?: string
}

export type KnowledgeEntry = {
  id: string
  content: KnowledgeContent
  provenance: KnowledgeProvenance
  processing: KnowledgeProcessing
  recordOrigin: 'seed' | 'user'
  createdAt: string
  updatedAt: string
}

export type KnowledgeEntryDraft = {
  content: KnowledgeContent
  provenance: Omit<KnowledgeProvenance, 'capturedAt'> & {
    capturedAt?: string
  }
  processingStatus: ProcessingStatus
}

export const sourceKindLabels: Record<KnowledgeSourceKind, string> = {
  manual: 'Manual entry',
  document: 'Document',
  youtube: 'YouTube transcript',
  website: 'Website',
  email: 'Email',
  'client-interview': 'Client interview',
}

export const processingStatusLabels: Record<ProcessingStatus, string> = {
  draft: 'Draft',
  ready: 'Ready',
  'needs-review': 'Needs review',
}
