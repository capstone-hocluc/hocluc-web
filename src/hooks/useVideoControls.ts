import { useState, type RefObject } from 'react'
import { videoSdkFailure, type VideoSdkParticipant, type VideoSdkStream } from '../lib/video-sdk'
import type { RoomView } from './useZoomMeeting'

interface ShareTargets {
  video: RefObject<HTMLVideoElement | null>
  canvas: RefObject<HTMLCanvasElement | null>
}

/** The mic, camera, screen share and view of the person in the room, in the shape the room's control bar takes. */
export function useVideoControls(stream: VideoSdkStream | null, self: VideoSdkParticipant | null, share: ShareTargets, teacher: boolean) {
  const [view, setView] = useState<RoomView>(teacher ? 'gallery' : 'speaker')
  const [notice, setNotice] = useState('')
  const run = (operation: () => Promise<unknown>, fallback: string) => {
    setNotice('')
    operation().catch((error: unknown) => setNotice(videoSdkFailure(error, fallback)))
  }
  const mic = () => {
    if (!stream || !self) return
    if (!self.audio) run(() => stream.startAudio(), 'Không kết nối được âm thanh')
    else if (self.muted) run(() => stream.unmuteAudio(), 'Không bật được mic')
    else run(() => stream.muteAudio(), 'Không tắt được mic')
  }
  const camera = () => {
    if (!stream || !self) return
    run(() => self.bVideoOn ? stream.stopVideo() : stream.startVideo(), 'Không đổi được camera')
  }
  const toggleShare = () => {
    if (!stream || !self) return
    if (self.sharerOn) { run(() => stream.stopShareScreen(), 'Không dừng được chia sẻ'); return }
    const target = stream.isStartShareScreenWithVideoElement() ? share.video.current : share.canvas.current
    if (target) run(() => stream.startShareScreen(target), 'Không chia sẻ được màn hình')
  }
  const toggleView = () => setView((current) => current === 'gallery' ? 'speaker' : 'gallery')
  return { self, custom: true, notice, mic, camera, share: toggleShare, view, toggleView }
}
