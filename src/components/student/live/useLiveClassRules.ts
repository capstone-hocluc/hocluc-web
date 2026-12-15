import { useEffect, useState } from 'react'
import { getLiveClassRules, type LiveClassRules } from '../../../services/liveBookingService'

let cached: Promise<LiveClassRules> | null = null

function rulesPromise() {
  cached ??= getLiveClassRules().catch((error) => {
    cached = null
    throw error
  })
  return cached
}

/** The live-class settings, fetched once per session: the room-open lead time is not on the class itself. */
export function useLiveClassRules(): LiveClassRules | null {
  const [rules, setRules] = useState<LiveClassRules | null>(null)

  useEffect(() => {
    let alive = true
    rulesPromise()
      .then((value) => {
        if (alive) setRules(value)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])

  return rules
}
