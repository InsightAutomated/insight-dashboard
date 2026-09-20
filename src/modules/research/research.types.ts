export const researchCategories = ['ai-automation', 'small-business', 'competitor-intelligence', 'market-trends', 'client-opportunity', 'tools-platforms', 'fire-ems', 'other'] as const
export type ResearchCategory = typeof researchCategories[number]
export const researchStatuses = ['new', 'reviewing', 'actionable', 'archived'] as const
export type ResearchStatus = typeof researchStatuses[number]
export const researchPriorities = ['low', 'normal', 'high'] as const
export type ResearchPriority = typeof researchPriorities[number]
export type ResearchRecord = { leadId?: string; findings?: ResearchFinding[]; origin?: 'manual' | 'gateway'; id: string; title: string; category: ResearchCategory; status: ResearchStatus; priority: ResearchPriority; tags: string[]; sourceName?: string; sourceUrl?: string; summary: string; keyFindings?: string; businessApplication?: string; createdAt: string; updatedAt: string }
export type ResearchDraft = Omit<ResearchRecord, 'id' | 'createdAt' | 'updatedAt'>
export const researchCategoryLabels: Record<ResearchCategory, string> = { 'ai-automation': 'AI and Automation', 'small-business': 'Small Business', 'competitor-intelligence': 'Competitor Intelligence', 'market-trends': 'Market Trends', 'client-opportunity': 'Client Opportunity', 'tools-platforms': 'Tools and Platforms', 'fire-ems': 'Fire and EMS', other: 'Other' }
export const researchStatusLabels: Record<ResearchStatus, string> = { new: 'New', reviewing: 'Reviewing', actionable: 'Actionable', archived: 'Archived' }

export const findingCategories = ['company', 'leadership', 'services', 'locations', 'customer-journey', 'technology', 'website-problems', 'workflow-problems', 'reviews', 'complaints', 'pain-points', 'automation-opportunities', 'competitors', 'outreach-angle'] as const
export type ResearchFinding = { category: typeof findingCategories[number]; kind: 'fact' | 'inference' | 'unverified'; text: string; sourceUrl?: string }
