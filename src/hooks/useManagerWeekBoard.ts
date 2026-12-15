import { useState } from 'react'
import { liveGridError, liveSlotsApi, managerWeeksApi, type SlotCell } from '../services/liveWeekService'
import { useLiveWeekBoard } from './useLiveWeekBoard'
import { useScheduleResource } from './useScheduleResource'

type Dialog = { type: 'open' | 'publish' } | { type: 'assign'; quotaId: string; cell: SlotCell }

export function useManagerWeekBoard() {
  const { weeks, weekStart, resource, board, action, reload, selectWeek, updateBoard } =
    useLiveWeekBoard(managerWeeksApi)
  const slots = useScheduleResource('live-slot-templates', liveSlotsApi.list, liveGridError)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const assignment =
    dialog?.type === 'assign' ? board?.quotas.find((quota) => quota.quotaId === dialog.quotaId) : undefined

  function showDialog(next: Dialog) {
    action.clearError()
    setDialog(next)
  }

  function closeDialog() {
    setDialog(null)
    action.clearError()
  }

  function openWeek(date: string) {
    void action.run(() => managerWeeksApi.open(date), (week) => {
      selectWeek(week.weekStart)
      weeks.reload()
      resource.reload()
      closeDialog()
    })
  }

  function assign(teacherId: string) {
    if (dialog?.type !== 'assign') return
    updateBoard(() => managerWeeksApi.assign(weekStart, {
      quotaId: dialog.quotaId,
      slotId: dialog.cell.slotId,
      teacherId,
    }), closeDialog)
  }

  return {
    weeks, weekStart, resource, board, action, slots, selectWeek, dialog, assignment,
    reload: () => {
      slots.reload()
      reload()
    },
    showDialog, closeDialog, openWeek, assign,
    remove: (classId: string) => updateBoard(() => managerWeeksApi.remove(weekStart, classId)),
    publish: () => updateBoard(() => managerWeeksApi.publish(weekStart), closeDialog),
  }
}
