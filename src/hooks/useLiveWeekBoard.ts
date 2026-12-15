import { useEffect, useState } from 'react'
import { liveGridError, type WeekSummary } from '../services/liveWeekService'
import { useLiveGridAction } from './useLiveGridAction'
import { useScheduleResource } from './useScheduleResource'

interface WeeksApi<T> {
  list: () => Promise<WeekSummary[]>
  get: (weekStart: string) => Promise<T>
}

export function useLiveWeekBoard<T extends { week: WeekSummary }>(api: WeeksApi<T>) {
  const [selectedWeek, setSelectedWeek] = useState('')
  const [updated, setUpdated] = useState<{ previous: T; data: T }>()
  const weeks = useScheduleResource('live-grid-weeks', api.list, liveGridError)
  const weekStart =
    weeks.data?.find((week) => week.weekStart === selectedWeek)?.weekStart ??
    weeks.data?.find((week) => week.status === 'OPEN')?.weekStart ??
    weeks.data?.[0]?.weekStart ??
    ''
  const resource = useScheduleResource(weekStart || null, () => api.get(weekStart), liveGridError)
  const action = useLiveGridAction()
  const board = updated && updated.previous === resource.data ? updated.data : resource.data

  const { reload: reloadBoard } = resource
  const priorityUntil =
    board && 'canClaimNow' in board && board.canClaimNow === false
      ? board.week.priorityUntil
      : undefined

  useEffect(() => {
    if (!priorityUntil) return
    const delay = Date.parse(priorityUntil) - Date.now() + 1000
    if (delay < 0 || !Number.isFinite(delay)) return
    const timer = window.setTimeout(reloadBoard, delay)
    return () => window.clearTimeout(timer)
  }, [priorityUntil, reloadBoard])

  function reload() {
    action.clearError()
    weeks.reload()
    reloadBoard()
  }

  function selectWeek(value: string) {
    action.clearError()
    setSelectedWeek(value)
  }

  function updateBoard(request: () => Promise<T>, afterUpdate?: () => void) {
    const previous = resource.data
    if (!previous) return
    void action.run(request, (data) => {
      setUpdated({ previous, data })
      afterUpdate?.()
    })
  }

  return { weeks, weekStart, resource, board, action, reload, selectWeek, updateBoard }
}
