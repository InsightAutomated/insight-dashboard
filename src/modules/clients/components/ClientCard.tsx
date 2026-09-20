import { leadRepository } from '../../leads/lead.repository'
import { safeHttpUrl } from '../../../shared/safeUrl'
import { useEffect, useRef } from 'react'
import {
  clientHealthLabels,
  clientStatusLabels,
  preferredContactMethodLabels,
  type Client,
} from '../client.types'

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

function formatDate(date: string) {
  return dateFormatter.format(new Date(`${date}T00:00:00`))
}

export function ClientCard({
  client,
  isSelected = false,
  onEdit, onDelete, onStartProject, onStartProposal, onCreateTask,
}: {
  client: Client
  isSelected?: boolean
  onEdit?: () => void
  onDelete?: () => void
  onStartProject?: () => void
  onStartProposal?: () => void
  onCreateTask?: () => void
}) {
  const cardRef = useRef<HTMLElement>(null)
  const website = safeHttpUrl(client.company.website)
  const contactName = [
    client.primaryContact.preferredName || client.primaryContact.firstName,
    client.primaryContact.lastName,
  ].join(' ')

  useEffect(() => {
    if (!isSelected || !cardRef.current) return

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    cardRef.current.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'center',
    })
    cardRef.current.focus({ preventScroll: true })
  }, [isSelected])

  const detailGroups = [
    {
      title: 'Relationship',
      values: [
        ['About this client', client.relationshipProfile.about],
        ['How I can serve better', client.relationshipProfile.serveBetter],
        ['Communication style', client.relationshipProfile.communicationStyle],
        ['Favorite topics', client.relationshipProfile.favoriteTopics],
        ['Things to remember', client.relationshipProfile.thingsToRemember],
        ['Things to avoid', client.relationshipProfile.thingsToAvoid],
      ],
    },
    {
      title: 'Personal',
      values: [
        ['Spouse / partner', client.personalProfile.spouseOrPartner],
        ['Children', client.personalProfile.children],
        ["Children’s birthdays", client.personalProfile.childrensBirthdays],
        ['Pets', client.personalProfile.pets],
        ['Pet names', client.personalProfile.petNames],
        ['Sports teams', client.personalProfile.favoriteSportsTeams],
        ['Restaurants', client.personalProfile.favoriteRestaurants],
        ['Coffee', client.personalProfile.favoriteCoffee],
        ['Hobbies', client.personalProfile.hobbies],
        ['Military service', client.personalProfile.militaryService],
        ['Community organizations', client.personalProfile.communityOrganizations],
        ['Important dates', client.personalProfile.importantDates],
      ],
    },
    {
      title: 'Business context',
      values: [
        ['Business goals', client.businessProfile.businessGoals],
        ['Current challenges', client.businessProfile.currentChallenges],
        ['Short-term goals', client.businessProfile.shortTermGoals],
        ['Long-term goals', client.businessProfile.longTermGoals],
        ['Biggest bottleneck', client.businessProfile.biggestBottleneck],
        ['Growth priorities', client.businessProfile.growthPriorities],
        ['Technology comfort', client.businessProfile.technologyComfortLevel],
      ],
    },
    {
      title: 'Insight relationship',
      values: [
        ['Referred by', client.insightRelationship.referredBy],
        ['Referral source', client.insightRelationship.referralSource],
        ['Introduced by', client.insightRelationship.introducedBy],
        ['Client since', client.insightRelationship.clientSince ? formatDate(client.insightRelationship.clientSince) : undefined],
        ['First meeting', client.insightRelationship.firstMeeting ? formatDate(client.insightRelationship.firstMeeting) : undefined],
        ['Last meeting', client.insightRelationship.lastMeeting ? formatDate(client.insightRelationship.lastMeeting) : undefined],
        ['Last follow-up', client.insightRelationship.lastFollowUp ? formatDate(client.insightRelationship.lastFollowUp) : undefined],
        ['Notes', client.insightRelationship.notes],
      ],
    },
  ].map((group) => ({
    ...group,
    values: group.values.filter(([, value]) => Boolean(value)),
  })).filter((group) => group.values.length > 0)

  return (
    <article
      ref={cardRef}
      className={`client-card ${isSelected ? 'search-target' : ''}`}
      tabIndex={-1}
    >
      <div className="client-card-header">
        <div>
          <div className="client-badges">
            <span className={`client-badge status-${client.status}`}>
              {clientStatusLabels[client.status]}
            </span>
            {client.health && (
              <span className={`client-badge health-${client.health}`}>
                {clientHealthLabels[client.health]}
              </span>
            )}
          </div>
          <h3>{client.company.name}</h3>
          {client.company.dba && <p>DBA {client.company.dba}</p>}
        </div>
        <time dateTime={client.updatedAt}>
          Updated {dateFormatter.format(new Date(client.updatedAt))}
        </time>
      </div>

      <div className="client-contact-heading">
        <div className="client-avatar" aria-hidden="true">
          {client.primaryContact.firstName[0]}{client.primaryContact.lastName[0]}
        </div>
        <div>
          <strong>{contactName}</strong>
          {client.primaryContact.position && <span>{client.primaryContact.position}</span>}
        </div>
      </div>

      <div className="client-card-details">
        {client.primaryContact.email && <p><span>Email</span><a href={`mailto:${client.primaryContact.email}`}>{client.primaryContact.email}</a></p>}
        {client.primaryContact.cellPhone && <p><span>Cell</span><a href={`tel:${client.primaryContact.cellPhone}`}>{client.primaryContact.cellPhone}</a></p>}
        {client.primaryContact.officePhone && <p><span>Office</span><a href={`tel:${client.primaryContact.officePhone}`}>{client.primaryContact.officePhone}</a></p>}
        {website && <p><span>Website</span><a href={website} target="_blank" rel="noreferrer">{client.company.website}</a></p>}
        {client.company.industry && <Detail label="Industry" value={client.company.industry} />}
        {(client.company.city || client.company.state) && (
          <Detail label="Location" value={[client.company.city, client.company.state].filter(Boolean).join(', ')} />
        )}
        {client.primaryContact.preferredContactMethod && (
          <Detail label="Preferred contact" value={preferredContactMethodLabels[client.primaryContact.preferredContactMethod]} />
        )}
        {client.primaryContact.communicationFrequency && <Detail label="Communication frequency" value={client.primaryContact.communicationFrequency} />}
        {client.primaryContact.preferredMeetingLocation && <Detail label="Meeting location" value={client.primaryContact.preferredMeetingLocation} />}
      </div>

      {(client.relationshipProfile.about || client.relationshipProfile.serveBetter || client.relationshipProfile.thingsToRemember) && (
        <div className="client-relationship-highlights">
          {client.relationshipProfile.about && <Detail label="About this client" value={client.relationshipProfile.about} />}
          {client.relationshipProfile.serveBetter && <Detail label="How I can serve better" value={client.relationshipProfile.serveBetter} />}
          {client.relationshipProfile.thingsToRemember && <Detail label="Things to remember" value={client.relationshipProfile.thingsToRemember} />}
        </div>
      )}

      {detailGroups.length > 0 && (
        <details className="client-profile-details">
          <summary>View full client profile</summary>
          {detailGroups.map((group) => (
            <section key={group.title}>
              <h4>{group.title}</h4>
              <div className="client-detail-grid">
                {group.values.map(([label, value]) => (
                  <Detail
                    key={String(label)}
                    label={String(label)}
                    value={String(value)}
                  />
                ))}
              </div>
            </section>
          ))}
        </details>
      )}
      <div className="record-actions"><ClientProspectLinks clientId={client.id}/>
        <button type="button" className="secondary-button" onClick={onEdit}>Edit</button>
        <button type="button" className="secondary-button" onClick={onStartProject}>Start project</button>
        <button type="button" className="secondary-button" onClick={onStartProposal}>Start proposal</button>
        <button type="button" className="secondary-button" onClick={onCreateTask}>Add task</button>
        <button type="button" className="danger-button" onClick={onDelete}>Delete</button>
      </div>
    </article>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <p>
      <span>{label}</span>
      {value}
    </p>
  )
}

function ClientProspectLinks({clientId}:{clientId:string}) {
 try { return <>{leadRepository.list().filter(l=>l.revenue?.clientId===clientId).map(l=><a className="secondary-button" key={l.id} href={`/leads/${l.id}`}>Prospect research, outreach and history: {l.business.name}</a>)}</> } catch { return <span>Prospect history is unavailable. Check browser storage.</span> }
}
