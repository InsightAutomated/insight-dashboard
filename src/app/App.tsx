import { WorkspaceBackup } from '../shared/components/WorkspaceBackup'
import { RevenueDashboard } from '../modules/leads/RevenueDashboard'
import { localDate, daysFromToday } from '../modules/leads/lead.rules'
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import '../App.css'
import { ClientSummary, ClientView } from '../modules/clients/ClientView'
import { createClientSearchRecords } from '../modules/clients/client.search'
import type { Client } from '../modules/clients/client.types'
import { useClientDirectory } from '../modules/clients/useClientDirectory'
import { KnowledgeSummaryCard, KnowledgeView, RecentKnowledgeWidget, type KnowledgeIntent } from '../modules/knowledge/KnowledgeView'
import { createKnowledgeSearchRecords } from '../modules/knowledge/knowledge.search'
import { useKnowledgeLibrary } from '../modules/knowledge/useKnowledgeLibrary'
import { LeadPipelineSummary, LeadView } from '../modules/leads/LeadView'
import { leadRepository } from '../modules/leads/lead.repository'
import { commitWorkspaceMutation } from '../shared/cloud/workspaceCoordinator'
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
import { createResearchSearchRecords } from '../modules/research/research.search'
import { useResearch } from '../modules/research/useResearch'
import { TaskCard, TaskView } from '../modules/tasks/TaskView'
import { createTaskSearchRecords } from '../modules/tasks/task.search'
import type { TaskDraft } from '../modules/tasks/task.types'
import { useTasks } from '../modules/tasks/useTasks'
import { insightGateway, isLocalGatewayHost, type GatewayStatus } from '../shared/ai/insightGateway'
import { GlobalSearch } from '../shared/components/GlobalSearch'
import { RecentActivity } from '../shared/components/RecentActivity'
import type { GlobalSearchResult, GlobalSearchSelection } from '../shared/search/globalSearch.types'
import { createActivitySearchRecords, createConversationSearchRecords } from '../shared/search/systemSearch'
import { moduleRegistry, type ModuleId } from './moduleRegistry'

const AssistantView = lazy(() => import('../modules/assistant/AssistantView').then(module => ({ default: module.AssistantView })))
const FireServiceComplianceView = lazy(() => import('../modules/fire-service/FireServiceComplianceView').then(module => ({ default: module.FireServiceComplianceView })))
const CaptureView = lazy(() => import('../modules/gateway/CaptureView').then(module => ({ default: module.CaptureView })))
const SystemView = lazy(() => import('../modules/gateway/SystemView').then(module => ({ default: module.SystemView })))
const ResearchView = lazy(() => import('../modules/research/ResearchView').then(module => ({ default: module.ResearchView })))

const paths: Record<ModuleId, string> = { dashboard: '/dashboard', leads: '/leads', clients: '/clients', projects: '/projects', proposals: '/proposals', tasks: '/tasks', knowledge: '/knowledge', fire_service: '/fire-service', research: '/research', assistant: '/assistant', gateway: '/gateway', capture: '/capture' }
function moduleFromPath(): ModuleId { const entry = Object.entries(paths).find(([, path]) => location.pathname === path || location.pathname.startsWith(`${path}/`)); return (entry?.[0] as ModuleId) ?? 'dashboard' }

