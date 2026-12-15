import { useState } from 'react'
import { liveGridError, liveSlotsApi, type SlotInput, type SlotTemplate } from '../services/liveWeekService'
import { useLiveGridAction } from './useLiveGridAction'
import { useScheduleResource } from './useScheduleResource'

type Dialog = { type: 'create' } | { type: 'edit' | 'remove'; slot: SlotTemplate }

export function useSlotTemplates() {
  const slots = useScheduleResource('live-slot-templates', liveSlotsApi.list, liveGridError)
  const action = useLiveGridAction()
  const [dialog, setDialog] = useState<Dialog | null>(null)

  function closeDialog() {
    setDialog(null)
    action.clearError()
  }

  function onSaved() {
    closeDialog()
    slots.reload()
  }

  function save(body: SlotInput) {
    if (!dialog || dialog.type === 'remove') return
    void action.run(
      () => dialog.type === 'edit' ? liveSlotsApi.update(dialog.slot.id, body) : liveSlotsApi.create(body),
      onSaved
    )
  }

  function remove() {
    if (dialog?.type !== 'remove') return
    void action.run(() => liveSlotsApi.remove(dialog.slot.id), onSaved)
  }

  return { slots, action, dialog, setDialog, closeDialog, save, remove }
}
