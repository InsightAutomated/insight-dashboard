import { useEffect, useState } from 'react'
import {
  ActivityStorageError,
  activityRepository,
} from './activity.repository'
import { activityService } from './activity.service'
import type { ActivityEvent } from './activity.types'

const RECENT_ACTIVITY_LIMIT = 10

export function useRecentActivity() {
  const [events, setEvents] = useState<ActivityEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [storageError, setStorageError] = useState<string | null>(null)

  useEffect(() => {
    function loadRecentActivity() {
      try {
        setEvents(activityRepository.listNewest(RECENT_ACTIVITY_LIMIT))
        setStorageError(null)
      } catch (error) {
        setStorageError(
          error instanceof ActivityStorageError
            ? error.message
            : 'Recent activity is temporarily unavailable.',
        )
      } finally {
        setIsLoading(false)
      }
    }

    loadRecentActivity()
    return activityService.subscribe(loadRecentActivity)
  }, [])

  return { events, isLoading, storageError }
}
