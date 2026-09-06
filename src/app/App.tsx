import { useEffect, useMemo, useState, type ReactNode } from 'react'
import '../App.css'
import { AssistantView } from '../modules/assistant/AssistantView'
import { ClientSummary, ClientView } from '../modules/clients/ClientView'
import { clientRepository } from '../modules/clients/client.repository'
import { createClientSearchRecords } from '../modules/clients/client.search'
import type { Client, ClientDraft } from '../modules/clients/client.types'
import { useClientDirectory } from '../modules/clients/useClientDirectory'
import { KnowledgeSummaryCard, KnowledgeView, RecentKnowledgeWidget, type KnowledgeIntent } from '../modules/knowledge/KnowledgeView'
import { createKnowledgeSearchRecords } from '../modules/knowledge/knowledge.search'
import { useKnowledgeLibrary } from '../modules/knowledge/useKnowledgeLibrary'
import { LeadPipelineSummary, LeadView } from '../modules/leads/LeadView'
import { leadRepository } from '../modules/leads/lead.repository'
import { createLeadSearchRecords } from '../modules/leads/lead.search'
import type { Lead } from '../modules/leads/lead.types'
import { useLeadPipeline } from '../modules/leads/useLeadPipeline'
import { ProjectPortfolioSummary, ProjectSummaryCard, ProjectView } from '../modules/projects/ProjectView'
import { createProjectSearchRecords } from '../modules/projects/project.search'
import type { ProjectDraft } from '../modules/projects/project.types'
import { useProjectPortfolio } from '../modules/projects/useProjectPortfolio'
import { ProposalSummary, ProposalView } from '../modules/proposals/ProposalView'
import { createProposalSearchRecords } from '../modules/proposals/proposal.search'
import { useProposalLibrary } from '../modules/proposals/useProposalLibrary'
import { ResearchView } from '../modules/research/ResearchView'
import { createResearchSearchRecords } from '../modules/research/research.search'
import { useResearch } from '../modules/research/useResearch'
import { TaskCard, TaskView } from '../modules/tasks/TaskView'
import { createTaskSearchRecords } from '../modules/tasks/task.search'
import type { TaskDraft } from '../modules/tasks/task.types'
import { useTasks } from '../modules/tasks/useTasks'
import { activityService } from '../shared/activity/activity.service'
import { GlobalSearch } from '../shared/components/GlobalSearch'
import { RecentActivity } from '../shared/components/RecentActivity'
import type { GlobalSearchResult, GlobalSearchSelection } from '../shared/search/globalSearch.types'
import { moduleRegistry, type ModuleId } from './moduleRegistry'

const paths: Record<ModuleId, string> = { dashboard: '/dashboard', leads: '/leads', clients: '/clients', projects: '/projects', proposals: '/proposals', tasks: '/tasks', knowledge: '/knowledge', research: '/research', assistant: '/assistant' }
function moduleFromPath(): ModuleId { const entry = Object.entries(paths).find(([, path]) => location.pathname === path || location.pathname.startsWith(`${path}/`)); return (entry?.[0] as ModuleId) ?? 'dashboard' }

