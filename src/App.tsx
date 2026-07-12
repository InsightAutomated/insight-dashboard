import { useState } from 'react'
import './App.css'

type View = 'Dashboard' | 'Clients' | 'Projects' | 'Research'

function App() {
  const [activeView, setActiveView] = useState<View>('Dashboard')
  const views: View[] = ['Dashboard', 'Clients', 'Projects', 'Research']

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
            {views.map((view) => (
              <button
                key={view}
                className={`nav-item ${activeView === view ? 'active' : ''}`}
                type="button"
                aria-current={activeView === view ? 'page' : undefined}
                onClick={() => setActiveView(view)}
              >
                {view}
              </button>
            ))}
          </nav>
        </aside>

        <main className="main-content">
          {activeView === 'Dashboard' && <DashboardView />}
          {activeView === 'Clients' && <ClientsView />}
          {activeView === 'Projects' && <ProjectsView />}
          {activeView === 'Research' && <ResearchView />}
        </main>
      </div>
    </div>
  )
}

function DashboardView() {
  return (
    <>
          <section className="welcome-section">
            <p className="eyebrow">COMMAND CENTER</p>
            <h2>Good evening, Steve.</h2>
            <p>
              This is where we will manage Insight Automated’s clients,
              projects, workflows, and AI tools.
            </p>
          </section>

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
          </section>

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

function ViewHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string
  title: string
  description: string
}) {
  return (
    <section className="welcome-section">
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <p>{description}</p>
    </section>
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
