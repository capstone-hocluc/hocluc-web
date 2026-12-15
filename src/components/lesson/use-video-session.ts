import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { getLessonVideoStreamUrl } from '../../services/lessonService'
import { getErrorMessage } from '../../lib/errors'

export const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const
export const MAX_STREAM_RETRIES = 2

const REFRESH_LEAD_SECONDS = 300
const MIN_REFRESH_DELAY_MS = 5_000
const REFRESH_RETRY_MS = 30_000
const HEARTBEAT_MS = 30_000
const FORBIDDEN_MESSAGE = 'Bạn cần sở hữu khóa học để xem video này'
const PLAYER_ERROR_MESSAGE =
  'Không thể phát video. Liên kết có thể đã hết hạn hoặc bạn chưa có quyền xem.'

export type VideoSessionStatus = 'idle' | 'loading' | 'ready' | 'error' | 'forbidden'

interface SessionState {
  streamKey: string
  status: VideoSessionStatus
  streamUrl?: string
  message?: string
}

interface VideoSessionOptions {
  lessonId: string
  videoId: string
  enabled: boolean
  videoRef: RefObject<HTMLVideoElement | null>
  /** Saved watch position of this video, used when there is no in-page position to keep. */
  resumeSeconds: number
  onHeartbeat: () => void
}

/** Signed links are refreshed this far ahead of expiry, or halfway for short-lived ones. */
function refreshDelayMs(expiresInSeconds: number): number | null {
  if (!Number.isFinite(expiresInSeconds) || expiresInSeconds <= 0) return null
  const lead = Math.min(REFRESH_LEAD_SECONDS, expiresInSeconds / 2)
  return Math.max((expiresInSeconds - lead) * 1000, MIN_REFRESH_DELAY_MS)
}

export function useVideoSession({
  lessonId,
  videoId,
  enabled,
  videoRef,
  resumeSeconds,
  onHeartbeat,
}: VideoSessionOptions) {
  const streamKey = videoId ? `${lessonId}:${videoId}` : ''
  const [state, setState] = useState<SessionState>({ streamKey: '', status: 'idle' })
  const [requestKey, setRequestKey] = useState(0)
  const [retryCounts, setRetryCounts] = useState<Record<string, number>>({})
  const [rate, setRate] = useState(1)

  const heartbeatRef = useRef(onHeartbeat)
  const snapshotRef = useRef<{ videoId: string; time: number; playing: boolean } | null>(null)
  const appliedUrlRef = useRef<{ videoId: string; url: string } | null>(null)
  const refreshedAfterPlayerError = useRef(new Set<string>())

  useEffect(() => {
    heartbeatRef.current = onHeartbeat
  }, [onHeartbeat])

  const retryCount = retryCounts[streamKey] ?? 0

  // Read the element before the browser drops it, so a new source resumes instead of restarting.
  const captureSnapshot = useCallback(() => {
    const element = videoRef.current
    if (!element || !videoId || appliedUrlRef.current?.videoId !== videoId) return
    snapshotRef.current = {
      videoId,
      time: element.currentTime,
      playing: !element.paused && !element.ended,
    }
  }, [videoId, videoRef])

  useEffect(() => {
    if (!enabled || !videoId) return

    let cancelled = false
    let timer = 0
    const key = `${lessonId}:${videoId}`

    const load = (isRefresh: boolean) => {
      captureSnapshot()
      getLessonVideoStreamUrl(lessonId, videoId)
        .then((result) => {
          if (cancelled) return
          const applied = appliedUrlRef.current
          if (applied?.videoId === videoId && applied.url === result.streamUrl) {
            snapshotRef.current = null
          }
          appliedUrlRef.current = { videoId, url: result.streamUrl }
          setState({ streamKey: key, status: 'ready', streamUrl: result.streamUrl })
          const delay = refreshDelayMs(result.expiresInSeconds)
          if (delay !== null) timer = window.setTimeout(() => load(true), delay)
        })
        .catch((error: unknown) => {
          if (cancelled) return
          if ((error as { status?: number } | null)?.status === 403) {
            setState({ streamKey: key, status: 'forbidden', message: FORBIDDEN_MESSAGE })
            return
          }
          // The link still in the player is valid until it expires; try again quietly.
          if (isRefresh) {
            timer = window.setTimeout(() => load(true), REFRESH_RETRY_MS)
            return
          }
          setState({ streamKey: key, status: 'error', message: getErrorMessage(error) })
        })
    }

    load(false)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [captureSnapshot, enabled, lessonId, requestKey, videoId, videoRef])

  useEffect(() => {
    const element = videoRef.current
    if (!element) return
    element.defaultPlaybackRate = rate
    element.playbackRate = rate
  }, [rate, state.streamUrl, videoRef])

  useEffect(() => {
    if (!enabled || !videoId) return
    const interval = window.setInterval(() => {
      const element = videoRef.current
      if (!element || element.paused || element.ended) return
      heartbeatRef.current()
    }, HEARTBEAT_MS)
    return () => window.clearInterval(interval)
  }, [enabled, videoId, videoRef])

  const requestNewLink = useCallback(() => {
    if (!streamKey) return
    captureSnapshot()
    setRetryCounts((current) => ({ ...current, [streamKey]: (current[streamKey] ?? 0) + 1 }))
    setState({ streamKey, status: 'loading' })
    setRequestKey((current) => current + 1)
  }, [captureSnapshot, streamKey])

  const retry = () => {
    if (retryCount < MAX_STREAM_RETRIES) requestNewLink()
  }

  const handlePlayerError = () => {
    if (!streamKey) return
    if (!refreshedAfterPlayerError.current.has(streamKey) && retryCount < MAX_STREAM_RETRIES) {
      refreshedAfterPlayerError.current.add(streamKey)
      requestNewLink()
      return
    }
    setState({ streamKey, status: 'error', message: PLAYER_ERROR_MESSAGE })
  }

  const handleLoadedMetadata = useCallback(() => {
    const element = videoRef.current
    if (!element) return
    element.defaultPlaybackRate = rate
    element.playbackRate = rate

    const snapshot = snapshotRef.current
    snapshotRef.current = null
    const position = snapshot && snapshot.videoId === videoId ? snapshot.time : resumeSeconds
    if (position > 0 && Number.isFinite(element.duration)) {
      element.currentTime = Math.min(position, element.duration)
    }
    if (snapshot?.videoId === videoId && snapshot.playing) {
      void element.play().catch(() => {})
    }
  }, [rate, resumeSeconds, videoId, videoRef])

  const current = state.streamKey === streamKey ? state : null
  const status: VideoSessionStatus = enabled && videoId ? (current?.status ?? 'loading') : 'idle'

  return {
    status,
    streamUrl: current?.status === 'ready' ? current.streamUrl : undefined,
    message: current?.message,
    retryCount,
    rate,
    setRate,
    retry,
    handlePlayerError,
    handleLoadedMetadata,
  }
}
