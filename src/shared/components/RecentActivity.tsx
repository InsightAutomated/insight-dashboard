import {
  activityActionLabels,
  activityModuleLabels,
} from '../activity/activity.types'
import { useRecentActivity } from '../activity/useRecentActivity'

const localDateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function RecentActivity() {
  const { events, isLoading, storageError } = useRecentActivity()

  return (
    <section className="panel recent-activity-panel">
      <div className="panel-heading">
        <p className="eyebrow">ACTIVITY ENGINE</p>
        <h3>Recent Activity</h3>
      </div>

      {isLoading ? (
        <div className="dashboard-widget-state">Loading activity…</div>
      ) : storageError ? (
        <div className="dashboard-widget-state" role="alert">
          Recent activity is temporarily unavailable.
        </div>
      ) : events.length === 0 ? (
        <div className="dashboard-widget-state">
          <strong>No activity yet</strong>
          <p>New knowledge entries, leads, projects, clients, and proposals will appear here.</p>
        </div>
      ) : (
        <ol className="activity-list">
          {events.map((event) => (
            <li className="activity-row" key={event.id}>
              <span className="activity-marker" aria-hidden="true" />
              <div className="activity-content">
                <div className="activity-heading">
                  <p>
                    <strong>{activityActionLabels[event.action]}</strong>{' '}
                    {event.title}
                  </p>
                  <time dateTime={event.occurredAt}>
                    {localDateTimeFormatter.format(
                      new Date(event.occurredAt),
                    )}
                  </time>
                </div>
                <div className="activity-meta">
                  <span>{activityModuleLabels[event.module]}</span>
                  {event.description && <p>{event.description}</p>}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
