import {
  formatMilliunits,
  parseDecimalToMilliunits,
} from '../proposal.calculations'
import { createProposalItemId } from '../proposal.repository'
import type { ProposalScopeItem } from '../proposal.types'

export function ProposalScopeEditor({
  items,
  onChange,
}: {
  items: ProposalScopeItem[]
  onChange: (items: ProposalScopeItem[]) => void
}) {
  function updateItem(id: string, update: Partial<ProposalScopeItem>) {
    onChange(items.map((item) => (item.id === id ? { ...item, ...update } : item)))
  }

  return (
    <fieldset className="proposal-form-section">
      <legend>Scope of Work</legend>
      <div className="proposal-editor-list">
        {items.map((item, index) => (
          <article className="proposal-editor-item" key={item.id}>
            <div className="proposal-editor-heading">
              <strong>Scope item {index + 1}</strong>
              {items.length > 1 && (
                <button type="button" className="text-button danger-text" onClick={() => onChange(items.filter((candidate) => candidate.id !== item.id))}>
                  Remove
                </button>
              )}
            </div>
            <label className="field">
              <span>Title *</span>
              <input value={item.title} onChange={(event) => updateItem(item.id, { title: event.target.value })} />
            </label>
            <label className="field">
              <span>Description *</span>
              <textarea rows={3} value={item.description} onChange={(event) => updateItem(item.id, { description: event.target.value })} />
            </label>
            <div className="form-grid">
              <label className="field">
                <span>Deliverables</span>
                <textarea rows={2} value={item.deliverables ?? ''} onChange={(event) => updateItem(item.id, { deliverables: event.target.value || undefined })} />
              </label>
              <label className="field">
                <span>Estimated timeline</span>
                <input value={item.estimatedTimeline ?? ''} onChange={(event) => updateItem(item.id, { estimatedTimeline: event.target.value || undefined })} />
              </label>
              <label className="field">
                <span>Estimated hours</span>
                <input
                  inputMode="decimal"
                  defaultValue={item.estimatedHoursMilliunits === undefined ? '' : formatMilliunits(item.estimatedHoursMilliunits)}
                  onBlur={(event) => {
                    const parsed = parseDecimalToMilliunits(event.target.value)
                    updateItem(item.id, { estimatedHoursMilliunits: event.target.value === '' ? undefined : (parsed ?? item.estimatedHoursMilliunits) })
                  }}
                />
              </label>
            </div>
          </article>
        ))}
      </div>
      <button
        type="button"
        className="secondary-button"
        onClick={() => onChange([...items, { id: createProposalItemId('scope'), title: '', description: '' }])}
      >
        Add scope item
      </button>
    </fieldset>
  )
}
