import {
  processingStatusLabels,
  sourceKindLabels,
  type KnowledgeEntry,
} from '../knowledge.types'

type KnowledgeCardProps = {
  entry: KnowledgeEntry
}

export function KnowledgeCard({ entry }: KnowledgeCardProps) {
  return (
    <article className="knowledge-card">
      <div className="knowledge-card-header">
        <div className="knowledge-badges">
          <span className="knowledge-badge">
            {sourceKindLabels[entry.provenance.kind]}
          </span>
          <span
            className={`knowledge-badge status-${entry.processing.status}`}
          >
            {processingStatusLabels[entry.processing.status]}
          </span>
          {entry.recordOrigin === 'seed' && (
            <span className="knowledge-badge seed-badge">Starter example</span>
          )}
        </div>
        <time dateTime={entry.updatedAt}>
          {new Intl.DateTimeFormat('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }).format(new Date(entry.updatedAt))}
        </time>
      </div>

      <h3>{entry.content.title}</h3>
      <p>{entry.content.summary}</p>

      {entry.provenance.sourceLabel && (
        <p className="knowledge-source">
          Source:{' '}
          {entry.provenance.sourceUrl ? (
            <a
              href={entry.provenance.sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              {entry.provenance.sourceLabel}
            </a>
          ) : (
            entry.provenance.sourceLabel
          )}
        </p>
      )}

      {entry.content.tags.length > 0 && (
        <ul className="tag-list" aria-label="Tags">
          {entry.content.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      )}
    </article>
  )
}
