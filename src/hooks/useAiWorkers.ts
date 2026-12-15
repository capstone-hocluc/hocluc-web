import { useEffect, useState } from 'react'
import { aiWorkersService, type AiWorkersLoad } from '../services/aiWorkersService'

const REFRESH_MS = 10_000

/** The AI workers and their queue, refreshed every few seconds while the page is open. */
export function useAiWorkers() {
  const [load, setLoad] = useState<AiWorkersLoad | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const fetchLoad = () =>
      aiWorkersService
        .load()
        .then((next) => {
          if (cancelled) return
          setLoad(next)
          setError(null)
        })
        .catch((reason: unknown) => {
          if (!cancelled) setError(reason instanceof Error ? reason.message : 'Không tải được trạng thái máy xử lý AI.')
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    void fetchLoad()
    const timer = window.setInterval(() => void fetchLoad(), REFRESH_MS)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [])

  return { load, loading, error }
}
