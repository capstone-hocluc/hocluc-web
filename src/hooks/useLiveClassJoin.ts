import { useState } from 'react'
import { ApiError } from '../lib/api'
import { CREDIT_UNIT, refreshCredits } from '../lib/credits'
import { holdsLiveSeat } from '../lib/liveScheduleFormat'
import { studentRoutes } from '../lib/studentRoutes'
import { liveActionErrorMessage } from '../services/liveBookingService'
import { joinLiveClass, type ConsoleLiveClass } from '../services/liveClassService'

function navigateStudentPath(path: string) {
  window.dispatchEvent(new CustomEvent('hl-navigate', { detail: { path } }))
}

/**
 * The one way a student enters a live class: free on a seat they already hold,
 * at walkInPrice as a walk-in after a confirmation.
 */
export function useLiveClassJoin(liveClass: ConsoleLiveClass, onJoined?: () => void) {
  const [joinedId, setJoinedId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [insufficientOpen, setInsufficientOpen] = useState(false)
  const [error, setError] = useState('')

  const admitted = holdsLiveSeat(liveClass) || Boolean(liveClass.admitted) || joinedId === liveClass.id
  const isLive = liveClass.status === 'LIVE' && liveClass.joinable !== false
  const price = Math.max(0, liveClass.joinPrice ?? 0)
  const label = !admitted && price > 0 ? `Vào lớp · ${price} ${CREDIT_UNIT}` : 'Vào lớp'

  const executeJoin = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await joinLiveClass(liveClass.id)
      setJoinedId(liveClass.id)
      setConfirmOpen(false)
      void refreshCredits()
      onJoined?.()
      navigateStudentPath(studentRoutes.liveRoom(liveClass.id))
    } catch (caught) {
      setConfirmOpen(false)
      if (caught instanceof ApiError && caught.code === 'INSUFFICIENT_CREDITS') {
        setInsufficientOpen(true)
      } else {
        setError(liveActionErrorMessage(caught, 'Không vào được buổi học.'))
      }
    } finally {
      setBusy(false)
    }
  }

  const handleJoinClick = () => {
    if (!isLive || busy) return
    setError('')
    if (admitted) {
      navigateStudentPath(studentRoutes.liveRoom(liveClass.id))
      return
    }
    if (price > 0) {
      setConfirmOpen(true)
      return
    }
    void executeJoin()
  }

  const goToBuyCredits = () => {
    setInsufficientOpen(false)
    navigateStudentPath(studentRoutes.wallet())
  }

  return {
    visible: isLive,
    isLive,
    admitted,
    price,
    label,
    busy,
    error,
    confirmOpen,
    setConfirmOpen,
    insufficientOpen,
    setInsufficientOpen,
    handleJoinClick,
    executeJoin,
    goToBuyCredits,
  }
}
