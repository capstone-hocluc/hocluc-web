import { useEffect, useRef } from 'react'
import { MicOff } from 'lucide-react'
import type { VideoQuality } from '@zoom/videosdk'
import { ChatAvatar } from '../console/chat-presentation'
import { cn } from '../../lib/cn'
import type { VideoSdkParticipant, VideoSdkStream } from '../../lib/video-sdk'

// VideoQuality.Video_360P and Video_720P, kept as numbers so the SDK loads only when a room opens.
const SMALL = 2 as VideoQuality
const LARGE = 3 as VideoQuality

interface VideoTileProps {
  stream: VideoSdkStream
  person: VideoSdkParticipant
  self: boolean
  speaking: boolean
  /** The featured tile asks Zoom for a sharper picture. */
  large?: boolean
  className?: string
}

/** One person in the room: their camera when it is on, otherwise their initials. */
export default function VideoTile({ stream, person, self, speaking, large = false, className }: VideoTileProps) {
  const slotRef = useRef<HTMLDivElement>(null)
  const videoOn = person.bVideoOn
  useEffect(() => {
    const slot = slotRef.current
    if (!videoOn || !slot) return
    let player: HTMLElement | null = null
    let cancelled = false
    stream.attachVideo(person.userId, large ? LARGE : SMALL).then((result) => {
      if (!(result instanceof HTMLElement)) return
      if (cancelled) {
        void stream.detachVideo(person.userId, result).catch(() => undefined)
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
      void stream.detachVideo(person.userId, element as Parameters<VideoSdkStream['detachVideo']>[1]).catch(() => undefined)
      element.remove()
    }
  }, [large, person.userId, stream, videoOn])
  const name = person.displayName || 'Học viên'
  return (
    // Zoom paints every camera on one canvas beneath the tiles, so a tile showing a camera must stay see-through.
    <div className={cn('hocluc-video-tile relative overflow-hidden rounded-xl ring-2 ring-transparent transition-shadow', speaking && !person.muted && 'ring-badge-success-icon-color', className)}>
      <div ref={slotRef} className="absolute inset-0" />
      {!videoOn && <div className="absolute inset-0 grid place-items-center bg-neutral-800"><ChatAvatar name={name} /></div>}
      <span className="absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] items-center gap-1 rounded-md bg-neutral-900/70 px-2 py-0.5 text-sm text-white">
        {person.audio && person.muted && <MicOff size={14} className="shrink-0" aria-label="Đã tắt mic" />}
        <span className="truncate">{self ? `${name} (Bạn)` : name}</span>
      </span>
    </div>
  )
}
