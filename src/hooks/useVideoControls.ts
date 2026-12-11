import { useEffect, useRef, useState, type RefObject } from 'react'
import { videoSdkErrorCode, type VideoSdkClient, type VideoSdkParticipant, type VideoSdkStream } from '../lib/video-sdk'
import type { RoomView } from './useZoomMeeting'

interface ShareTargets {
  video: RefObject<HTMLVideoElement | null>
  canvas: RefObject<HTMLCanvasElement | null>
}

function shareError(error: unknown) {
  const code = videoSdkErrorCode(error)
  if (code === 6202) return 'Trình duyệt không hỗ trợ chia sẻ màn hình'
  if (code === 6204) return 'Bạn chưa có quyền chia sẻ màn hình'
  if (code === 6200 || code === 6201 || code === 6209 || (error instanceof DOMException && error.name === 'NotAllowedError')) {
    return 'Quyền chia sẻ màn hình chưa được cấp'
  }
  return 'Không chia sẻ được màn hình'
}

export function useVideoControls(
  client: VideoSdkClient | null, stream: VideoSdkStream | null, self: VideoSdkParticipant | null,
  share: ShareTargets, teacher: boolean,
) {
  const [view, setView] = useState<RoomView>(teacher ? 'gallery' : 'speaker')
  const [notice, setNotice] = useState('')
  const [audioBlocked, setAudioBlocked] = useState(false)
  const [sharePreview, setSharePreview] = useState<'video' | 'canvas' | null>(null)
  const audioPending = useRef(false)
  const sharePending = useRef(false)
  const shareStopped = useRef(false)

  useEffect(() => {
    if (!client) return
    const blockAudio = () => setAudioBlocked(true)
    const stopShare = () => {
      shareStopped.current = true
      setSharePreview(null)
    }
    client.on('auto-play-audio-failed', blockAudio)
    client.on('passively-stop-share', stopShare)
    return () => {
      client.off('auto-play-audio-failed', blockAudio)
      client.off('passively-stop-share', stopShare)
    }
  }, [client])

  const run = async (operation: () => Promise<unknown>, failure: (error: unknown) => string) => {
    setNotice('')
    try {
      // Media actions resolve to an empty string on success, but can return a failure object.
      const result = await operation()
      if (result !== '') throw result
      return true
    } catch (error) {
      setNotice(failure(error))
      return false
    }
  }

  const mic = async () => {
    if (!stream || !self || audioPending.current) return
    audioPending.current = true
    try {
      if (audioBlocked) {
        // Zoom resumes playback on the next page gesture. Preserve the current mic state.
        setAudioBlocked(false)
        if (self.audio) return
      }
      if (!self.audio) {
        await run(() => stream.startAudio({ mute: !teacher }), (error) =>
          videoSdkErrorCode(error) === 6010 ? 'Không truy cập được micrô' : 'Không kết nối được âm thanh')
      } else if (self.muted) await run(() => stream.unmuteAudio(), () => 'Không bật được mic')
      else await run(() => stream.muteAudio(), () => 'Không tắt được mic')
    } finally {
      audioPending.current = false
    }
  }

  const camera = () => {
    if (stream && self) void run(() => self.bVideoOn ? stream.stopVideo() : stream.startVideo(), () => 'Không đổi được camera')
  }

  const toggleShare = async () => {
    if (!stream || !self || sharePending.current) return
    sharePending.current = true
    try {
      if (sharePreview || self.sharerOn) {
        if (await run(() => stream.stopShareScreen(), () => 'Không dừng được chia sẻ')) setSharePreview(null)
        return
      }
      if (typeof navigator.mediaDevices?.getDisplayMedia !== 'function') {
        setNotice('Trình duyệt không hỗ trợ chia sẻ màn hình')
        return
      }
      const mode = stream.isStartShareScreenWithVideoElement() ? 'video' : 'canvas'
      const target = share[mode].current
      shareStopped.current = false
      if (target && await run(() => stream.startShareScreen(target), shareError) && !shareStopped.current) setSharePreview(mode)
    } finally {
      sharePending.current = false
    }
  }

  return {
    self, custom: true, notice, audioBlocked, sharePreview,
    mic: () => void mic(), camera, share: () => void toggleShare(), view,
    toggleView: () => setView((current) => current === 'gallery' ? 'speaker' : 'gallery'),
  }
}
