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
import {
  LeadPipelineSummary,
  LeadView,
} from '../modules/leads/LeadView'
import { createLeadSearchRecords } from '../modules/leads/lead.search'
import { useLeadPipeline } from '../modules/leads/useLeadPipeline'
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
    clients: <ClientsView />,
    projects: <ProjectsView />,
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
  const globalSearchRecords = useMemo(
    () => [
      ...createKnowledgeSearchRecords(entries),
      ...createLeadSearchRecords(leads),
    ],
    [entries, leads],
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
        isLoading={isLoading || leadsAreLoading}
        onSelectResult={onSelectSearchResult}
      />

      <section className="summary-grid">
        <article className="summary-card">
          <span>Active Clients</span>
          <strong>1</strong>
        </article>

        <article className="summary-card">
          <span>Open Projects</span>
          <strong>2</strong>
        </article>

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

      <section className="panel">
        <div className="panel-heading">
          <p className="eyebrow">CURRENT WORK</p>
          <h3>Active Projects</h3>
        </div>

        <div className="project-row">
          <div>
            <strong>Team Fracture Website</strong>
            <p>Website, checkout, and launch preparation</p>
          </div>
          <span>65%</span>
        </div>

        <div className="project-row">
          <div>
            <strong>Insight Dashboard</strong>
            <p>Building the business operating system</p>
          </div>
          <span>10%</span>
        </div>
      </section>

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

function ClientsView() {
  return (
    <>
      <ViewHeading
        eyebrow="CLIENT RELATIONSHIPS"
        title="Clients"
        description="A focused view of active client work and delivery progress."
      />

      <section className="panel">
        <div className="panel-heading panel-heading-row">
          <div>
            <p className="eyebrow">CLIENT</p>
            <h3>Team Fracture</h3>
          </div>
          <span className="status-label">Active client</span>
        </div>

        <ProgressRow
          title="Team Fracture Website"
          description="Website, checkout, and launch preparation"
          progress={65}
        />
      </section>
    </>
  )
}

function ProjectsView() {
  return (
    <>
      <ViewHeading
        eyebrow="DELIVERY PIPELINE"
        title="Projects"
        description="Track current priorities and the work planned for Insight Automated."
      />

      <section className="panel">
        <div className="panel-heading">
          <p className="eyebrow">ALL WORK</p>
          <h3>Project Portfolio</h3>
        </div>

        <ProgressRow
          title="Team Fracture Website"
          description="Website, checkout, and launch preparation"
          progress={65}
        />
        <ProgressRow
          title="Insight Dashboard"
          description="Building the business operating system"
          progress={10}
        />
        <div className="project-row">
          <div>
            <strong>Discovery Agent</strong>
            <p>Research and discovery workflow</p>
          </div>
          <span className="planned-label">Planned</span>
        </div>
      </section>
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

function ProgressRow({
  title,
  description,
  progress,
}: {
  title: string
  description: string
  progress: number
}) {
  return (
    <div className="project-row progress-row">
      <div className="project-details">
        <strong>{title}</strong>
        <p>{description}</p>
        <div className="progress-track" aria-hidden="true">
          <span style={{ width: `${progress}%` }} />
        </div>
      </div>
      <span>{progress}%</span>
    </div>
  )
}

export default App
