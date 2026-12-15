import { useState } from 'react'
import { ApiError } from '../../../lib/api'
import { refreshCredits } from '../../../lib/credits'
import { studentRoutes } from '../../../lib/studentRoutes'
import { bookLiveClass, cancelLiveBooking, liveActionErrorMessage } from '../../../services/liveBookingService'
import type { ConsoleLiveClass } from '../../../services/liveClassService'

export type LiveSeatDialog = 'book' | 'cancel' | null

/** Booking a seat and giving it up: one dialog at a time, Star and list refreshed after each. */
export function useLiveSeatBooking(liveClass: ConsoleLiveClass, onChanged?: () => void) {
  const [dialog, setDialog] = useState<LiveSeatDialog>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [insufficientOpen, setInsufficientOpen] = useState(false)

  const run = async (call: () => Promise<unknown>, fallback: string) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await call()
      setDialog(null)
      void refreshCredits()
      onChanged?.()
    } catch (caught) {
      setDialog(null)
      if (caught instanceof ApiError && caught.code === 'INSUFFICIENT_CREDITS') {
        setInsufficientOpen(true)
      } else {
        setError(liveActionErrorMessage(caught, fallback))
      }
    } finally {
      setBusy(false)
    }
  }

  return {
    dialog,
    setDialog,
    busy,
    error,
    insufficientOpen,
    setInsufficientOpen,
    book: () => run(() => bookLiveClass(liveClass.id), 'Không đặt được chỗ.'),
    cancel: () => run(() => cancelLiveBooking(liveClass.id), 'Không hủy được chỗ.'),
    goToBuyCredits: () => {
      setInsufficientOpen(false)
      window.dispatchEvent(
        new CustomEvent('hl-navigate', { detail: { path: studentRoutes.wallet() } })
      )
    },
  }
}
