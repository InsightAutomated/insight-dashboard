import { describe, expect, it } from 'vitest'
import { searchNfpa, searchRequirements } from './fireService.search'
import type { FireRequirement, NfpaRecord } from './fireService.types'

const requirement: FireRequirement = {
  id: 'r1', title: 'Annual training', summary: 'Firefighters must complete annual training.', authority: 'F.A.C.', citation: '69A-62.021(3)', applicability: 'Firefighters', frequency: 'Annual', documentation: 'Maintain records', standard: '', edition: '', status: 'Current', url: 'https://example.com', domain: 'Training', priority: 'P1', notes: '', categories: ['Florida Administrative Code', 'Training requirements'],
}

const nfpa: NfpaRecord = {
  id: 'n1', standard: 'NFPA 1403', title: 'Live Fire Training Evolutions', edition: '2018', section: 'Chapter 4', floridaAuthority: '69A-37.404', classification: 'Partially incorporated', legalStatus: 'Mandatory as specified', status: 'Current', priority: 'Instructors', access: 'Licensed/read-only', url: 'https://example.com', notes: '',
}

describe('Fire Service library search', () => {
  it('matches exact citations despite punctuation', () => {
    expect(searchRequirements([requirement], '69A620213', [])).toEqual([requirement])
  })

  it('matches natural language across requirement fields', () => {
    expect(searchRequirements([requirement], 'annual firefighter training', [])).toEqual([requirement])
  })

  it('applies requirement filters', () => {
    expect(searchRequirements([requirement], '', ['OSHA / 29 CFR'])).toEqual([])
    expect(searchRequirements([requirement], '', ['Training requirements'])).toEqual([requirement])
  })

  it('searches the NFPA index and respects the NFPA filter', () => {
    expect(searchNfpa([nfpa], 'NFPA 1403', [])).toEqual([nfpa])
    expect(searchNfpa([nfpa], '', ['EMS / 64J'])).toEqual([])
  })
})
