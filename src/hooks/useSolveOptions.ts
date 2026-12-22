import { useEffect, useState } from 'react'
import { creditService, type SolveOptions } from '../services/creditService'

/**
 * The photo price and size limit. When they cannot be loaded the page simply does not show them:
 * the backend still charges the right price and refuses a photo that is too large.
 */
export function useSolveOptions() {
  const [options, setOptions] = useState<SolveOptions | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    creditService
      .solveOptions()
      .then((next) => !cancelled && setOptions(next))
      .catch(() => undefined)
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [])

  return { options, loading }
}
