import { MonitorUp } from 'lucide-react'
import type { RoomView } from '../../hooks/useZoomMeeting'
import type { VideoSdkParticipant, VideoSdkStream } from '../../lib/video-sdk'
import ShareView from './ShareView'
import VideoTile from './VideoTile'
import './video-room.css'

// Browsers draw at most 25 videos at once.
const MAX_TILES = 25
const STRIP_TILES = 6

interface VideoStageProps {
  stream: VideoSdkStream
  people: VideoSdkParticipant[]
  currentUserId?: number
  speaking: ReadonlySet<number>
  view: RoomView
  /** Whose screen is shared, 0 for no one. */
  shareUserId: number
  /** The person the speaker view shows large. */
  featuredId?: number
}

function columnsFor(count: number) {
  if (count <= 1) return 1
  if (count <= 4) return 2
  if (count <= 9) return 3
  if (count <= 16) return 4
  return 5
}

/** The videos of the room: a grid of everyone, or one large picture (a shared screen or the speaker) beside the rest. */
export default function VideoStage({ stream, people, currentUserId, speaking, view, shareUserId, featuredId }: VideoStageProps) {
  const tile = (person: VideoSdkParticipant, className?: string, large = false) => (
    <VideoTile key={person.userId} stream={stream} person={person} self={person.userId === currentUserId} speaking={speaking.has(person.userId)} large={large} className={className} />
  )
  const sharing = shareUserId > 0
  const featured = !sharing && view === 'speaker' ? people.find((person) => person.userId === featuredId) ?? people[0] : undefined

  if (!sharing && !featured) {
    const shown = people.slice(0, MAX_TILES)
    return (
      <video-player-container className="hocluc-video-stage grid size-full content-center gap-2 overflow-y-auto" style={{ gridTemplateColumns: `repeat(${columnsFor(shown.length)}, minmax(0, 1fr))` }}>
        {shown.map((person) => tile(person, 'aspect-video w-full'))}
      </video-player-container>
    )
  }

  // Several player containers may share a page; a shared screen always takes one of its own.
  const others = people.filter((person) => person.userId !== featured?.userId).slice(0, STRIP_TILES)
  return (
    <div className="flex size-full min-h-0 flex-col gap-2 lg:flex-row">
      <div className="relative grid min-h-0 min-w-0 flex-1 place-items-center overflow-hidden rounded-xl bg-neutral-800">
        {featured ? (
          <video-player-container className="hocluc-video-stage block size-full">{tile(featured, 'size-full rounded-none', true)}</video-player-container>
        ) : shareUserId === currentUserId ? (
          <p className="flex items-center gap-2 text-white"><MonitorUp size={20} />Bạn đang chia sẻ màn hình</p>
        ) : <ShareView stream={stream} userId={shareUserId} />}
      </div>
      {others.length > 0 && (
        <video-player-container className="hocluc-video-stage flex shrink-0 gap-2 overflow-x-auto lg:w-48 lg:flex-col lg:overflow-y-auto">
          {others.map((person) => tile(person, 'aspect-video w-40 shrink-0 lg:w-full'))}
        </video-player-container>
      )}
    </div>
  )
}
