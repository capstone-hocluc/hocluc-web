import { useEffect, useState } from 'react'
import { safeExternalUrl } from '../../../lib/scheduling'
import { getLiveClassRecordings } from '../../../services/courseService'
import type { ConsoleLiveClass } from '../../../services/liveClassService'

/** A finished class's replay address, fetched only when the class says it has recordings. */
export function useLiveClassRecording(liveClass: ConsoleLiveClass) {
  const [url, setUrl] = useState<string | null>(null)
  const wanted = liveClass.status === 'COMPLETED' && (liveClass.recordingCount ?? 0) > 0

  useEffect(() => {
    if (!wanted) return
    let alive = true
    getLiveClassRecordings(liveClass.id)
      .then((recordings) => {
        const ready = recordings.find((item) => item.status !== 'PROCESSING' && item.recordingUrl)
        if (alive) setUrl(safeExternalUrl(ready?.recordingUrl))
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [wanted, liveClass.id])

  return { wanted, url }
}
