import type { GlobalSearchRecord } from '../../shared/search/globalSearch.types'
import {
  processingStatusLabels,
  sourceKindLabels,
  type KnowledgeEntry,
} from './knowledge.types'

export function createKnowledgeSearchRecords(
  entries: KnowledgeEntry[],
): GlobalSearchRecord[] {
  return entries.map((entry) => {
    const sourceLabel = sourceKindLabels[entry.provenance.kind]
    const statusLabel = processingStatusLabels[entry.processing.status]

    return {
      id: `knowledge:${entry.id}`,
      entityId: entry.id,
      module: 'knowledge',
      resultType: 'knowledge-entry',
      title: entry.content.title,
      context: `${entry.content.summary} · ${sourceLabel} · ${statusLabel}`,
      updatedAt: entry.updatedAt,
      titleSearchText: entry.content.title.toLowerCase(),
      searchableText: [
        entry.content.title,
        entry.content.summary,
        ...entry.content.tags,
        entry.provenance.kind,
        sourceLabel,
        entry.provenance.sourceLabel,
        entry.processing.status,
        statusLabel,
      ]
        .join(' ')
        .toLowerCase(),
    }
  })
}