function App() {
  const [activeModuleId, setActiveModuleId] = useState<ModuleId>(moduleFromPath)
  const [knowledgeIntent, setKnowledgeIntent] = useState<KnowledgeIntent>(null)
  const [searchSelection, setSearchSelection] = useState<GlobalSearchSelection | null>(null)
  const [projectPrefill, setProjectPrefill] = useState<Partial<ProjectDraft> | null>(null)
  const [proposalSourceKey, setProposalSourceKey] = useState<string | null>(null)
  const [taskPrefill, setTaskPrefill] = useState<Partial<TaskDraft> | null>(null)

  useEffect(() => { if (location.pathname === '/') history.replaceState({}, '', '/dashboard'); const handler = () => setActiveModuleId(moduleFromPath()); addEventListener('popstate', handler); return () => removeEventListener('popstate', handler) }, [])
  function openModule(moduleId: ModuleId) { setKnowledgeIntent(null); setSearchSelection(null); setProjectPrefill(null); setProposalSourceKey(null); setTaskPrefill(null); if (location.pathname !== paths[moduleId]) history.pushState({}, '', paths[moduleId]); setActiveModuleId(moduleId); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  function openKnowledge(intent: KnowledgeIntent = null) { openModule('knowledge'); setKnowledgeIntent(intent) }
  function openSearchResult(result: GlobalSearchResult) { openModule(result.module); setSearchSelection({ module: result.module, entityId: result.entityId }); history.replaceState({}, '', `${paths[result.module]}/${result.entityId}`) }
  function startProject(source: Lead | Client) { const isLead = 'business' in source; openModule('projects'); setProjectPrefill({ name: `${isLead ? source.business.name : source.company.name} Project`, description: `Automation project for ${isLead ? source.business.name : source.company.name}. Define the desired outcome, scope, and next steps.`, type: 'client', status: 'planned', priority: 'high', owner: 'Steve', clientOrOrganization: isLead ? source.business.name : source.company.name, leadId: isLead ? source.id : undefined, clientId: isLead ? undefined : source.id, valueCents: isLead ? source.pipeline.estimatedValueCents : undefined, schedule: { startDate: new Date().toISOString().slice(0, 10) }, tags: ['client-work'] }) }
  function startProposal(type: 'lead' | 'client' | 'project', id: string) { openModule('proposals'); setProposalSourceKey(`${type}:${id}`) }
  function convertLead(lead: Lead) {
    const names = (lead.primaryContact.name ?? 'Primary Contact').trim().split(/\s+/); const draft: ClientDraft = { company: { name: lead.business.name, industry: lead.business.industry, website: lead.business.website, city: lead.business.city, state: lead.business.state }, primaryContact: { firstName: names[0] ?? 'Primary', lastName: names.slice(1).join(' ') || 'Contact', email: lead.primaryContact.email, cellPhone: lead.primaryContact.phone }, relationshipProfile: { about: lead.business.notes }, personalProfile: {}, businessProfile: { currentChallenges: lead.business.notes }, insightRelationship: { clientSince: new Date().toISOString().slice(0, 10), referralSource: lead.provenance.sourceLabel ?? lead.provenance.kind, notes: `Converted from lead ${lead.business.name}.` }, status: 'active', health: 'healthy', provenance: { kind: 'manual', sourceLabel: 'Lead conversion', externalId: lead.id } }
    try { const client = clientRepository.create(draft); leadRepository.update(lead.id, { business: lead.business, primaryContact: lead.primaryContact, provenance: lead.provenance, pipeline: { ...lead.pipeline, stage: 'won', status: 'archived' } }); activityService.recordLeadConverted({ entityId: lead.id, title: lead.business.name, description: `Converted to client ${client.company.name}` }); openModule('clients'); setSearchSelection({ module: 'clients', entityId: client.id }); history.replaceState({}, '', `/clients/${client.id}`) } catch (error) { window.alert(error instanceof Error ? error.message : 'The lead could not be converted.') }
  }
  function createRelatedTask(type: TaskDraft['relatedType'], id: string, label: string) { openModule('tasks'); setTaskPrefill({ title: `Follow up with ${label}`, relatedType: type, relatedId: id, relatedLabel: label, priority: 'high', status: 'open', dueDate: new Date().toISOString().slice(0, 10) }) }

  const moduleViews: Record<ModuleId, ReactNode> = {
    dashboard: <DashboardView onOpenModule={openModule} onOpenKnowledge={openKnowledge} onSelectSearchResult={openSearchResult} />,
    leads: <LeadView selectedLeadId={searchSelection?.module === 'leads' ? searchSelection.entityId : undefined} onSelectionClear={() => setSearchSelection(null)} onConvertLead={convertLead} onStartProject={startProject} onStartProposal={(lead) => startProposal('lead', lead.id)} onCreateTask={(lead) => createRelatedTask('lead', lead.id, lead.business.name)} />,
    clients: <ClientView selectedClientId={searchSelection?.module === 'clients' ? searchSelection.entityId : undefined} onSelectionClear={() => setSearchSelection(null)} onStartProject={startProject} onStartProposal={(client) => startProposal('client', client.id)} onCreateTask={(client) => createRelatedTask('client', client.id, client.company.name)} />,
    projects: <ProjectView selectedProjectId={searchSelection?.module === 'projects' ? searchSelection.entityId : undefined} onSelectionClear={() => setSearchSelection(null)} projectPrefill={projectPrefill} onStartProposal={(project) => startProposal('project', project.id)} onCreateTask={(project) => createRelatedTask('project', project.id, project.name)} />,
    proposals: <ProposalView selectedProposalId={searchSelection?.module === 'proposals' ? searchSelection.entityId : undefined} onSelectionClear={() => setSearchSelection(null)} initialSourceKey={proposalSourceKey} />,
    tasks: <TaskView prefill={taskPrefill} />,
    knowledge: <KnowledgeView intent={knowledgeIntent} onIntentHandled={() => setKnowledgeIntent(null)} selectedEntryId={searchSelection?.module === 'knowledge' ? searchSelection.entityId : undefined} onSelectionClear={() => setSearchSelection(null)} />,
    research: <ResearchView />,
    assistant: <AssistantView />,
  }
  return <div className="app-shell"><header className="topbar"><button className="brand-button" onClick={() => openModule('dashboard')}><span className="eyebrow">INSIGHT AUTOMATED</span><strong>Insight OS</strong></button><div className="user-badge"><span className="status-dot" />Local workspace</div></header><div className="dashboard-layout"><aside className="sidebar"><nav aria-label="Dashboard navigation">{moduleRegistry.map((module) => <button key={module.id} className={`nav-item ${activeModuleId === module.id ? 'active' : ''}`} aria-current={activeModuleId === module.id ? 'page' : undefined} onClick={() => openModule(module.id)}>{module.label}</button>)}</nav></aside><main className="main-content">{moduleViews[activeModuleId]}</main></div></div>
}

function DashboardView({ onOpenModule, onOpenKnowledge, onSelectSearchResult }: { onOpenModule: (module: ModuleId) => void; onOpenKnowledge: (intent?: KnowledgeIntent) => void; onSelectSearchResult: (result: GlobalSearchResult) => void }) {
  const knowledge = useKnowledgeLibrary(); const leads = useLeadPipeline(); const projects = useProjectPortfolio(); const clients = useClientDirectory(); const proposals = useProposalLibrary(); const tasks = useTasks(); const research = useResearch(); const today = new Date().toISOString().slice(0, 10); const inSevenDays = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  const openTasks = tasks.tasks.filter((task) => !['completed', 'cancelled'].includes(task.status)); const overdueTasks = openTasks.filter((task) => task.dueDate && task.dueDate < today); const dueToday = openTasks.filter((task) => task.dueDate === today); const overdueLeads = leads.leads.filter((lead) => lead.pipeline.nextFollowUpDate && lead.pipeline.nextFollowUpDate < today && !['won', 'lost', 'inactive'].includes(lead.pipeline.stage)); const upcomingLeads = leads.leads.filter((lead) => lead.pipeline.nextFollowUpDate && lead.pipeline.nextFollowUpDate >= today && lead.pipeline.nextFollowUpDate <= inSevenDays); const noNextAction = leads.leads.filter((lead) => !lead.pipeline.nextAction && !['won', 'lost', 'inactive'].includes(lead.pipeline.stage)); const proposalsAwaiting = proposals.proposals.filter((proposal) => ['ready', 'sent'].includes(proposal.workflow.status)); const expiring = proposals.proposals.filter((proposal) => proposal.identity.expirationDate && proposal.identity.expirationDate >= today && proposal.identity.expirationDate <= inSevenDays && !['accepted', 'declined', 'expired'].includes(proposal.workflow.status)); const activeProjects = projects.projects.filter((project) => project.status === 'active'); const pipelineValue = leads.leads.filter((lead) => !['won', 'lost', 'inactive'].includes(lead.pipeline.stage)).reduce((sum, lead) => sum + (lead.pipeline.estimatedValueCents ?? 0), 0); const wonRevenue = leads.leads.filter((lead) => lead.pipeline.stage === 'won').reduce((sum, lead) => sum + (lead.pipeline.estimatedValueCents ?? 0), 0)
  const records = useMemo(() => [...createKnowledgeSearchRecords(knowledge.entries), ...createLeadSearchRecords(leads.leads), ...createProjectSearchRecords(projects.projects), ...createClientSearchRecords(clients.clients), ...createProposalSearchRecords(proposals.proposals), ...createTaskSearchRecords(tasks.tasks), ...createResearchSearchRecords(research.records)], [knowledge.entries, leads.leads, projects.projects, clients.clients, proposals.proposals, tasks.tasks, research.records])
  return <><section className="welcome-section"><p className="eyebrow">TODAY’S COMMAND CENTER</p><h2>What needs your attention?</h2><p>Lead with people. Use technology to make every follow-up and commitment easier to keep.</p></section><GlobalSearch records={records} isLoading={knowledge.isLoading || leads.isLoading || projects.isLoading || clients.isLoading || proposals.isLoading} onSelectResult={onSelectSearchResult} />
    <section className="attention-grid"><AttentionCard urgent title="Overdue tasks" count={overdueTasks.length} onClick={() => onOpenModule('tasks')} /><AttentionCard urgent title="Overdue follow-ups" count={overdueLeads.length} onClick={() => onOpenModule('leads')} /><AttentionCard title="Due today" count={dueToday.length} onClick={() => onOpenModule('tasks')} /><AttentionCard title="Upcoming follow-ups" count={upcomingLeads.length} onClick={() => onOpenModule('leads')} /><AttentionCard title="Leads needing next action" count={noNextAction.length} onClick={() => onOpenModule('leads')} /><AttentionCard title="Proposals awaiting action" count={proposalsAwaiting.length} onClick={() => onOpenModule('proposals')} /><AttentionCard title="Proposals expiring soon" count={expiring.length} onClick={() => onOpenModule('proposals')} /><AttentionCard title="Active projects" count={activeProjects.length} onClick={() => onOpenModule('projects')} /></section>
    <section className="summary-grid"><article className="summary-card"><span>Pipeline value</span><strong>{money(pipelineValue)}</strong></article><article className="summary-card success-card"><span>Won revenue</span><strong>{money(wonRevenue)}</strong></article><ClientSummary total={clients.summary.total} newClients={clients.summary.new} active={clients.summary.active} isLoading={clients.isLoading} hasStorageError={Boolean(clients.storageError)} /><ProjectSummaryCard totalProjects={projects.projects.length} isLoading={projects.isLoading} hasStorageError={Boolean(projects.storageError)} /><KnowledgeSummaryCard entryCount={knowledge.entries.length} isLoading={knowledge.isLoading} hasStorageError={Boolean(knowledge.storageError)} /></section>
    <section className="panel quick-actions-panel"><div className="panel-heading"><p className="eyebrow">QUICK ACTIONS</p><h3>Move revenue forward</h3></div><div className="quick-actions-list"><button className="quick-action-button" onClick={() => onOpenModule('leads')}><strong>Quick-add lead</strong><span>Capture a prospect while it is fresh</span></button><button className="quick-action-button" onClick={() => onOpenModule('tasks')}><strong>Quick-add task</strong><span>Schedule the next action</span></button><button className="quick-action-button" onClick={() => onOpenModule('proposals')}><strong>Quick-create proposal</strong><span>Turn an opportunity into a clear offer</span></button></div></section>
    {(overdueTasks.length > 0 || dueToday.length > 0) && <section><div className="panel-heading"><p className="eyebrow">DO NEXT</p><h3>Highest-value task actions</h3></div><div className="task-list">{[...overdueTasks, ...dueToday].slice(0, 5).map((task) => <TaskCard key={task.id} task={task} onEdit={() => onOpenModule('tasks')} onToggle={() => tasks.updateTask(task.id, { ...task, status: 'completed' })} onDelete={() => onOpenModule('tasks')} />)}</div></section>}
    <LeadPipelineSummary totalLeads={leads.leads.length} stageTotals={leads.stageTotals} isLoading={leads.isLoading} hasStorageError={Boolean(leads.storageError)} /><ProjectPortfolioSummary statusTotals={projects.statusTotals} isLoading={projects.isLoading} hasStorageError={Boolean(projects.storageError)} /><ProposalSummary summary={proposals.summary} isLoading={proposals.isLoading} hasStorageError={Boolean(proposals.storageError)} /><RecentKnowledgeWidget entries={knowledge.entries} isLoading={knowledge.isLoading} hasStorageError={Boolean(knowledge.storageError)} onOpenKnowledge={() => onOpenKnowledge()} /><RecentActivity /></>
}
function AttentionCard({ title, count, urgent, onClick }: { title: string; count: number; urgent?: boolean; onClick: () => void }) { return <button className={`attention-card ${urgent && count > 0 ? 'urgent' : ''}`} onClick={onClick}><span>{title}</span><strong>{count}</strong><small>View details →</small></button> }
function money(cents: number) { return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(cents / 100) }
export default App
