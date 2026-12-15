import { useEffect, useRef, useState } from 'react'
import type { VideoSdkStream } from '../../lib/video-sdk'
import Notice from '../console/notice'

/** Mounts the SDK's remote share player in its own container. */
export default function ShareView({ stream, userId }: { stream: VideoSdkStream; userId: number }) {
  const slotRef = useRef<HTMLElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const slot = slotRef.current
    if (!slot) return
    let cancelled = false
    let player: Exclude<Parameters<VideoSdkStream['detachShareView']>[1], string>
    const detach = (element: NonNullable<typeof player>) => {
      void stream.detachShareView(userId, element).catch(() => undefined)
      element.remove()
    }
    stream.attachShareView(userId).then((result) => {
      if (!(result instanceof HTMLElement)) throw result
      if (cancelled) detach(result)
      else {
        player = result
        slot.appendChild(result)
      }
    }).catch(() => {
      if (!cancelled) setFailed(true)
    })
    return () => {
      cancelled = true
      if (player) detach(player)
    }
  }, [stream, userId])

  return (
    <>
      <video-player-container ref={slotRef} className="hocluc-video-share block size-full" />
      {failed && <Notice tone="warning" className="absolute mx-3">Không hiển thị được màn hình chia sẻ</Notice>}
    </>
  )
}
