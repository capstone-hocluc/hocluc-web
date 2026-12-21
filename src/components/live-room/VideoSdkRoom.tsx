import { useMemo, useRef, useState } from 'react'
import { CircleDot } from 'lucide-react'
import Button from '../console/button'
import ConfirmDialog from '../console/confirm-dialog'
import Notice from '../console/notice'
import { Badge } from '../tailgrids/core/badge'
import { Skeleton } from '../tailgrids/core/skeleton'
import AudioConnectionPrompt from './AudioConnectionPrompt'
import ChatPanel from './ChatPanel'
import RoomControls from './RoomControls'
import RoomControlsSkeleton from './RoomControlsSkeleton'
import RoomHeader from './RoomHeader'
import RoomSidePanel, { type RoomTab } from './RoomSidePanel'
import RoomSidePanelSkeleton from './RoomSidePanelSkeleton'
import RoomTeacherButton from './RoomTeacherButton'
import VideoClassPanel from './VideoClassPanel'
import VideoStage from './VideoStage'
import { useActiveShare } from '../../hooks/useActiveShare'
import { useActiveSpeakers } from '../../hooks/useActiveSpeakers'
import { useLocalSpeaking } from '../../hooks/useLocalSpeaking'
import { useRoomDisplay } from '../../hooks/useRoomDisplay'
import { useVideoChat } from '../../hooks/useVideoChat'
import { useVideoControls } from '../../hooks/useVideoControls'
import { useVideoParticipants } from '../../hooks/useVideoParticipants'
import { useVideoRecording } from '../../hooks/useVideoRecording'
import { useVideoSdkRoom } from '../../hooks/useVideoSdkRoom'
import { ApiError } from '../../lib/api'
import { dateKeyOfInstant, formatDdMmYyyy, formatTimeRangeFromInstants } from '../../lib/liveScheduleFormat'
import { endLiveClass, type LiveRoom } from '../../services/liveClassService'

interface VideoSdkRoomProps {
  room: LiveRoom
  liveClassId: string
  teacher: boolean
  onLeave: () => void
  /** Asks the server for a fresh room token and joins again. */
  onRetry: () => void
}

const CLOSED: Record<'ended' | 'removed', string> = {
  ended: 'Buổi học đã kết thúc.',
  removed: 'Giảng viên đã mời bạn ra khỏi lớp.',
}

