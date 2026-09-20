import { useEffect, useRef } from 'react'
import { safeHttpUrl } from '../../../shared/safeUrl'
import {
  processingStatusLabels,
  sourceKindLabels,
  type KnowledgeEntry,
} from '../knowledge.types'

type KnowledgeCardProps = {
  entry: KnowledgeEntry
  isSelected?: boolean
}

export function KnowledgeCard({
  entry,
  isSelected = false,
}: KnowledgeCardProps) {
  const cardRef = useRef<HTMLElement>(null)
  const sourceUrl = safeHttpUrl(entry.provenance.sourceUrl)

  useEffect(() => {
    if (!isSelected || !cardRef.current) {
      return
    }

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    cardRef.current.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'center',
    })
    cardRef.current.focus({ preventScroll: true })
  }, [isSelected])

  return (
    <article
      ref={cardRef}
      className={`knowledge-card ${isSelected ? 'search-target' : ''}`}
      tabIndex={-1}
    >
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
          {sourceUrl ? (
            <a
              href={sourceUrl}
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
