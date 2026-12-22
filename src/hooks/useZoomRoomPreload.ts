import { useEffect } from 'react'

/** How long before a class starts its room files are fetched. */
const AHEAD_MS = 2 * 60 * 60 * 1000

interface PreloadableClass {
  provider?: string | null
  status: string
  startTime: string
  endTime: string
}

let started = false

/** A class that meets in HocLuc's own Zoom room and opens within two hours, or is open now. */
export function opensRoomSoon(liveClass: PreloadableClass | null, nowMs: number) {
  if (!liveClass || liveClass.provider !== 'ZOOM_VIDEO_SDK') return false
  if (liveClass.status === 'LIVE') return true
  return liveClass.status === 'SCHEDULED'
    && nowMs >= Date.parse(liveClass.startTime) - AHEAD_MS
    && nowMs <= Date.parse(liveClass.endTime)
}

/**
 * Fetches Zoom's room files (about 10 MB, kept by the browser for a year) while the teacher waits on the schedule,
 * so "Vào dạy" opens the room in about a second instead of after the download. Once per page load, and not on a
 * connection that asks to save data.
 */
export function useZoomRoomPreload(liveClass: PreloadableClass | null, nowMs: number) {
  const soon = opensRoomSoon(liveClass, nowMs)
  useEffect(() => {
    if (!soon || started) return
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    if (saveData) return
    // After the schedule itself has loaded.
    const timer = window.setTimeout(() => {
      if (started) return
      started = true
      import('@zoom/videosdk')
        .then(({ default: ZoomVideo }) => ZoomVideo.preloadDependentAssets())
        .catch(() => {
          started = false
        })
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [soon])
}