/** A class room inside HocLuc on Zoom's Video SDK, in the same frame as a Zoom meeting room. */
export default function VideoSdkRoom({ room, liveClassId, teacher, onLeave, onRetry }: VideoSdkRoomProps) {
  const { client, stream, status, closedBy, leave } = useVideoSdkRoom(room)
  const participants = useVideoParticipants(client)
  const { self, people, currentUserId } = participants
  const shareVideoRef = useRef<HTMLVideoElement>(null)
  const shareCanvasRef = useRef<HTMLCanvasElement>(null)
  const inRoom = status === 'ready' && client && stream
  const controls = useVideoControls(inRoom ? client : null, inRoom ? stream : null, self, { video: shareVideoRef, canvas: shareCanvasRef }, teacher)
  const [panel, setPanel] = useState<RoomTab | null>(() => window.matchMedia('(min-width: 768px)').matches ? (teacher ? 'class' : 'chat') : null)
  const chat = useVideoChat(liveClassId, status === 'ready' && Boolean(client), panel === 'chat')
  const recording = useVideoRecording(client, teacher)
  const activeSpeakers = useActiveSpeakers(inRoom ? client : null)
  const localSpeaking = useLocalSpeaking(
    inRoom ? client : null,
    Boolean(inRoom && self?.audio === 'computer' && !self.muted),
    controls.deviceControls.devices?.microphone.active,
  )
  const speaking = useMemo(() => {
    const speakers = new Set(activeSpeakers)
    if (currentUserId !== undefined) {
      if (localSpeaking) speakers.add(currentUserId)
      else speakers.delete(currentUserId)
    }
    return speakers
  }, [activeSpeakers, currentUserId, localSpeaking])
  const activeShare = useActiveShare(client)
  const { fullscreen, toggleFullscreen, elapsed } = useRoomDisplay(status === 'ready' && Boolean(client))
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [ending, setEnding] = useState(false)
  const [endError, setEndError] = useState('')

  // The speaker view follows whoever spoke last; until someone speaks it shows the teacher.
  const [lastSpeaker, setLastSpeaker] = useState<number>()
  const [heard, setHeard] = useState(speaking)
  if (heard !== speaking) {
    setHeard(speaking)
    const next = [...speaking].find((userId) => userId !== currentUserId) ?? [...speaking][0]
    if (next !== undefined) setLastSpeaker(next)
  }
  const featuredId = lastSpeaker ?? people.find((person) => person.isHost && person.userId !== currentUserId)?.userId

  const handleLeave = async () => {
    try { await leave() } catch { /* Leaving must work even when Zoom has disconnected. */ }
    onLeave()
  }

  const handleEnd = async () => {
    if (ending) return
    setEnding(true)
    setEndError('')
    try {
      // The class ends on HocLuc first, so a failure leaves the room open to try again.
      await endLiveClass(liveClassId)
      try { await leave(true) } catch { /* Students drop out once the class is over on HocLuc. */ }
      onLeave()
    } catch (error) {
      setConfirmEnd(false)
      setEndError(error instanceof ApiError && error.message ? error.message : 'Không kết thúc được buổi học. Hãy thử lại.')
    } finally {
      setEnding(false)
    }
  }

  const connecting = status === 'connecting' || (status === 'ready' && !client)
  const time = `${formatDdMmYyyy(dateKeyOfInstant(room.startTime))} · ${formatTimeRangeFromInstants(room.startTime, room.endTime)}`
  const shareUserId = activeShare === currentUserId ? 0 : activeShare
  const showTab = (tab: RoomTab) => { if (tab === 'chat') chat.clearUnread(); setPanel(tab) }
  const toggleTab = (tab: RoomTab) => { if (panel === tab) setPanel(null); else showTab(tab) }
  const sharePreview = controls.sharePreview

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-background-gray-secondary">
      {!fullscreen && (
        <RoomHeader title={room.title} time={{ start: room.startTime, label: time }} live={inRoom ? { elapsed, people: people.length } : null}>
          <RoomTeacherButton
            teacherId={room.teacherId}
            teacherName={room.teacherName}
            hidden={teacher}
          />
          {recording.on && <Badge color="error" size="md" prefixIcon={<CircleDot />}>{recording.paused ? 'Đã tạm dừng ghi hình' : 'Đang ghi hình'}</Badge>}
          {!inRoom && <Button size="sm" shape="pill" variant="danger" appearance="outline" onClick={() => void handleLeave()} disabled={ending}>Rời lớp</Button>}
        </RoomHeader>
      )}
      {endError && <Notice tone="danger" className="mx-3 mt-3">{endError}</Notice>}
      <div className={`relative flex min-h-0 flex-1 ${fullscreen ? '' : 'gap-3 p-3'}`} aria-busy={connecting}>
        <div className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center">
          {inRoom && <VideoStage stream={stream} people={people} currentUserId={currentUserId} speaking={speaking} view={controls.view} shareUserId={shareUserId} featuredId={featuredId} />}
          <video ref={shareVideoRef} className="hocluc-local-share" data-active={sharePreview === 'video'} muted playsInline autoPlay aria-label="Màn hình của bạn" />
          <canvas ref={shareCanvasRef} className="hocluc-local-share" data-active={sharePreview === 'canvas'} aria-label="Màn hình của bạn" />
          {inRoom && controls.audioPrompt && <AudioConnectionPrompt message={controls.audioPrompt} onConnect={controls.connectAudio} />}
          {connecting && <Skeleton role="status" aria-label="Đang vào phòng học" className={`absolute inset-0 h-full w-full ${fullscreen ? 'rounded-none' : 'rounded-2xl'}`} />}
          {(status === 'failed' || status === 'closed') && (
            <Notice tone={status === 'failed' ? 'danger' : 'info'} className="max-w-xl">
              {status === 'failed' ? 'Không vào được phòng học.' : closedBy ? CLOSED[closedBy] : 'Bạn đã rời phòng học.'}
              {status === 'failed' && <Button size="sm" appearance="outline" onClick={onRetry}>Thử lại</Button>}
            </Notice>
          )}
        </div>
        {connecting && panel && <RoomSidePanelSkeleton teacher={teacher} />}
        {inRoom && panel && (
          <div className={`absolute z-10 flex md:static md:inset-auto ${fullscreen ? 'inset-0' : 'inset-3'}`}>
            <RoomSidePanel
              active={panel}
              onChange={showTab}
              onClose={() => setPanel(null)}
              tabs={[
                ...(teacher ? [{ value: 'class' as const, label: `Lớp học (${people.length})`, content: <VideoClassPanel client={client} stream={stream} state={participants} speaking={speaking} /> }] : []),
                { value: 'chat' as const, label: 'Trò chuyện', badge: chat.unread, content: <ChatPanel chat={chat} currentUserId={currentUserId} /> },
              ]}
            />
          </div>
        )}
      </div>
      {recording.error && <Notice tone="warning" className="mx-3 mb-3">{recording.error}</Notice>}
      {controls.notice && <Notice tone="warning" className="mx-3 mb-3">{controls.notice}</Notice>}
      {controls.deviceControls.deviceNotice && <Notice tone="warning" className="mx-3 mb-3">{controls.deviceControls.deviceNotice}</Notice>}
      {connecting && <RoomControlsSkeleton teacher={teacher} />}
      {inRoom && (
        <RoomControls
          controls={controls}
          devices={controls.deviceControls}
          recording={teacher ? { on: recording.on, busy: recording.busy, onToggle: () => void recording.toggle() } : null}
          teacher={teacher}
          panel={panel}
          unread={chat.unread}
          speaking={localSpeaking}
          fullscreen={fullscreen}
          onFullscreen={() => void toggleFullscreen()}
          onChat={() => toggleTab('chat')}
          onParticipants={() => toggleTab('class')}
          onLeave={() => void handleLeave()}
          onEnd={() => setConfirmEnd(true)}
        />
      )}
      {confirmEnd && (
        <ConfirmDialog
          title="Kết thúc buổi học?"
          description="Phòng học đóng với mọi người và học viên không thể vào lại buổi học này."
          cancelLabel="Quay lại"
          confirmLabel="Kết thúc buổi"
          busyLabel="Đang kết thúc…"
          variant="danger"
          busy={ending}
          onCancel={() => setConfirmEnd(false)}
          onConfirm={() => void handleEnd()}
        />
      )}
    </main>
  )
}
