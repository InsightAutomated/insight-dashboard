import { useMemo, useState, type ReactNode } from 'react'
import '../App.css'
import {
  KnowledgeSummaryCard,
  KnowledgeView,
  RecentKnowledgeWidget,
  type KnowledgeIntent,
} from '../modules/knowledge/KnowledgeView'
import { createKnowledgeSearchRecords } from '../modules/knowledge/knowledge.search'
import { useKnowledgeLibrary } from '../modules/knowledge/useKnowledgeLibrary'
import { ClientSummary, ClientView } from '../modules/clients/ClientView'
import { createClientSearchRecords } from '../modules/clients/client.search'
import { useClientDirectory } from '../modules/clients/useClientDirectory'
import {
  LeadPipelineSummary,
  LeadView,
} from '../modules/leads/LeadView'
import { createLeadSearchRecords } from '../modules/leads/lead.search'
import { useLeadPipeline } from '../modules/leads/useLeadPipeline'
import {
  ProjectPortfolioSummary,
  ProjectSummaryCard,
  ProjectView,
} from '../modules/projects/ProjectView'
import { createProjectSearchRecords } from '../modules/projects/project.search'
import { useProjectPortfolio } from '../modules/projects/useProjectPortfolio'
import { ProposalSummary, ProposalView } from '../modules/proposals/ProposalView'
import { createProposalSearchRecords } from '../modules/proposals/proposal.search'
import { useProposalLibrary } from '../modules/proposals/useProposalLibrary'
import { RecentActivity } from '../shared/components/RecentActivity'
import { GlobalSearch } from '../shared/components/GlobalSearch'
import { ViewHeading } from '../shared/components/ViewHeading'
import type {
  GlobalSearchResult,
  GlobalSearchSelection,
} from '../shared/search/globalSearch.types'
import { moduleRegistry, type ModuleId } from './moduleRegistry'

function App() {
  const [activeModuleId, setActiveModuleId] =
    useState<ModuleId>('dashboard')
  const [knowledgeIntent, setKnowledgeIntent] =
    useState<KnowledgeIntent>(null)
  const [searchSelection, setSearchSelection] =
    useState<GlobalSearchSelection | null>(null)

  function openKnowledge(intent: KnowledgeIntent = null) {
    setSearchSelection(null)
    setKnowledgeIntent(intent)
    setActiveModuleId('knowledge')
  }

  function openSearchResult(result: GlobalSearchResult) {
    setKnowledgeIntent(null)
    setSearchSelection({
      module: result.module,
      entityId: result.entityId,
    })
    setActiveModuleId(result.module)
  }

  function openModule(moduleId: ModuleId) {
    setKnowledgeIntent(null)
    setSearchSelection(null)
    setActiveModuleId(moduleId)
  }

  const moduleViews: Record<ModuleId, ReactNode> = {
    dashboard: (
      <DashboardView
        onOpenKnowledge={() => openKnowledge()}
        onAddKnowledge={() => openKnowledge('create')}
        onSearchKnowledge={() => openKnowledge('search')}
        onSelectSearchResult={openSearchResult}
      />
    ),
    leads: (
      <LeadView
        selectedLeadId={
          searchSelection?.module === 'leads'
            ? searchSelection.entityId
            : undefined
        }
        onSelectionClear={() => setSearchSelection(null)}
      />
    ),
    clients: (
      <ClientView
        selectedClientId={
          searchSelection?.module === 'clients'
            ? searchSelection.entityId
            : undefined
        }
        onSelectionClear={() => setSearchSelection(null)}
      />
    ),
    projects: (
      <ProjectView
        selectedProjectId={
          searchSelection?.module === 'projects'
            ? searchSelection.entityId
            : undefined
        }
        onSelectionClear={() => setSearchSelection(null)}
      />
    ),
    proposals: (
      <ProposalView
        selectedProposalId={
          searchSelection?.module === 'proposals'
            ? searchSelection.entityId
            : undefined
        }
        onSelectionClear={() => setSearchSelection(null)}
      />
    ),
    knowledge: (
      <KnowledgeView
        intent={knowledgeIntent}
        onIntentHandled={() => setKnowledgeIntent(null)}
        selectedEntryId={
          searchSelection?.module === 'knowledge'
            ? searchSelection.entityId
            : undefined
        }
        onSelectionClear={() => setSearchSelection(null)}
      />
    ),
    research: <ResearchView />,
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">INSIGHT AUTOMATED</p>
          <h1>Insight Dashboard</h1>
        </div>

        <div className="user-badge">
          <span className="status-dot" />
          Steve
        </div>
      </header>

      <div className="dashboard-layout">
        <aside className="sidebar">
          <nav aria-label="Dashboard navigation">
            {moduleRegistry.map((module) => (
              <button
                key={module.id}
                className={`nav-item ${activeModuleId === module.id ? 'active' : ''}`}
                type="button"
                aria-current={
                  activeModuleId === module.id ? 'page' : undefined
                }
                onClick={() => openModule(module.id)}
              >
                {module.label}
              </button>
            ))}
          </nav>
        </aside>

        <main className="main-content">{moduleViews[activeModuleId]}</main>
      </div>
    </div>
  )
}

