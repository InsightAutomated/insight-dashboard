export const fireServiceFilters = [
  'Florida Statutes',
  'Florida Administrative Code',
  'OSHA / 29 CFR',
  'NFPA',
  'EMS / 64J',
  'State Fire Marshal',
  'Training requirements',
  'Documentation requirements',
  'Safety requirements',
  'Certification requirements',
] as const

export type FireServiceFilter = (typeof fireServiceFilters)[number]

export type FireRequirement = {
  id: string
  title: string
  summary: string
  authority: string
  citation: string
  applicability: string
  frequency: string
  documentation: string
  standard: string
  edition: string
  status: string
  url: string
  domain: string
  priority: string
  notes: string
  categories: string[]
}

export type NfpaRecord = {
  id: string
  standard: string
  title: string
  edition: string
  section: string
  floridaAuthority: string
  classification: string
  legalStatus: string
  status: string
  priority: string
  access: string
  url: string
  notes: string
}

export type FireServiceLibrary = {
  ok: boolean
  metadata: {
    asOf: string
    requirements: number
    nfpaRows: number
    sources: number
    knowledgeRoot: string
    copyrightNotice: string
  }
  requirements: FireRequirement[]
  nfpa: NfpaRecord[]
  sources: Array<Record<string, string>>
}
