import { useCallback, useEffect, useState } from 'react'
import { aiSettingsService, type AiProviderStatus } from '../services/aiSettingsService'

const jevOf = (list: AiProviderStatus[]) => list.find((item) => item.provider === 'jev') ?? null

/** Jev's calls, tokens and cost over 30 days; null while loading or when the server does not count them yet. */
export function useJevUsage() {
  const [status, setStatus] = useState<AiProviderStatus | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    aiSettingsService
      .status()
      .then((list) => {
        if (!cancelled) setStatus(jevOf(list))
      })
      // The usage is extra information: the connection settings still work without it.
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  /** After a price is saved, so the cost shown follows it. */
  const refresh = useCallback(async () => {
    try {
      setStatus(jevOf(await aiSettingsService.status()))
    } catch {
      // Keep what is shown; the next visit loads it again.
    }
  }, [])

  return { status, loading, refresh }
}
