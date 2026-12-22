import { Camera, CameraOff, CircleDot, Headphones, LayoutGrid, LogOut, Maximize, MessageCircle, Mic, MicOff, Minimize, MonitorUp, Users, View } from 'lucide-react'
import Button from '../console/button'
import ControlButton from './ControlButton'
import RoomDeviceMenu from './RoomDeviceMenu'
import type { VideoDevices } from '../../hooks/useVideoDevices'
import type { RoomView } from '../../hooks/useZoomMeeting'

/** What the bar needs from either kind of room: a Zoom meeting or a room inside HocLuc. */
export interface RoomControlState {
  self: { audio?: unknown; muted?: boolean; bVideoOn?: boolean; sharerOn?: boolean } | null
  /** HocLuc's own mic, camera and share buttons work; otherwise Zoom's toolbar shows them. */
  custom: boolean
  audioBlocked?: boolean
  sharePreview?: 'video' | 'canvas' | null
  mic: () => void
  camera: () => void
  share: () => void
  view: RoomView
  toggleView: () => void
}

interface RoomControlsProps {
  controls: RoomControlState
  devices?: VideoDevices
  /** The teacher's cloud recording, where the room has it. */
  recording?: { on: boolean; busy: boolean; onToggle: () => void } | null
  teacher: boolean
  panel: 'class' | 'chat' | null
  unread: number
  /** The current user is talking: the mic lights up green. */
  speaking: boolean
  fullscreen: boolean
  onFullscreen: () => void
  onChat: () => void
  onParticipants: () => void
  onLeave: () => void
  onEnd: () => void
}

export default function RoomControls({ controls, devices, recording, teacher, panel, unread, speaking, fullscreen, onFullscreen, onChat, onParticipants, onLeave, onEnd }: RoomControlsProps) {
  const { self } = controls
  const sharing = controls.sharePreview ?? self?.sharerOn
  return (
    <footer className="flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-card-border bg-card-background px-4 py-2 lg:grid lg:grid-cols-[1fr_auto_1fr]">
      <div className="hidden lg:block" />
      <div className="flex flex-wrap items-center justify-center gap-1">
        {controls.custom && (
          <>
            <div className="flex items-start">
              {controls.audioBlocked || !self?.audio
                ? <ControlButton label={controls.audioBlocked ? 'Bật âm thanh' : 'Kết nối âm thanh'} icon={Headphones} onClick={controls.mic} />
                : self.muted
                  ? <ControlButton label="Bật mic" icon={MicOff} tone="off" onClick={controls.mic} />
                  : <ControlButton label="Tắt mic" icon={Mic} tone={speaking ? 'speaking' : 'default'} onClick={controls.mic} />}
              {devices && <RoomDeviceMenu controls={devices} group="audio" />}
            </div>
            <div className="flex items-start">
              {self?.bVideoOn
                ? <ControlButton label="Tắt camera" icon={Camera} onClick={controls.camera} />
                : <ControlButton label="Bật camera" icon={CameraOff} tone="off" onClick={controls.camera} />}
              {devices && <RoomDeviceMenu controls={devices} group="camera" />}
            </div>
            {teacher && <ControlButton label={sharing ? 'Dừng chia sẻ' : 'Chia sẻ'} icon={MonitorUp} tone={sharing ? 'active' : 'default'} onClick={controls.share} />}
            {recording && <ControlButton label={recording.on ? 'Dừng ghi hình' : 'Ghi hình'} icon={CircleDot} tone={recording.on ? 'off' : 'default'} disabled={recording.busy} onClick={recording.onToggle} />}
            <span className="mx-2 h-9 w-px bg-card-border" aria-hidden="true" />
          </>
        )}
        <ControlButton label="Trò chuyện" icon={MessageCircle} tone={panel === 'chat' ? 'active' : 'default'} badge={unread} onClick={onChat} />
        {teacher && <ControlButton label="Lớp học" icon={Users} tone={panel === 'class' ? 'active' : 'default'} onClick={onParticipants} />}
        <ControlButton label={controls.view === 'gallery' ? 'Người nói' : 'Bộ sưu tập'} icon={controls.view === 'gallery' ? View : LayoutGrid} onClick={controls.toggleView} />
        <ControlButton label={fullscreen ? 'Thu nhỏ' : 'Toàn màn hình'} icon={fullscreen ? Minimize : Maximize} onClick={onFullscreen} />
      </div>
      <div className="flex items-center gap-2 lg:justify-self-end">
        <Button size="sm" shape="pill" variant="danger" appearance="outline" onClick={onLeave}><LogOut size={16} />Rời lớp</Button>
        {teacher && <Button size="sm" shape="pill" variant="danger" onClick={onEnd}>Kết thúc buổi</Button>}
      </div>
    </footer>
  )
}
