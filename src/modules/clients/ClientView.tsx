import { ViewHeading } from '../../shared/components/ViewHeading'
import { ClientCard } from './components/ClientCard'
import { ClientFilters } from './components/ClientFilters'
import { ClientForm } from './components/ClientForm'
import { useClientDirectory } from './useClientDirectory'

export function ClientView({
  selectedClientId,
  onSelectionClear,
}: {
  selectedClientId?: string
  onSelectionClear?: () => void
}) {
  const directory = useClientDirectory()

  return (
    <>
      <ViewHeading
        eyebrow="CLIENT RELATIONSHIPS"
        title="Clients"
        description="Remember the people behind the work, strengthen relationships, and serve every client with greater care."
      />

      {directory.storageError && (
        <div className="error-banner" role="alert">
          <strong>Storage problem</strong>
          <span>{directory.storageError}</span>
        </div>
      )}

      <div className="client-layout">
        <section className="panel client-form-panel">
          <ClientForm onSubmit={directory.addClient} />
        </section>

        <section className="client-directory" aria-label="Client directory">
          <ClientFilters
            query={directory.query}
            statusFilter={directory.statusFilter}
            industryFilter={directory.industryFilter}
            industries={directory.industries}
            resultCount={directory.filteredClients.length}
            onQueryChange={(query) => {
              onSelectionClear?.()
              directory.setQuery(query)
            }}
            onStatusChange={(status) => {
              onSelectionClear?.()
              directory.setStatusFilter(status)
            }}
            onIndustryChange={(industry) => {
              onSelectionClear?.()
              directory.setIndustryFilter(industry)
            }}
          />

          {directory.isLoading ? (
            <div className="panel compact-empty-state">Loading clients…</div>
          ) : directory.filteredClients.length > 0 ? (
            <div className="client-list">
              {directory.filteredClients.map((client) => (
                <ClientCard
                  key={client.id}
                  client={client}
                  isSelected={client.id === selectedClientId}
                />
              ))}
            </div>
          ) : (
            <div className="panel compact-empty-state">
              <h3>{directory.clients.length === 0 ? 'No clients yet' : 'No matching clients'}</h3>
              <p>
                {directory.clients.length === 0
                  ? 'Add your first client when you are ready to begin the relationship directory.'
                  : 'Adjust your search or filters to see more clients.'}
              </p>
            </div>
          )}
        </section>
      </div>
    </>
  )
}

export function ClientSummary({
  total,
  newClients,
  active,
  isLoading,
  hasStorageError,
}: {
  total: number
  newClients: number
  active: number
  isLoading: boolean
  hasStorageError: boolean
}) {
  const unavailable = isLoading || hasStorageError

  return (
    <article className="summary-card client-summary-card">
      <span>Client Summary</span>
      <div className="client-summary-values">
        <div><strong>{unavailable ? '—' : total}</strong><small>Total</small></div>
        <div><strong>{unavailable ? '—' : newClients}</strong><small>New</small></div>
        <div><strong>{unavailable ? '—' : active}</strong><small>Active</small></div>
      </div>
    </article>
  )
}
