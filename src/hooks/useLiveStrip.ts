import { useEffect, useMemo, useState } from 'react'
import { useScheduleResource } from './useScheduleResource'
import type { ConsoleLiveClass } from '../services/liveClassService'
import type { CourseLiveClasses } from '../services/courseService'

/** How many cards the strip shows before it only scrolls. */
export const LIVE_STRIP_LIMIT = 4
const WINDOW_MS = 7 * 24 * 60 * 60 * 1000
const REFRESH_MS = 60 * 1000

/** The course page's own merge of `next` into `upcoming`, as CourseLiveClassesTab does it. */
export function mergeCourseLiveClasses(data: CourseLiveClasses | null): ConsoleLiveClass[] {
  if (!data) return []
  const upcoming = [...new Map((data.upcoming ?? []).map((item) => [item.id, item])).values()]
  if (data.next && !upcoming.some((item) => item.id === data.next!.id)) upcoming.unshift(data.next)
  return upcoming
}

/** Live now or starting within the window, live first and then by start time. */
export function selectLiveStripClasses(
  classes: ConsoleLiveClass[],
  nowMs: number,
  limit = LIVE_STRIP_LIMIT
): ConsoleLiveClass[] {
  const windowEnd = nowMs + WINDOW_MS
  return classes
    .filter((item) => item.published !== false)
    .filter((item) => {
      if (item.status === 'LIVE') return true
      if (item.status !== 'SCHEDULED') return false
      const startMs = Date.parse(item.startTime)
      const endMs = Date.parse(item.endTime)
      return Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= nowMs && startMs <= windowEnd
    })
    .sort((a, b) => {
      const liveDifference = Number(b.status === 'LIVE') - Number(a.status === 'LIVE')
      return liveDifference !== 0 ? liveDifference : Date.parse(a.startTime) - Date.parse(b.startTime)
    })
    .slice(0, limit)
}

/**
 * The classes behind the "Đang live / Sắp live" strip. Reloads every minute and whenever the tab
 * becomes visible again, so a class turns live without the student reloading the page.
 */
export function useLiveStrip(key: string | null, load: () => Promise<ConsoleLiveClass[]>) {
  const resource = useScheduleResource(key, load)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const reload = resource.reload

  useEffect(() => {
    const refresh = () => {
      if (document.hidden) return
      setNowMs(Date.now())
      reload()
    }
    const timer = window.setInterval(refresh, REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [reload])

  const classes = useMemo(
    () => selectLiveStripClasses(resource.data ?? [], nowMs),
    [resource.data, nowMs]
  )

  return {
    classes,
    loading: resource.status === 'loading' || resource.status === 'idle',
    reload,
  }
}
