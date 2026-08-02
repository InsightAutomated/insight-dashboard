import { ViewHeading } from '../../shared/components/ViewHeading'
import { ClientCard } from './components/ClientCard'
import { ClientFilters } from './components/ClientFilters'
import { ClientForm } from './components/ClientForm'
import { useClientDirectory } from './useClientDirectory'
import type { Client } from './client.types'

export function ClientView({
  selectedClientId,
  onSelectionClear,
  initialClientDraft,
  onStartProject,
  onStartProposal,
  onCreateTask,
}: {
  selectedClientId?: string
  onSelectionClear?: () => void
  initialClientDraft?: Client | null
  onStartProject?: (client: Client) => void
  onStartProposal?: (client: Client) => void
  onCreateTask?: (client: Client) => void
}) {
  const directory = useClientDirectory()
  const [editingClient, setEditingClient] = useState<Client | null>(initialClientDraft ?? null)
  const [sort, setSort] = useState<'updated' | 'name' | 'status'>('updated')
  const sortedClients = [...directory.filteredClients].sort((a, b) => sort === 'name' ? a.company.name.localeCompare(b.company.name) : sort === 'status' ? a.status.localeCompare(b.status) : b.updatedAt.localeCompare(a.updatedAt))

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
          <ClientForm key={editingClient?.id ?? 'new'} initialClient={editingClient} onCancel={() => setEditingClient(null)} onSubmit={(draft) => editingClient ? directory.updateClient(editingClient.id, draft) : directory.addClient(draft)} />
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
          <div className="toolbar-row"><label className="field inline-field"><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="updated">Recently updated</option><option value="name">Company name</option><option value="status">Status</option></select></label></div>

          {directory.isLoading ? (
            <div className="panel compact-empty-state">Loading clients…</div>
          ) : sortedClients.length > 0 ? (
            <div className="client-list">
              {sortedClients.map((client) => (
                <ClientCard
                  key={client.id}
                  client={client}
                  isSelected={client.id === selectedClientId}
                  onEdit={() => setEditingClient(client)}
                  onDelete={() => { if (window.confirm(`Delete ${client.company.name}? This cannot be undone.`)) directory.deleteClient(client.id) }}
                  onStartProject={() => onStartProject?.(client)}
                  onStartProposal={() => onStartProposal?.(client)}
                  onCreateTask={() => onCreateTask?.(client)}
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
import { useState } from 'react'
