/** Shared identity normalization for lead saves and Finder review. */
export function domain(value?: string) {
  if (!value?.trim()) return ''
  try {
    return new URL(value.includes('://') ? value : `https://${value}`).hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '')
  } catch { return '' }
}

export const normalizedCompany = (value?: string) => (value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
export const normalizedEmail = (value?: string) => (value ?? '').trim().toLowerCase()
export function normalizedPhone(value?: string) {
  const digits = (value ?? '').replace(/\s*(?:ext(?:ension)?\.?|x)\s*\d+\s*$/i, '').replace(/\D/g, '')
  return digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits
}