function DashboardView({
  onOpenKnowledge,
  onAddKnowledge,
  onSearchKnowledge,
  onSelectSearchResult,
}: {
  onOpenKnowledge: () => void
  onAddKnowledge: () => void
  onSearchKnowledge: () => void
  onSelectSearchResult: (result: GlobalSearchResult) => void
}) {
  const { entries, isLoading, storageError } = useKnowledgeLibrary()
  const {
    leads,
    stageTotals: leadStageTotals,
    isLoading: leadsAreLoading,
    storageError: leadStorageError,
  } = useLeadPipeline()
  const {
    projects,
    statusTotals: projectStatusTotals,
    isLoading: projectsAreLoading,
    storageError: projectStorageError,
  } = useProjectPortfolio()
  const {
    clients,
    summary: clientSummary,
    isLoading: clientsAreLoading,
    storageError: clientStorageError,
  } = useClientDirectory()
  const {
    proposals,
    summary: proposalSummary,
    isLoading: proposalsAreLoading,
    storageError: proposalStorageError,
  } = useProposalLibrary()
  const globalSearchRecords = useMemo(
    () => [
      ...createKnowledgeSearchRecords(entries),
      ...createLeadSearchRecords(leads),
      ...createProjectSearchRecords(projects),
      ...createClientSearchRecords(clients),
      ...createProposalSearchRecords(proposals),
    ],
    [clients, entries, leads, projects, proposals],
  )

  return (
    <>
      <section className="welcome-section">
        <p className="eyebrow">COMMAND CENTER</p>
        <h2>Good evening, Steve.</h2>
        <p>
          This is where we will manage Insight Automated’s clients, projects,
          workflows, and AI tools.
        </p>
      </section>

      <GlobalSearch
        records={globalSearchRecords}
        isLoading={
          isLoading ||
          leadsAreLoading ||
          projectsAreLoading ||
          clientsAreLoading ||
          proposalsAreLoading
        }
        onSelectResult={onSelectSearchResult}
      />

      <section className="summary-grid">
        <ClientSummary
          total={clientSummary.total}
          newClients={clientSummary.new}
          active={clientSummary.active}
          isLoading={clientsAreLoading}
          hasStorageError={Boolean(clientStorageError)}
        />

        <ProjectSummaryCard
          totalProjects={projects.length}
          isLoading={projectsAreLoading}
          hasStorageError={Boolean(projectStorageError)}
        />

        <article className="summary-card">
          <span>Automations Running</span>
          <strong>0</strong>
        </article>

        <KnowledgeSummaryCard
          entryCount={entries.length}
          isLoading={isLoading}
          hasStorageError={Boolean(storageError)}
        />
      </section>

      <LeadPipelineSummary
        totalLeads={leads.length}
        stageTotals={leadStageTotals}
        isLoading={leadsAreLoading}
        hasStorageError={Boolean(leadStorageError)}
      />

      <ProjectPortfolioSummary
        statusTotals={projectStatusTotals}
        isLoading={projectsAreLoading}
        hasStorageError={Boolean(projectStorageError)}
      />

      <ProposalSummary
        summary={proposalSummary}
        isLoading={proposalsAreLoading}
        hasStorageError={Boolean(proposalStorageError)}
      />

      <section className="panel quick-actions-panel">
        <div className="panel-heading">
          <p className="eyebrow">QUICK ACTIONS</p>
          <h3>Get Started</h3>
        </div>

        <div className="quick-actions-list">
          <button
            className="quick-action-button"
            type="button"
            onClick={onAddKnowledge}
          >
            <strong>Add Knowledge</strong>
            <span>Capture a new insight in the Knowledge Engine</span>
          </button>

          {!isLoading && !storageError && entries.length > 0 && (
            <button
              className="quick-action-button"
              type="button"
              onClick={onSearchKnowledge}
            >
              <strong>Search Knowledge ({entries.length})</strong>
              <span>Find an entry by title, summary, or tag</span>
            </button>
          )}
        </div>
      </section>

      <RecentKnowledgeWidget
        entries={entries}
        isLoading={isLoading}
        hasStorageError={Boolean(storageError)}
        onOpenKnowledge={onOpenKnowledge}
      />

      <RecentActivity />
    </>
  )
}

function ResearchView() {
  return (
    <>
      <ViewHeading
        eyebrow="KNOWLEDGE SYSTEM"
        title="Research Intelligence"
        description="This area will eventually store YouTube transcripts, tool research, marketing strategies, and AI insights."
      />

      <section className="panel empty-state">
        <p className="eyebrow">RESEARCH LIBRARY</p>
        <h3>No research has been added yet</h3>
        <p>New intelligence will appear here as it is collected and organized.</p>
      </section>
    </>
  )
}

export default App
