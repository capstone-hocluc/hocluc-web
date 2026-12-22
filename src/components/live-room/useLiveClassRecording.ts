import { useEffect, useState } from 'react'
import { safeExternalUrl } from '../../lib/scheduling'
import { getLiveClassRecordings } from '../../services/courseService'
import type { ConsoleLiveClass } from '../../services/liveClassService'

/** `host` is the class's teacher or the back office, who wait for a recording still being copied from Zoom. */
export function useLiveClassRecording(liveClass: ConsoleLiveClass, host: boolean) {
  const wanted = liveClass.status === 'COMPLETED' && (host || (liveClass.recordingCount ?? 0) > 0)
  const [recording, setRecording] = useState<{ url: string | null; status: string }>({ url: null, status: '' })

  useEffect(() => {
    if (!wanted) return
    const abort = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    const refresh = async () => {
      try {
        const recordings = await getLiveClassRecordings(liveClass.id, abort.signal)
        if (abort.signal.aborted) return
        const ready = recordings.find((item) => item.status === 'READY' && item.recordingUrl)
        const url = safeExternalUrl(ready?.recordingUrl)
        if (url) {
          setRecording({ url, status: '' })
          if (ready?.urlExpiresAt) {
            const delay = Math.max(5000, Date.parse(ready.urlExpiresAt) - Date.now() - 60_000)
            timer = setTimeout(() => void refresh(), delay)
          }
          return
        }
        const processing = recordings.some((item) => item.status === 'PROCESSING')
        const failed = recordings.some((item) => item.status === 'FAILED')
        setRecording({ url: null, status: processing ? 'Đang xử lý bản ghi' : failed ? 'Không tải được bản ghi' : '' })
        if (processing || (host && !recordings.length)) timer = setTimeout(() => void refresh(), 10_000)
      } catch {
        if (!abort.signal.aborted) setRecording({ url: null, status: 'Không tải được bản ghi' })
      }
    }
    void refresh()
    return () => {
      abort.abort()
      clearTimeout(timer)
    }
  }, [wanted, liveClass.id, host])

  return wanted ? recording : { url: null, status: '' }
}
