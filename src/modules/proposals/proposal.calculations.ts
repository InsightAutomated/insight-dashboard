import type { Proposal, ProposalPricing } from './proposal.types'

const QUANTITY_SCALE = 1000
const RATE_SCALE = 10000

export function parseMoneyToCents(value: string) {
  const normalized = value.trim()
  if (!/^\d+(?:\.\d{0,2})?$/.test(normalized)) return null
  const [whole, decimal = ''] = normalized.split('.')
  const cents = Number(whole) * 100 + Number(decimal.padEnd(2, '0'))
  return Number.isSafeInteger(cents) ? cents : null
}

export function parseDecimalToMilliunits(value: string) {
  const normalized = value.trim()
  if (!/^\d+(?:\.\d{0,3})?$/.test(normalized)) return null
  const [whole, decimal = ''] = normalized.split('.')
  const milliunits = Number(whole) * QUANTITY_SCALE + Number(decimal.padEnd(3, '0'))
  return Number.isSafeInteger(milliunits) ? milliunits : null
}

export function parsePercentToBasisPoints(value: string) {
  const normalized = value.trim()
  if (!/^\d+(?:\.\d{0,2})?$/.test(normalized)) return null
  const [whole, decimal = ''] = normalized.split('.')
  const basisPoints = Number(whole) * 100 + Number(decimal.padEnd(2, '0'))
  return basisPoints <= RATE_SCALE ? basisPoints : null
}

export function formatCents(cents: number) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100)
}

export function formatMilliunits(milliunits: number) {
  return String(milliunits / QUANTITY_SCALE)
}

export function calculateLineTotalCents(
  quantityMilliunits: number,
  unitPriceCents: number,
) {
  return Math.floor(
    (quantityMilliunits * unitPriceCents + QUANTITY_SCALE / 2) /
      QUANTITY_SCALE,
  )
}

export function calculateProposalTotals(pricing: ProposalPricing) {
  const subtotalCents = pricing.items.reduce(
    (total, item) =>
      total +
      calculateLineTotalCents(item.quantityMilliunits, item.unitPriceCents),
    0,
  )
  const discountCents = Math.min(
    Math.max(pricing.discountCents ?? 0, 0),
    subtotalCents,
  )
  const taxableCents = subtotalCents - discountCents
  const taxRateBasisPoints = Math.max(pricing.taxRateBasisPoints ?? 0, 0)
  const taxCents = Math.floor(
    (taxableCents * taxRateBasisPoints + RATE_SCALE / 2) / RATE_SCALE,
  )

  return {
    subtotalCents,
    discountCents,
    taxableCents,
    taxCents,
    totalCents: taxableCents + taxCents,
    recurringMonthlyCents: pricing.recurringMonthlyCents ?? 0,
  }
}

export function calculateProposalPortfolioValue(proposals: Proposal[]) {
  return proposals.reduce(
    (totals, proposal) => {
      const proposalTotals = calculateProposalTotals(proposal.pricing)
      totals.totalProposedValueCents += proposalTotals.totalCents
      totals.recurringMonthlyValueCents +=
        proposalTotals.recurringMonthlyCents
      return totals
    },
    { totalProposedValueCents: 0, recurringMonthlyValueCents: 0 },
  )
}
