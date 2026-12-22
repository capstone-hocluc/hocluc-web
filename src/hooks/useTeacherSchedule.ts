import { useEffect, useMemo, useState } from 'react'
import { useCurrentUser } from './useCurrentUser'
import { useScheduleResource } from './useScheduleResource'
import {
  connectMyTeacherZoom,
  disconnectMyTeacherZoom,
  endLiveClass,
  getLiveClassesInRange,
  getMyTeacherZoom,
  setMyZoomForClasses,
  startLiveClass,
  zoomCallbackErrorMessage,
  zoomErrorMessage,
  type ConsoleLiveClass,
} from '../services/liveClassService'
import {
  addLocalDays,
  localDateTimeToInstant,
  localToday,
  startOfLocalWeek,
} from '../lib/scheduling'
import { dateKeyOfInstant, formatClockFromInstant, formatDdMmYyyy } from '../lib/liveScheduleFormat'
import { getErrorMessage } from '../lib/errors'
import { ApiError } from '../lib/api'
import { teacherLiveRoomPath } from '../lib/console-routes'
import { getLiveClassRules } from '../services/liveBookingService'
import {
  bookingErrorMessage,
  cancelTeacherLiveSession,
  updateTeacherLiveSession,
  type UpdateTeacherLiveSessionRequest,
} from '../services/liveQuotaService'

export interface TeacherTodoItem {
  kind: 'content'
  liveClass: ConsoleLiveClass
}

/** "HH:mm dd/MM/yyyy" — how a deadline is spelled out to a teacher. */
function deadlineLabel(instantMs: number) {
  const iso = new Date(instantMs).toISOString()
  return `${formatClockFromInstant(iso)} ${formatDdMmYyyy(dateKeyOfInstant(iso))}`
}

