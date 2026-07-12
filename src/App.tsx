import './App.css'

function App() {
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
          <nav>
            <button className="nav-item active">Dashboard</button>
            <button className="nav-item">Clients</button>
            <button className="nav-item">Projects</button>
            <button className="nav-item">Automations</button>
            <button className="nav-item">AI Assistant</button>
            <button className="nav-item">Settings</button>
          </nav>
        </aside>

        <main className="main-content">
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
        </main>
      </div>
    </div>
  )
}

export default App