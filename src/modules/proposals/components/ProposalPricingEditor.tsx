import { useEffect, useState } from 'react'
import {
  calculateLineTotalCents,
  calculateProposalTotals,
  formatCents,
  formatMilliunits,
  parseDecimalToMilliunits,
  parseMoneyToCents,
  parsePercentToBasisPoints,
} from '../proposal.calculations'
import { createProposalItemId } from '../proposal.repository'
import type { ProposalPricing, ProposalPricingItem } from '../proposal.types'

export function ProposalPricingEditor({
  pricing,
  onChange,
}: {
  pricing: ProposalPricing
  onChange: (pricing: ProposalPricing) => void
}) {
  const totals = calculateProposalTotals(pricing)

  function updateItem(id: string, update: Partial<ProposalPricingItem>) {
    onChange({
      ...pricing,
      items: pricing.items.map((item) =>
        item.id === id ? { ...item, ...update } : item,
      ),
    })
  }

  return (
    <fieldset className="proposal-form-section">
      <legend>Pricing</legend>
      <p className="section-guidance">Amounts are stored as exact cents. Quantity supports up to three decimal places.</p>
      <div className="proposal-editor-list">
        {pricing.items.map((item, index) => (
          <article className="proposal-editor-item" key={item.id}>
            <div className="proposal-editor-heading">
              <strong>Pricing item {index + 1}</strong>
              <span>{formatCents(calculateLineTotalCents(item.quantityMilliunits, item.unitPriceCents))}</span>
              {pricing.items.length > 1 && (
                <button type="button" className="text-button danger-text" onClick={() => onChange({ ...pricing, items: pricing.items.filter((candidate) => candidate.id !== item.id) })}>
                  Remove
                </button>
              )}
            </div>
            <div className="form-grid">
              <label className="field">
                <span>Name *</span>
                <input value={item.name} onChange={(event) => updateItem(item.id, { name: event.target.value })} />
              </label>
              <label className="field">
                <span>Description *</span>
                <input value={item.description} onChange={(event) => updateItem(item.id, { description: event.target.value })} />
              </label>
              <label className="field">
                <span>Quantity *</span>
                <FixedPointInput
                  value={formatMilliunits(item.quantityMilliunits)}
                  parse={parseDecimalToMilliunits}
                  format={formatMilliunits}
                  onCommit={(value) =>
                    updateItem(item.id, {
                      quantityMilliunits:
                        value ?? item.quantityMilliunits,
                    })
                  }
                />
              </label>
              <label className="field">
                <span>Unit price *</span>
                <FixedPointInput
                  value={(item.unitPriceCents / 100).toFixed(2)}
                  parse={parseMoneyToCents}
                  format={(value) => (value / 100).toFixed(2)}
                  onCommit={(value) =>
                    updateItem(item.id, {
                      unitPriceCents: value ?? item.unitPriceCents,
                    })
                  }
                />
              </label>
            </div>
          </article>
        ))}
      </div>
      <button
        type="button"
        className="secondary-button"
        onClick={() => onChange({ ...pricing, items: [...pricing.items, { id: createProposalItemId('price'), name: '', description: '', quantityMilliunits: 1000, unitPriceCents: 0 }] })}
      >
        Add pricing item
      </button>

      <div className="form-grid proposal-adjustments">
        <label className="field">
          <span>Discount amount</span>
          <FixedPointInput
            value={pricing.discountCents === undefined ? '' : (pricing.discountCents / 100).toFixed(2)}
            parse={parseMoneyToCents}
            format={(value) => (value / 100).toFixed(2)}
            allowEmpty
            onCommit={(value) => onChange({ ...pricing, discountCents: value })}
          />
        </label>
        <label className="field">
          <span>Tax rate (%)</span>
          <FixedPointInput
            value={pricing.taxRateBasisPoints === undefined ? '' : String(pricing.taxRateBasisPoints / 100)}
            parse={parsePercentToBasisPoints}
            format={(value) => String(value / 100)}
            allowEmpty
            onCommit={(value) => onChange({ ...pricing, taxRateBasisPoints: value })}
          />
        </label>
        <label className="field">
          <span>Recurring monthly amount</span>
          <FixedPointInput
            value={pricing.recurringMonthlyCents === undefined ? '' : (pricing.recurringMonthlyCents / 100).toFixed(2)}
            parse={parseMoneyToCents}
            format={(value) => (value / 100).toFixed(2)}
            allowEmpty
            onCommit={(value) => onChange({ ...pricing, recurringMonthlyCents: value })}
          />
        </label>
      </div>

      <div className="proposal-live-totals" aria-live="polite">
        <span>Subtotal <strong>{formatCents(totals.subtotalCents)}</strong></span>
        <span>Discount <strong>−{formatCents(totals.discountCents)}</strong></span>
        <span>Tax <strong>{formatCents(totals.taxCents)}</strong></span>
        <span className="proposal-total">Total <strong>{formatCents(totals.totalCents)}</strong></span>
        {totals.recurringMonthlyCents > 0 && <span>Monthly <strong>{formatCents(totals.recurringMonthlyCents)}</strong></span>}
      </div>
    </fieldset>
  )
}

function FixedPointInput({
  value,
  parse,
  format,
  onCommit,
  allowEmpty = false,
}: {
  value: string
  parse: (value: string) => number | null
  format: (value: number) => string
  onCommit: (value: number | undefined) => void
  allowEmpty?: boolean
}) {
  const [text, setText] = useState(value)

  useEffect(() => {
    setText(value)
  }, [value])

  return (
    <input
      inputMode="decimal"
      value={text}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => {
        if (allowEmpty && text.trim() === '') {
          onCommit(undefined)
          return
        }
        const parsed = parse(text)
        if (parsed === null) {
          setText(value)
          return
        }
        onCommit(parsed)
        setText(format(parsed))
      }}
    />
  )
}