function App() {
  const [activeModuleId, setActiveModuleId] = useState<ModuleId>(moduleFromPath)
  const [knowledgeIntent, setKnowledgeIntent] = useState<KnowledgeIntent>(null)
  const [searchSelection, setSearchSelection] = useState<GlobalSearchSelection | null>(() => location.pathname.split('/')[2] ? {module:moduleFromPath() as GlobalSearchSelection['module'],entityId:decodeURIComponent(location.pathname.split('/')[2])} : null)
  const [projectPrefill, setProjectPrefill] = useState<Partial<ProjectDraft> | null>(null)
  const [proposalSourceKey, setProposalSourceKey] = useState<string | null>(null)
  const [taskPrefill, setTaskPrefill] = useState<Partial<TaskDraft> | null>(null)
  const [assistantPrefill, setAssistantPrefill] = useState('')

  useEffect(() => { if (location.pathname === '/') history.replaceState({}, '', '/dashboard'); const handler = () => { setActiveModuleId(moduleFromPath()); const id=location.pathname.split('/')[2];setSearchSelection(id?{module:moduleFromPath() as GlobalSearchSelection['module'],entityId:decodeURIComponent(id)}:null) }; addEventListener('popstate', handler); return () => removeEventListener('popstate', handler) }, [])
  function openModule(moduleId: ModuleId) { setKnowledgeIntent(null); setSearchSelection(null); setProjectPrefill(null); setProposalSourceKey(null); setTaskPrefill(null); if (location.pathname !== paths[moduleId]) history.pushState({}, '', paths[moduleId]); setActiveModuleId(moduleId); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  function openKnowledge(intent: KnowledgeIntent = null) { openModule('knowledge'); setKnowledgeIntent(intent) }
  function openSearchResult(result: GlobalSearchResult) { openModule(result.module); setSearchSelection({ module: result.module, entityId: result.entityId }); history.replaceState({}, '', `${paths[result.module]}/${result.entityId}`) }
  function startProject(source: Lead | Client) { const isLead = 'business' in source; openModule('projects'); setProjectPrefill({ name: `${isLead ? source.business.name : source.company.name} Project`, description: `Automation project for ${isLead ? source.business.name : source.company.name}. Define the desired outcome, scope, and next steps.`, type: 'client', status: 'planned', priority: 'high', owner: 'Steve', clientOrOrganization: isLead ? source.business.name : source.company.name, leadId: isLead ? source.id : undefined, clientId: isLead ? undefined : source.id, valueCents: isLead ? source.pipeline.estimatedValueCents : undefined, schedule: { startDate: localDate() }, tags: ['client-work'] }) }
  function startProposal(type: 'lead' | 'client' | 'project', id: string) { openModule('proposals'); setProposalSourceKey(`${type}:${id}`) }
  async function convertLead(lead: Lead) {
    try {
      const { clientId } = await commitWorkspaceMutation(() => {
        const current = leadRepository.list().find(l=>l.id===lead.id)
        if (!current) throw new Error('Prospect no longer exists.')
        const converted = leadRepository.update(lead.id,{...current,pipeline:{...current.pipeline,stage:'won'}},'Owner marked opportunity won')
        const clientId = converted.revenue?.clientId
        if (!clientId) throw new Error('Starter examples cannot become real clients.')
        return { clientId }
      }, { kind: 'lead.convert', recordId: lead.id })
      openModule('clients'); setSearchSelection({module:'clients',entityId:clientId}); history.replaceState({},'',`/clients/${clientId}`)
    } catch(e) { window.alert(e instanceof Error ? e.message : 'Conversion failed.') }
  }

  function createRelatedTask(type: TaskDraft['relatedType'], id: string, label: string) { openModule('tasks'); setTaskPrefill({ title: `Follow up with ${label}`, relatedType: type, relatedId: id, relatedLabel: label, priority: 'high', status: 'open', dueDate: localDate() }) }
  function openAssistant(prefill = '') { openModule('assistant'); setAssistantPrefill(prefill) }
  function newConversation() { localStorage.removeItem('insight-os.routed-conversation.v1'); localStorage.removeItem('insight-os.routed-session.v1'); openAssistant() }

  const moduleViews: Record<ModuleId, ReactNode> = {
    dashboard: <DashboardView onOpenModule={openModule} onOpenKnowledge={openKnowledge} onSelectSearchResult={openSearchResult} onOpenAssistant={openAssistant} onNewConversation={newConversation} />,
    leads: <LeadView selectedLeadId={searchSelection?.module === 'leads' ? searchSelection.entityId : undefined} onSelectionClear={() => setSearchSelection(null)} onConvertLead={convertLead} onStartProject={startProject} onStartProposal={(lead) => startProposal('lead', lead.id)} onCreateTask={(lead) => createRelatedTask('lead', lead.id, lead.business.name)} />,
    clients: <ClientView selectedClientId={searchSelection?.module === 'clients' ? searchSelection.entityId : undefined} onSelectionClear={() => setSearchSelection(null)} onStartProject={startProject} onStartProposal={(client) => startProposal('client', client.id)} onCreateTask={(client) => createRelatedTask('client', client.id, client.company.name)} />,
    projects: <ProjectView selectedProjectId={searchSelection?.module === 'projects' ? searchSelection.entityId : undefined} onSelectionClear={() => setSearchSelection(null)} projectPrefill={projectPrefill} onStartProposal={(project) => startProposal('project', project.id)} onCreateTask={(project) => createRelatedTask('project', project.id, project.name)} />,
    proposals: <ProposalView selectedProposalId={searchSelection?.module === 'proposals' ? searchSelection.entityId : undefined} onSelectionClear={() => setSearchSelection(null)} initialSourceKey={proposalSourceKey} />,
    tasks: <TaskView prefill={taskPrefill} />,
    knowledge: <KnowledgeView intent={knowledgeIntent} onIntentHandled={() => setKnowledgeIntent(null)} selectedEntryId={searchSelection?.module === 'knowledge' ? searchSelection.entityId : undefined} onSelectionClear={() => setSearchSelection(null)} />,
    fire_service: <FireServiceComplianceView />,
    research: <ResearchView />,
    assistant: <AssistantView initialPrompt={assistantPrefill} onPromptHandled={() => setAssistantPrefill('')} />,
    gateway: <SystemView />,
    capture: <CaptureView />,
  }
  return <div className="app-shell"><header className="topbar"><button className="brand-button" onClick={() => openModule('dashboard')}><span className="eyebrow">INSIGHT AUTOMATED</span><strong>Insight OS</strong></button><div className="user-badge"><span className="status-dot" />Private workspace</div></header><div className="dashboard-layout"><aside className="sidebar"><nav aria-label="Dashboard navigation">{moduleRegistry.map((module) => <button key={module.id} className={`nav-item ${activeModuleId === module.id ? 'active' : ''}`} aria-current={activeModuleId === module.id ? 'page' : undefined} onClick={() => openModule(module.id)}>{module.label}</button>)}</nav></aside><main className="main-content"><Suspense fallback={<section className="panel compact-empty-state">Loading module…</section>}>{moduleViews[activeModuleId]}</Suspense></main></div></div>
}

function DashboardView({ onOpenModule, onOpenKnowledge, onSelectSearchResult, onOpenAssistant, onNewConversation }: { onOpenModule: (module: ModuleId) => void; onOpenKnowledge: (intent?: KnowledgeIntent) => void; onSelectSearchResult: (result: GlobalSearchResult) => void; onOpenAssistant: (prefill?: string) => void; onNewConversation: () => void }) {
  const knowledge = useKnowledgeLibrary(); const leads = useLeadPipeline(); const projects = useProjectPortfolio(); const clients = useClientDirectory(); const proposals = useProposalLibrary(); const tasks = useTasks(); const research = useResearch(); const today = localDate(); const inSevenDays = daysFromToday(7)
  const openTasks = tasks.tasks.filter((task) => !['completed', 'cancelled'].includes(task.status)); const overdueTasks = openTasks.filter((task) => task.dueDate && task.dueDate < today); const dueToday = openTasks.filter((task) => task.dueDate === today); const proposalsAwaiting = proposals.proposals.filter((proposal) => ['ready', 'sent'].includes(proposal.workflow.status)); const expiring = proposals.proposals.filter((proposal) => proposal.identity.expirationDate && proposal.identity.expirationDate >= today && proposal.identity.expirationDate <= inSevenDays && !['accepted', 'declined', 'expired'].includes(proposal.workflow.status)); const activeProjects = projects.projects.filter((project) => project.status === 'active')
  const records = useMemo(() => [...createKnowledgeSearchRecords(knowledge.entries), ...createLeadSearchRecords(leads.leads), ...createProjectSearchRecords(projects.projects), ...createClientSearchRecords(clients.clients), ...createProposalSearchRecords(proposals.proposals), ...createTaskSearchRecords(tasks.tasks), ...createResearchSearchRecords(research.records), ...createActivitySearchRecords(), ...createConversationSearchRecords()], [knowledge.entries, leads.leads, projects.projects, clients.clients, proposals.proposals, tasks.tasks, research.records])
  async function systemAction(kind: 'restart' | 'open') { try { const status = await insightGateway.status(); if (kind === 'restart') await insightGateway.restart(status.utility_token); else await insightGateway.openProject(status.utility_token) } catch (error) { window.alert(error instanceof Error ? error.message : 'The system action failed.') } }
  return <><section className="welcome-section"><p className="eyebrow">TODAY’S COMMAND CENTER</p><h2>What needs your attention?</h2><p>Lead with people. Use technology to make every follow-up and commitment easier to keep.</p></section><RevenueDashboard leads={leads.leads} clients={clients.clients} error={leads.storageError || clients.storageError || tasks.error || proposals.storageError || research.error} /><DashboardHealth onOpen={() => onOpenModule('gateway')} /><GlobalSearch records={records} isLoading={knowledge.isLoading || leads.isLoading || projects.isLoading || clients.isLoading || proposals.isLoading} onSelectResult={onSelectSearchResult} />
    <section className="dashboard-module-tiles"><button className="dashboard-module-tile fire-service-tile" onClick={() => onOpenModule('fire_service')}><span className="eyebrow">REGULATORY LIBRARY</span><strong>Fire Service Compliance</strong><small>Florida laws, administrative rules, OSHA requirements, NFPA incorporations, and training compliance</small><span>Open module →</span></button></section>
    <section className="attention-grid"><AttentionCard urgent title="Overdue tasks" count={overdueTasks.length} onClick={() => onOpenModule('tasks')} /><AttentionCard title="Due today" count={dueToday.length} onClick={() => onOpenModule('tasks')} /><AttentionCard title="Proposals awaiting action" count={proposalsAwaiting.length} onClick={() => onOpenModule('proposals')} /><AttentionCard title="Proposals expiring soon" count={expiring.length} onClick={() => onOpenModule('proposals')} /><AttentionCard title="Active projects" count={activeProjects.length} onClick={() => onOpenModule('projects')} /></section>
    <section className="summary-grid"><ClientSummary total={clients.summary.total} newClients={clients.summary.new} active={clients.summary.active} isLoading={clients.isLoading} hasStorageError={Boolean(clients.storageError)} /><ProjectSummaryCard totalProjects={projects.projects.length} isLoading={projects.isLoading} hasStorageError={Boolean(projects.storageError)} /><KnowledgeSummaryCard entryCount={knowledge.entries.length} isLoading={knowledge.isLoading} hasStorageError={Boolean(knowledge.storageError)} /></section>
    <section className="panel quick-actions-panel"><div className="panel-heading"><p className="eyebrow">QUICK ACTIONS</p><h3>Start the next move</h3></div><div className="quick-actions-list compact"><button className="quick-action-button" onClick={onNewConversation}><strong>New conversation</strong><span>Start fresh with your Chief of Staff</span></button><button className="quick-action-button" onClick={() => onOpenModule('leads')}><strong>Add lead</strong><span>Capture a prospect</span></button><button className="quick-action-button" onClick={() => onOpenModule('tasks')}><strong>Add task</strong><span>Schedule the next action</span></button><button className="quick-action-button" onClick={() => onOpenModule('capture')}><strong>Capture audio</strong><span>Transcribe with local Whisper</span></button><button className="quick-action-button" onClick={() => onOpenAssistant('Search the web for ')}><strong>Search web</strong><span>Use grounded live research</span></button><button className="quick-action-button" onClick={() => systemAction('restart')}><strong>Restart services</strong><span>Refresh the local gateway</span></button><button className="quick-action-button" onClick={() => systemAction('open')}><strong>Open project folder</strong><span>View Insight OS files</span></button></div></section>
    {(overdueTasks.length > 0 || dueToday.length > 0) && <section><div className="panel-heading"><p className="eyebrow">DO NEXT</p><h3>Highest-value task actions</h3></div><div className="task-list">{[...overdueTasks, ...dueToday].slice(0, 5).map((task) => <TaskCard key={task.id} task={task} onEdit={() => onOpenModule('tasks')} onToggle={() => tasks.updateTask(task.id, { ...task, status: 'completed' })} onDelete={() => onOpenModule('tasks')} />)}</div></section>}
    <LeadPipelineSummary totalLeads={leads.leads.length} stageTotals={leads.stageTotals} isLoading={leads.isLoading} hasStorageError={Boolean(leads.storageError)} /><ProjectPortfolioSummary statusTotals={projects.statusTotals} isLoading={projects.isLoading} hasStorageError={Boolean(projects.storageError)} /><ProposalSummary summary={proposals.summary} isLoading={proposals.isLoading} hasStorageError={Boolean(proposals.storageError)} /><RecentKnowledgeWidget entries={knowledge.entries} isLoading={knowledge.isLoading} hasStorageError={Boolean(knowledge.storageError)} onOpenKnowledge={() => onOpenKnowledge()} /><RecentActivity /><WorkspaceBackup /></>
}
function AttentionCard({ title, count, urgent, onClick }: { title: string; count: number; urgent?: boolean; onClick: () => void }) { return <button className={`attention-card ${urgent && count > 0 ? 'urgent' : ''}`} onClick={onClick}><span>{title}</span><strong>{count}</strong><small>View details →</small></button> }
function DashboardHealth({ onOpen }: { onOpen: () => void }) {
  const [status, setStatus] = useState<GatewayStatus | null>(null)
  const localHost = isLocalGatewayHost()
  useEffect(() => { if (localHost) insightGateway.status().then(setStatus).catch(() => setStatus(null)) }, [localHost])
  if (!localHost) return <button className="dashboard-health" onClick={onOpen}><span className="health-indicator failed" /><strong>Windows-only tools unavailable on this device</strong><span>Use the primary Windows host for the private gateway, Qwen, Whisper, files, and system controls</span></button>
  const healthy = status?.gateway === 'Ready' && status.router === 'Ready' && status.qwen === 'Ready'
  return <button className="dashboard-health" onClick={onOpen}><span className={`health-indicator ${healthy ? 'healthy' : status ? 'degraded' : 'failed'}`} /><strong>{healthy ? 'AI systems ready' : status ? 'AI systems need attention' : 'AI gateway offline'}</strong><span>{status ? `${status.workers.length} workers · ${status.model}` : 'Open diagnostics'}</span></button>
}
export default App
