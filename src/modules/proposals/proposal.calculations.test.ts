import { describe, expect, it } from 'vitest'
import { calculateProposalTotals, parseMoneyToCents } from './proposal.calculations'
describe('proposal calculations', () => {
  it('keeps setup and recurring values independent and accurate', () => {
    const totals = calculateProposalTotals({ items: [{ id: 'setup', name: 'Setup project', description: '', quantityMilliunits: 1000, unitPriceCents: 80000 }], recurringMonthlyCents: 12500 })
    expect(totals.totalCents).toBe(80000); expect(totals.recurringMonthlyCents).toBe(12500)
  })
  it('calculates quantity, discount, and tax in integer cents', () => {
    const totals = calculateProposalTotals({ items: [{ id: 'line', name: 'Service', description: '', quantityMilliunits: 2500, unitPriceCents: 10000 }], discountCents: 5000, taxRateBasisPoints: 750 })
    expect(totals).toMatchObject({ subtotalCents: 25000, discountCents: 5000, taxCents: 1500, totalCents: 21500 })
  })
  it('rejects invalid money', () => { expect(parseMoneyToCents('12.345')).toBeNull(); expect(parseMoneyToCents('800.00')).toBe(80000) })
})
