import { domain, normalizedEmail, normalizedPhone } from '../lead.identity'
import type { RawFinderResult } from './finder.contract'

const text = (value?: string) => (value ?? '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')

/** Structured encoding prevents field delimiters inside company names from aliasing. */
export function finderIdentity(result: Partial<RawFinderResult>) {
  return JSON.stringify([
    text(result.companyName), domain(result.website), normalizedEmail(result.email), normalizedPhone(result.phone),
    text(result.location || [result.city, result.state].filter(Boolean).join(' ')),
  ])
}

export function finderIdentitySet(results: readonly RawFinderResult[]) {
  return JSON.stringify(results.map(finderIdentity).sort())
}

/** A deterministic 128-bit FNV hash; identity comparisons still use the complete input. */
export function hashFinderIdentity(value: string) {
  let hash = 0x6c62272e07bb014262b821756295c58dn
  for (const byte of new TextEncoder().encode(value)) {
    hash = BigInt.asUintN(128, (hash ^ BigInt(byte)) * 0x1000000000000000000013bn)
  }
  return hash.toString(36)
}

export function stableFinderId(result: Partial<RawFinderResult>) {
  // Supplied identifiers are opaque. The V1 validator owns length and character checks.
  if (result.id?.trim()) return result.id.trim()
  const slug = text(result.companyName).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'prospect'
  return `finder:${slug}:${hashFinderIdentity(finderIdentity(result))}`
}
