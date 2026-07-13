import type { GlobalSearchRecord } from '../../shared/search/globalSearch.types'
import {
  clientHealthLabels,
  clientStatusLabels,
  preferredContactMethodLabels,
  type Client,
} from './client.types'

export function getClientSearchText(client: Client) {
  const values = [
    ...Object.values(client.company),
    ...Object.values(client.primaryContact),
    ...Object.values(client.relationshipProfile),
    ...Object.values(client.personalProfile),
    ...Object.values(client.businessProfile),
    ...Object.values(client.insightRelationship),
    client.status,
    clientStatusLabels[client.status],
    client.health,
    client.health ? clientHealthLabels[client.health] : undefined,
    client.primaryContact.preferredContactMethod
      ? preferredContactMethodLabels[client.primaryContact.preferredContactMethod]
      : undefined,
  ]

  return values.filter(Boolean).join(' ').toLowerCase()
}

export function createClientSearchRecords(
  clients: Client[],
): GlobalSearchRecord[] {
  return clients.map((client) => {
    const contactName = [
      client.primaryContact.firstName,
      client.primaryContact.lastName,
    ].join(' ')
    const location = [client.company.city, client.company.state]
      .filter(Boolean)
      .join(', ')
    const context = [
      contactName,
      client.company.industry,
      location,
      clientStatusLabels[client.status],
    ]
      .filter(Boolean)
      .join(' · ')

    return {
      id: `clients:${client.id}`,
      entityId: client.id,
      module: 'clients',
      resultType: 'client',
      title: client.company.name,
      context: context || 'Client record',
      updatedAt: client.updatedAt,
      titleSearchText: [client.company.name, client.company.dba]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      searchableText: getClientSearchText(client),
    }
  })
}
