import { useState } from 'react'
import { useScheduleResource } from './useScheduleResource'
import { getErrorMessage } from '../lib/errors'
import { getLiveClassRules } from '../services/liveBookingService'
import {
  bookingErrorField,
  bookingErrorMessage,
  createTeacherLiveSession,
  getMyLiveQuotas,
  getTeacherLiveKpi,
  type BookingErrorField,
  type CreateTeacherLiveSessionRequest,
} from '../services/liveQuotaService'

export type BookingFieldErrors = Partial<Record<BookingErrorField, string>>

/**
 * Everything the teacher's booking form needs and the save itself: the rules that bound it,
 * the shares the teacher may book against, and the make-ups still owed.
 */
export function useLiveSessionBooking(onBooked?: () => void) {
  const [open, setOpen] = useState(false)
  const [presetMakeupId, setPresetMakeupId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<BookingFieldErrors>({})
  const [notice, setNotice] = useState('')

  const rulesResource = useScheduleResource('teacher-live-rules', getLiveClassRules)
  const quotasResource = useScheduleResource('teacher-live-quotas', getMyLiveQuotas)
  const makeupsResource = useScheduleResource('teacher-live-makeups', () =>
    getTeacherLiveKpi().then((kpi) => kpi.pendingMakeups)
  )

  const loading =
    rulesResource.status === 'loading' ||
    quotasResource.status === 'loading' ||
    makeupsResource.status === 'loading'

  const openBooking = (makeupForId: string) => {
    setError('')
    setFieldErrors({})
    setNotice('')
    setPresetMakeupId(makeupForId)
    setOpen(true)
  }

  const closeBooking = () => {
    setOpen(false)
    setPresetMakeupId(null)
  }

  const reloadAll = () => {
    quotasResource.reload()
    makeupsResource.reload()
  }

  const book = async (body: CreateTeacherLiveSessionRequest, afterBooked?: () => void) => {
    setBusy(true)
    setError('')
    setFieldErrors({})
    try {
      const created = await createTeacherLiveSession(body)
      setOpen(false)
      setPresetMakeupId(null)
      setNotice(created.length > 1 ? `Đã đặt ${created.length} buổi.` : 'Đã đặt buổi học.')
      reloadAll()
      ;(afterBooked ?? onBooked)?.()
    } catch (e) {
      const field = bookingErrorField(e)
      const message = bookingErrorMessage(e, getErrorMessage(e))
      if (field === 'form') setError(message)
      else setFieldErrors({ [field]: message })
    } finally {
      setBusy(false)
    }
  }

  return {
    rules: rulesResource.data,
    quotas: quotasResource.data ?? [],
    quotasStatus: quotasResource.status,
    quotasError: quotasResource.errorMessage,
    makeups: makeupsResource.data ?? [],
    rulesStatus: rulesResource.status,
    rulesError: rulesResource.errorMessage,
    reloadRules: rulesResource.reload,
    makeupsStatus: makeupsResource.status,
    makeupsError: makeupsResource.errorMessage,
    loading,
    open,
    presetMakeupId,
    openBooking,
    closeBooking,
    busy,
    error,
    fieldErrors,
    notice,
    clearNotice: () => setNotice(''),
    book: (body: CreateTeacherLiveSessionRequest, afterBooked?: () => void) =>
      void book(body, afterBooked),
    reloadAll,
  }
}
