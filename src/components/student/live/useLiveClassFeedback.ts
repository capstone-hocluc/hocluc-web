import { useState } from 'react'
import { liveActionErrorMessage, sendLiveClassFeedback } from '../../../services/liveBookingService'
import type { ConsoleLiveClass } from '../../../services/liveClassService'

/** The student's answer to "was this class useful", changeable while the window is open. */
export function useLiveClassFeedback(liveClass: ConsoleLiveClass, onChanged?: () => void) {
  const [pending, setPending] = useState<{ id: string; value: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const helpful =
    pending?.id === liveClass.id ? pending.value : (liveClass.myFeedbackHelpful ?? null)

  const send = async (value: boolean) => {
    if (busy) return
    setBusy(true)
    setError('')
    setPending({ id: liveClass.id, value })
    try {
      await sendLiveClassFeedback(liveClass.id, value)
      onChanged?.()
    } catch (caught) {
      setPending(null)
      setError(liveActionErrorMessage(caught, 'Không gửi được đánh giá.'))
    } finally {
      setBusy(false)
    }
  }

  return { helpful, busy, error, send }
}
