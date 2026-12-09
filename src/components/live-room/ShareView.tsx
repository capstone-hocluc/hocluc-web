import { useEffect, useRef } from 'react'
import type { VideoSdkStream } from '../../lib/video-sdk'

/** The screen someone shares, drawn in its own player container as Zoom requires. */
export default function ShareView({ stream, userId }: { stream: VideoSdkStream; userId: number }) {
  const slotRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const slot = slotRef.current
    if (!slot) return
    let player: HTMLElement | null = null
    let cancelled = false
    stream.attachShareView(userId).then((result) => {
      if (!(result instanceof HTMLElement)) return
      if (cancelled) {
        void stream.detachShareView(userId, result).catch(() => undefined)
        result.remove()
        return
      }
      player = result
      slot.appendChild(result)
    }).catch(() => undefined)
    return () => {
      cancelled = true
      if (!player) return
      const element = player
      void stream.detachShareView(userId, element as Parameters<VideoSdkStream['detachShareView']>[1]).catch(() => undefined)
      element.remove()
    }
  }, [stream, userId])
  return (
    <video-player-container className="hocluc-video-share block size-full">
      <div ref={slotRef} className="size-full" />
    </video-player-container>
  )
}