export function useTeacherSchedule() {
  const { profile } = useCurrentUser()
  const [anchorDate, setAnchorDate] = useState(localToday)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [selectedClass, setSelectedClass] = useState<ConsoleLiveClass | null>(null)
  const [contentTarget, setContentTarget] = useState<ConsoleLiveClass | null>(null)
  const [moveTarget, setMoveTarget] = useState<ConsoleLiveClass | null>(null)
  const [cancelTarget, setCancelTarget] = useState<ConsoleLiveClass | null>(null)
  const [endTarget, setEndTarget] = useState<ConsoleLiveClass | null>(null)
  const [busy, setBusy] = useState(false)
  const [zoomBusy, setZoomBusy] = useState(false)
  const [initialZoomFeedback] = useState(() => {
    if (typeof window === 'undefined') return { notice: '', error: '' }
    const params = new URLSearchParams(window.location.search)
    const status = params.get('zoom')
    if (status === 'connected') return { notice: 'Đã kết nối tài khoản Zoom.', error: '' }
    if (status === 'error') {
      return { notice: '', error: zoomCallbackErrorMessage(params.get('reason')) }
    }
    return { notice: '', error: '' }
  })
  const [errorMessage, setErrorMessage] = useState(initialZoomFeedback.error)
  const [notice, setNotice] = useState(initialZoomFeedback.notice)
  const [moveError, setMoveError] = useState('')
  const [cancelError, setCancelError] = useState('')

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    const url = new URL(window.location.href)
    if (!url.searchParams.has('zoom') && !url.searchParams.has('reason')) return
    url.searchParams.delete('zoom')
    url.searchParams.delete('reason')
    const cleaned = `${url.pathname}${url.search ? url.search : ''}${url.hash}`
    window.history.replaceState({}, '', cleaned)
  }, [])

  const weekStart = startOfLocalWeek(anchorDate)
  const weekRange = useMemo(
    () => ({
      from: localDateTimeToInstant(weekStart, 0, 0),
      to: localDateTimeToInstant(addLocalDays(weekStart, 7), 0, 0),
      includeCancelled: false,
    }),
    [weekStart]
  )

  const upcomingWindow = useMemo(() => {
    const today = localToday()
    return {
      from: localDateTimeToInstant(addLocalDays(today, -14), 0, 0),
      to: localDateTimeToInstant(addLocalDays(today, 30), 0, 0),
      includeCancelled: false,
    }
  }, [])

  const weekResource = useScheduleResource(
    profile?.id ? `teacher-live-week:${profile.id}:${weekStart}` : null,
    () => getLiveClassesInRange(weekRange)
  )

  const summaryResource = useScheduleResource(
    profile?.id ? `teacher-live-summary:${profile.id}` : null,
    () => getLiveClassesInRange(upcomingWindow)
  )

  const zoomResource = useScheduleResource(
    profile?.id ? `teacher-my-zoom:${profile.id}` : null,
    () => getMyTeacherZoom()
  )

  const rulesResource = useScheduleResource(
    profile?.id ? 'teacher-live-rules' : null,
    getLiveClassRules
  )
  const rules = rulesResource.data
  const leadMs = (rules?.bookingLeadDays ?? 0) * 86_400_000
  const openMs = (rules?.openBeforeMinutes ?? 0) * 60_000

  /** A SCHEDULED class of the teacher's own can still be moved while the lead time holds. */
  const moveDeadlineMs = (liveClass: ConsoleLiveClass) => Date.parse(liveClass.startTime) - leadMs
  const canMoveClass = (liveClass: ConsoleLiveClass) =>
    liveClass.published !== false &&
    liveClass.status === 'SCHEDULED' &&
    nowMs <= moveDeadlineMs(liveClass)
  const moveDeadlineText = (liveClass: ConsoleLiveClass) =>
    `Chỉ dời được đến ${deadlineLabel(moveDeadlineMs(liveClass))}.`
  /** True when cancelling now already counts as an absence. */
  const isLateCancel = (liveClass: ConsoleLiveClass) => {
    const startMs = Date.parse(liveClass.startTime)
    if (nowMs <= startMs - leadMs) return false
    const minBookings = rules?.minBookings ?? 0
    if (minBookings <= 0) return true
    // A class that could not have gone ahead anyway — booking closed, too few seats held — is not an absence.
    const bookingClosed = nowMs >= startMs - (rules?.bookingCloseMinutes ?? 0) * 60_000
    if (!bookingClosed) return true
    return (liveClass.bookedCount ?? liveClass.admittedCount ?? 0) >= minBookings
  }
  /** The backend refuses a cancel once the class has started. */
  const canCancelClass = (liveClass: ConsoleLiveClass) =>
    liveClass.published !== false &&
    liveClass.status === 'SCHEDULED' &&
    nowMs < Date.parse(liveClass.startTime)
  /** A class ended early can be opened again until its scheduled end. */
  const canOpenClass = (liveClass: ConsoleLiveClass) =>
    liveClass.published !== false &&
    ['LIVE', 'SCHEDULED', 'COMPLETED'].includes(liveClass.status) &&
    nowMs >= Date.parse(liveClass.startTime) - openMs &&
    nowMs <= Date.parse(liveClass.endTime)
  const openFromText = (liveClass: ConsoleLiveClass) =>
    `Mở lớp từ ${formatClockFromInstant(new Date(Date.parse(liveClass.startTime) - openMs).toISOString())}`

  useEffect(() => {
    if (window.location.hash === '#teacher-zoom-card') {
      document.getElementById('teacher-zoom-card')?.scrollIntoView({ block: 'center' })
    }
  }, [weekResource.status, summaryResource.status, zoomResource.status])

  const summaryClasses = useMemo(() => summaryResource.data ?? [], [summaryResource.data])

  const nextClass = useMemo(() => {
    const candidates = summaryClasses.filter((c) => {
      if (c.published === false || c.status === 'CANCELLED' || c.status === 'COMPLETED')
        return false
      return c.status === 'LIVE' || Date.parse(c.endTime) >= nowMs
    })
    candidates.sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))
    return candidates[0] ?? null
  }, [summaryClasses, nowMs])

  const todos = useMemo<TeacherTodoItem[]>(() => {
    const list: TeacherTodoItem[] = []
    for (const item of summaryClasses) {
      if (
        (item.status === 'SCHEDULED' || item.status === 'LIVE') &&
        Date.parse(item.endTime) >= nowMs &&
        !item.detailsFilled
      ) {
        list.push({ kind: 'content', liveClass: item })
      }
    }
    return list
  }, [summaryClasses, nowMs])

  const reloadAll = () => {
    weekResource.reload()
    summaryResource.reload()
    zoomResource.reload()
  }

  const handleConnectZoom = async () => {
    if (zoomBusy) return
    setZoomBusy(true)
    setErrorMessage('')
    try {
      const res = await connectMyTeacherZoom()
      window.location.assign(res.authorizeUrl)
    } catch (error) {
      setErrorMessage(zoomErrorMessage(error, getErrorMessage(error)))
      setZoomBusy(false)
    }
  }

  const handleDisconnectZoom = async () => {
    if (zoomBusy) return
    setZoomBusy(true)
    setErrorMessage('')
    try {
      await disconnectMyTeacherZoom()
      setNotice('Đã ngắt kết nối tài khoản Zoom.')
      zoomResource.reload()
    } catch (error) {
      setErrorMessage(zoomErrorMessage(error, getErrorMessage(error)))
    } finally {
      setZoomBusy(false)
    }
  }

  const handleZoomForClasses = async (use: boolean) => {
    if (zoomBusy) return
    setZoomBusy(true)
    setErrorMessage('')
    try {
      await setMyZoomForClasses(use)
      setNotice(
        use
          ? 'Buổi học xếp từ nay sẽ mở bằng Zoom của bạn.'
          : 'Buổi học xếp từ nay sẽ mở trong phòng HocLuc.'
      )
      zoomResource.reload()
    } catch (error) {
      setErrorMessage(zoomErrorMessage(error, getErrorMessage(error)))
    } finally {
      setZoomBusy(false)
    }
  }

  const handleStart = async (liveClass: ConsoleLiveClass) => {
    setBusy(true)
    setErrorMessage('')
    try {
      await startLiveClass(liveClass.id)
      window.dispatchEvent(
        new CustomEvent('hl-navigate', { detail: { path: teacherLiveRoomPath(liveClass.id) } })
      )
    } catch (error) {
      if (error instanceof ApiError && error.code === 'ZOOM_RECONNECT_REQUIRED') {
        setSelectedClass(null)
        setErrorMessage('Kết nối Zoom đã hết hạn. Hãy kết nối lại ở mục Tài khoản Zoom.')
        zoomResource.reload()
        document.getElementById('teacher-zoom-card')?.scrollIntoView({ block: 'center' })
      } else if (error instanceof ApiError && error.code === 'LIVE_CLASS_TOO_EARLY') {
        setSelectedClass(null)
        setErrorMessage(`Chưa đến giờ mở lớp. ${openFromText(liveClass)}.`)
      } else {
        setErrorMessage(getErrorMessage(error))
      }
    } finally {
      setBusy(false)
    }
  }

  const runEnd = async () => {
    if (!endTarget) return
    setBusy(true)
    setErrorMessage('')
    try {
      await endLiveClass(endTarget.id)
      setSelectedClass(null)
      setNotice('Đã kết thúc buổi học.')
      reloadAll()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setEndTarget(null)
      setBusy(false)
    }
  }

  const runMove = async (body: UpdateTeacherLiveSessionRequest) => {
    if (!moveTarget) return
    setBusy(true)
    setMoveError('')
    try {
      await updateTeacherLiveSession(moveTarget.id, body)
      setMoveTarget(null)
      setNotice('Đã dời buổi học. Học viên giữ chỗ đã được trả Star.')
      reloadAll()
    } catch (error) {
      setMoveError(bookingErrorMessage(error, getErrorMessage(error)))
    } finally {
      setBusy(false)
    }
  }

  const runCancel = async (reason: string) => {
    if (!cancelTarget) return
    setBusy(true)
    setCancelError('')
    try {
      await cancelTeacherLiveSession(cancelTarget.id, reason)
      setCancelTarget(null)
      setNotice('Đã hủy buổi học.')
      reloadAll()
    } catch (error) {
      setCancelError(bookingErrorMessage(error, getErrorMessage(error)))
    } finally {
      setBusy(false)
    }
  }

  const openMove = (liveClass: ConsoleLiveClass) => {
    setMoveError('')
    setMoveTarget(liveClass)
  }
  const closeMove = () => {
    setMoveError('')
    setMoveTarget(null)
  }
  const openCancel = (liveClass: ConsoleLiveClass) => {
    setCancelError('')
    setCancelTarget(liveClass)
  }
  const closeCancel = () => {
    setCancelError('')
    setCancelTarget(null)
  }

  return {
    weekStart,
    nowMs,
    weekClasses: weekResource.data ?? [],
    status:
      weekResource.status === 'loading' || summaryResource.status === 'loading'
        ? ('loading' as const)
        : weekResource.status,
    errorMessage: errorMessage || weekResource.errorMessage,
    notice,
    nextClass,
    todos,
    selectedClass,
    setSelectedClass,
    contentTarget,
    setContentTarget,
    busy,
    zoomAccount: zoomResource.data,
    zoomLoading: zoomResource.status === 'loading' || zoomResource.status === 'idle',
    zoomBusy,
    handleConnectZoom,
    handleDisconnectZoom,
    handleZoomForClasses,
    goPrevWeek: () => {
      setAnchorDate(addLocalDays(weekStart, -7))
      setSelectedClass(null)
    },
    goNextWeek: () => {
      setAnchorDate(addLocalDays(weekStart, 7))
      setSelectedClass(null)
    },
    goThisWeek: () => {
      setAnchorDate(localToday())
      setSelectedClass(null)
    },
    handleStart,
    endTarget,
    setEndTarget,
    runEnd,
    rules,
    moveTarget,
    openMove,
    closeMove,
    moveError,
    cancelTarget,
    openCancel,
    closeCancel,
    cancelError,
    canMoveClass,
    canCancelClass,
    moveDeadlineText,
    isLateCancel,
    canOpenClass,
    openFromText,
    makeupDays: rules?.makeupDays ?? 0,
    runMove: (body: UpdateTeacherLiveSessionRequest) => void runMove(body),
    runCancel: (reason: string) => void runCancel(reason),
    reloadAll,
  }
}
