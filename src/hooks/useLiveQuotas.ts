import { useState } from 'react'
import { useScheduleResource } from './useScheduleResource'
import { getMainCourses, type Course } from '../services/courseService'
import { getLiveClassRules } from '../services/liveBookingService'
import {
  listLiveQuotas,
  quotaErrorMessage,
  setLiveQuotaActive,
  type LiveQuota,
} from '../services/liveQuotaService'
import { getErrorMessage } from '../lib/errors'

async function loadMainCourses(): Promise<Course[]> {
  const res = await getMainCourses()
  return res.data ?? []
}

/** The quota list with its course filter, the weekly cap and every mutation the screen offers. */
export function useLiveQuotas() {
  const [courseFilter, setCourseFilter] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<LiveQuota | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const coursesResource = useScheduleResource('live-quota-courses', loadMainCourses)
  const rulesResource = useScheduleResource('live-quota-rules', getLiveClassRules)
  const quotasResource = useScheduleResource(
    `live-quotas:${courseFilter || 'all'}`,
    () => listLiveQuotas(courseFilter || undefined)
  )

  const reload = () => {
    quotasResource.reload()
  }

  const clearMessages = () => {
    setNotice('')
    setErrorMessage('')
  }

  const openCreate = () => {
    clearMessages()
    setCreateOpen(true)
  }

  const openEdit = (quota: LiveQuota) => {
    clearMessages()
    setEditTarget(quota)
  }

  const onSaved = (message: string) => {
    setCreateOpen(false)
    setEditTarget(null)
    setErrorMessage('')
    setNotice(message)
    reload()
  }

  const toggleActive = async (quota: LiveQuota) => {
    setBusy(true)
    clearMessages()
    try {
      await setLiveQuotaActive(quota.id, !quota.active)
      setNotice(quota.active ? 'Đã tạm dừng chỉ tiêu.' : 'Đã bật lại chỉ tiêu.')
      reload()
    } catch (error) {
      setErrorMessage(quotaErrorMessage(error, getErrorMessage(error)))
    } finally {
      setBusy(false)
    }
  }

  return {
    courses: coursesResource.data ?? [],
    coursesLoading: coursesResource.status === 'loading',
    weeklyCap: rulesResource.data?.weeklyCap ?? 5,
    quotas: quotasResource.data ?? [],
    status: quotasResource.status,
    listError: quotasResource.errorMessage,
    reload,
    courseFilter,
    setCourseFilter: (value: string) => {
      setCourseFilter(value)
      clearMessages()
    },
    createOpen,
    openCreate,
    closeCreate: () => setCreateOpen(false),
    editTarget,
    openEdit,
    closeEdit: () => setEditTarget(null),
    busy,
    notice,
    errorMessage,
    clearMessages,
    onSaved,
    toggleActive: (quota: LiveQuota) => void toggleActive(quota),
  }
}
