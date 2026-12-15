import { useState } from 'react'
import { Mic, MicOff, UserX } from 'lucide-react'
import Button from '../console/button'
import ConfirmDialog from '../console/confirm-dialog'
import { IconAction } from '../console/icon-action'
import Notice from '../console/notice'
import ParticipantRow from './ParticipantRow'
import type { useVideoParticipants } from '../../hooks/useVideoParticipants'
import type { VideoSdkClient, VideoSdkParticipant, VideoSdkStream } from '../../lib/video-sdk'

interface VideoClassPanelProps {
  client: VideoSdkClient
  stream: VideoSdkStream
  state: ReturnType<typeof useVideoParticipants>
  speaking: ReadonlySet<number>
}

function micDetail(person: VideoSdkParticipant, self: boolean, talking: boolean) {
  const mic = talking ? 'Đang nói' : !person.audio ? 'Chưa có âm thanh' : person.muted ? 'Đã tắt mic' : 'Đang bật mic'
  return self ? `Bạn · ${mic}` : mic
}

/** The teacher's list of who is in the room, with the host's mic and remove controls. */
export default function VideoClassPanel({ client, stream, state, speaking }: VideoClassPanelProps) {
  const [removing, setRemoving] = useState<VideoSdkParticipant | null>(null)
  const { people, currentUserId, notice, action } = state
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3">
      {notice && <Notice tone="danger" className="mb-3">{notice}</Notice>}
      <div className="mb-2 px-2">
        <Button size="sm" appearance="outline" className="w-full" onClick={() => void action(() => stream.muteAllAudio())}>Tắt mic tất cả</Button>
      </div>
      {people.map((person) => {
        const self = person.userId === currentUserId
        const talking = speaking.has(person.userId) && !person.muted
        return (
          <ParticipantRow key={person.userId} name={person.displayName || 'Học viên'} detail={micDetail(person, self, talking)} speaking={talking}>
            <IconAction
              label={!person.audio ? 'Chưa kết nối âm thanh' : person.muted ? (self ? 'Bật mic' : 'Mời bật mic') : 'Tắt mic'}
              icon={person.muted || !person.audio ? MicOff : Mic}
              disabled={!person.audio}
              // Zoom lets the host mute anyone but only asks the person to unmute.
              onClick={() => void action(() => person.muted ? stream.unmuteAudio(self ? undefined : person.userId) : stream.muteAudio(self ? undefined : person.userId))}
            />
            {!self && <IconAction label="Mời ra" icon={UserX} variant="danger" onClick={() => setRemoving(person)} />}
          </ParticipantRow>
        )
      })}
      {removing && (
        <ConfirmDialog
          title="Mời ra khỏi lớp?"
          description={removing.displayName}
          cancelLabel="Quay lại"
          confirmLabel="Mời ra"
          variant="danger"
          onCancel={() => setRemoving(null)}
          onConfirm={() => { void action(() => client.removeUser(removing.userId)); setRemoving(null) }}
        />
      )}
    </div>
  )
}
