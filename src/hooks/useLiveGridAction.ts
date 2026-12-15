import { useRef, useState } from 'react'
import { liveGridError } from '../services/liveWeekService'

export function useLiveGridAction() {
  const inFlight = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run<T>(request: () => Promise<T>, onSuccess: (data: T) => void) {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError('')
    try {
      onSuccess(await request())
    } catch (error) {
      setError(liveGridError(error))
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return { busy, error, clearError: () => setError(''), run }
}
