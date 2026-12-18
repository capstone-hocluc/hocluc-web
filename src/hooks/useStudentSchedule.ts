import { useEffect, useMemo, useState } from 'react'
import { useScheduleResource } from './useScheduleResource'
import { getLiveClassesInRange, type ConsoleLiveClass } from '../services/liveClassService'
import type { UserNotification } from '../services/notificationService'
import { addLocalDays, localDateTimeToInstant, localToday } from '../lib/scheduling'

/** A class that is over: finished, or left without a teacher. */
const SETTLED_STATUSES = ['COMPLETED', 'TEACHER_ABSENT']

export function useStudentSchedule() {
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming')
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const range = useMemo(() => {
    const today = localToday()
    return {
      from: localDateTimeToInstant(addLocalDays(today, -30), 0, 0),
      to: localDateTimeToInstant(addLocalDays(today, 8), 0, 0),
    }
  }, [])

  const classesResource = useScheduleResource(
    `student-live-classes:${range.from}:${range.to}`,
    () => getLiveClassesInRange(range)
  )

  const reloadClasses = classesResource.reload
  const classes = useMemo(() => classesResource.data ?? [], [classesResource.data])

  useEffect(() => {
    const onNotification = (event: Event) => {
      const notification = (event as CustomEvent<UserNotification>).detail
      if (notification?.type === 'LIVE_CLASS' || notification?.entityType === 'LIVE_CLASS' || notification?.entityType === 'RECURRING_CLASS') reloadClasses()
    }
    window.addEventListener('hl-notification', onNotification)
    return () => window.removeEventListener('hl-notification', onNotification)
  }, [reloadClasses])

  useEffect(() => {
    const refresh = () => {
      if (document.hidden) return
      const now = Date.now()
      if (classes.some(c => c.status !== 'CANCELLED' && !SETTLED_STATUSES.includes(c.status) && Date.parse(c.startTime) - 15 * 60_000 <= now && Date.parse(c.endTime) >= now)) reloadClasses()
    }
    const timer = window.setInterval(refresh, 30_000)
    document.addEventListener('visibilitychange', refresh)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [classes, reloadClasses])

  const upcoming7Days = useMemo(() => {
    const today = localToday()
    const endKey = addLocalDays(today, 7)
    const endInstant = Date.parse(localDateTimeToInstant(endKey, 23, 59))
    return classes
      .filter((c) => c.status !== 'CANCELLED' && !SETTLED_STATUSES.includes(c.status))
      .filter((c) => {
        const endMs = Date.parse(c.endTime)
        const startMs = Date.parse(c.startTime)
        return c.status === 'LIVE' || (endMs >= nowMs && startMs <= endInstant)
      })
      .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))
  }, [classes, nowMs])

  const pastClasses = useMemo(
    () =>
      classes
        .filter((c) => SETTLED_STATUSES.includes(c.status) || (c.status !== 'LIVE' && Date.parse(c.endTime) < nowMs))
        .sort((a, b) => Date.parse(b.startTime) - Date.parse(a.startTime)),
    [classes, nowMs]
  )

  const nextClass = useMemo<ConsoleLiveClass | null>(() => {
    const live = upcoming7Days.find((c) => c.status === 'LIVE')
    return live ?? upcoming7Days[0] ?? null
  }, [upcoming7Days])

  return {
    tab,
    setTab,
    nowMs,
    status: classesResource.status,
    errorMessage: classesResource.errorMessage,
    nextClass,
    upcoming7Days,
    pastClasses,
    reload: reloadClasses,
  }
}

export function useStudentWeekSchedule(weekStart: string, enabled: boolean) {
  return useStudentPeriodSchedule(weekStart, addLocalDays(weekStart, 7), enabled)
}

export function useStudentPeriodSchedule(start: string, end: string, enabled: boolean) {
  const from = localDateTimeToInstant(start, 0, 0)
  const to = localDateTimeToInstant(end, 0, 0)
  const resource = useScheduleResource(enabled ? `student-period:${from}:${to}` : null, async () => {
    const classes = await getLiveClassesInRange({ from, to, includeCancelled: true })
    return classes.filter(item => Date.parse(item.startTime) >= Date.parse(from) && Date.parse(item.startTime) < Date.parse(to))
      .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))
  })
  const reload = resource.reload
  useEffect(() => {
    if (!enabled) return
    const onNotification = (event: Event) => {
      const notification = (event as CustomEvent<UserNotification>).detail
      if (notification?.type === 'LIVE_CLASS' || notification?.entityType === 'LIVE_CLASS') reload()
    }
    window.addEventListener('hl-notification', onNotification)
    return () => window.removeEventListener('hl-notification', onNotification)
  }, [enabled, reload])
  useEffect(() => {
    if (!enabled || !resource.data?.some(item => {
      const now = Date.now()
      return (item.status === 'SCHEDULED' || item.status === 'LIVE') &&
        Date.parse(item.startTime) - 15 * 60_000 <= now && Date.parse(item.endTime) >= now
    })) return
    const timer = window.setInterval(() => { if (!document.hidden) reload() }, 30_000)
    return () => window.clearInterval(timer)
  }, [enabled, resource.data, reload])
  return resource
}
