import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { getVideoPreviewUrl } from '../../../services/videoLibraryService'

const previewUrls = new Map<string, { request: Promise<string>; expiresAt: number }>()

function getThumbnailUrl(fileId: string): Promise<string> {
  const cached = previewUrls.get(fileId)
  if (cached && cached.expiresAt > Date.now()) return cached.request

  const requestedAt = Date.now()
  const request = getVideoPreviewUrl(fileId).then(
    ({ url, expiresInSeconds }) => {
      entry.expiresAt = requestedAt + expiresInSeconds * 1000
      const remaining = entry.expiresAt - Date.now()
      if (remaining > 0) {
        window.setTimeout(() => {
          if (previewUrls.get(fileId) === entry) previewUrls.delete(fileId)
        }, remaining)
      } else {
        previewUrls.delete(fileId)
      }
      return url
    },
    (error: unknown) => {
      previewUrls.delete(fileId)
      throw error
    }
  )
  const entry = { request, expiresAt: Infinity }
  previewUrls.set(fileId, entry)
  return request
}

export function useVideoFrame(fileId?: string) {
  const tileRef = useRef<HTMLSpanElement>(null)
  const [source, setSource] = useState<{ fileId: string; url: string }>()
  const [readySource, setReadySource] = useState<typeof source>()
  const currentSource = source?.fileId === fileId ? source : undefined

  useEffect(() => {
    const tile = tileRef.current
    if (!tile || !fileId || typeof IntersectionObserver === 'undefined') return

    let active = true
    const observer = new IntersectionObserver(([entry]) => {
      if (!active || !entry.isIntersecting) return
      observer.disconnect()
      void getThumbnailUrl(fileId).then(
        (url) => {
          if (active) setSource({ fileId, url })
        },
        () => {}
      )
    })
    observer.observe(tile)
    return () => {
      active = false
      observer.disconnect()
    }
  }, [fileId])

  function seekToFrame({ currentTarget: video }: SyntheticEvent<HTMLVideoElement>) {
    if (Number.isFinite(video.duration) && video.duration > 0) {
      video.currentTime = video.duration > 1 ? 1 : video.duration / 2
    }
  }

  function showFrame({ currentTarget: video }: SyntheticEvent<HTMLVideoElement>) {
    if (!video.seeking && video.videoWidth > 0) setReadySource(currentSource)
  }

  return {
    tileRef,
    src: currentSource?.url,
    ready: currentSource !== undefined && readySource === currentSource,
    seekToFrame,
    showFrame,
    hideFrame: () => setSource(undefined),
  }
}
