import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { videoSdkErrorCode, type VideoSdkClient, type VideoSdkParticipant, type VideoSdkStream } from '../lib/video-sdk'
import { useVideoDevices } from './useVideoDevices'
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
  const [audioPrompt, setAudioPrompt] = useState('')
  const [sharePreview, setSharePreview] = useState<'video' | 'canvas' | null>(null)
  const deviceControls = useVideoDevices(client, stream)
  const { startAudio: startDeviceAudio, toggleCamera } = deviceControls
  const audioPending = useRef(false)
  const autoplayFailures = useRef(0)
  const sharePending = useRef(false)
  const shareStopped = useRef(false)

  const startAudio = useCallback(async () => {
    if (!client || client.getCurrentUserInfo()?.audio || audioPending.current) return
    audioPending.current = true
    const failuresBeforeStart = autoplayFailures.current
    try {
      await startDeviceAudio(!teacher)
      if (autoplayFailures.current === failuresBeforeStart) setAudioPrompt('')
    } catch (error) {
      setAudioPrompt(videoSdkErrorCode(error) === 6010 ? 'Không truy cập được micrô' : 'Không kết nối được âm thanh')
    } finally {
      audioPending.current = false
    }
  }, [client, startDeviceAudio, teacher])

  useEffect(() => {
    if (!client) return
    const blockAudio = () => {
      autoplayFailures.current += 1
      setAudioPrompt('Trình duyệt đã chặn phát âm thanh')
    }
    const stopShare = () => {
      shareStopped.current = true
      setSharePreview(null)
    }
    client.on('auto-play-audio-failed', blockAudio)
    client.on('passively-stop-share', stopShare)
    let active = true
    queueMicrotask(() => {
      if (active) void startAudio()
    })
    return () => {
      active = false
      client.off('auto-play-audio-failed', blockAudio)
      client.off('passively-stop-share', stopShare)
    }
  }, [client, startAudio])

  // Only the teacher shares a screen. The host locks sharing for the whole session, so Zoom refuses a
  // student's share from any app, not only from this page.
  useEffect(() => {
    if (!teacher || !client || !stream || !client.isHost() || stream.isShareLocked()) return
    void Promise.resolve(stream.lockShare(true)).catch(() => undefined)
  }, [client, stream, teacher])

  const run = async (operation: () => Promise<unknown>, failure: (error: unknown) => string) => {
    setNotice('')
    try {
      const result = await operation()
      if (result instanceof Error || videoSdkErrorCode(result) !== undefined) throw result
      return true
    } catch (error) {
      setNotice(failure(error))
      return false
    }
  }

  const connectAudio = () => {
    if (audioPending.current) return
    if (client?.getCurrentUserInfo()?.audio) {
      // Zoom resumes blocked playback on the next page gesture.
      setAudioPrompt('')
    } else {
      void startAudio()
    }
  }

  const mic = async () => {
    if (!stream || !self || audioPending.current) return
    if (audioPrompt || !self.audio) {
      connectAudio()
      return
    }
    audioPending.current = true
    try {
      if (self.muted) await run(() => stream.unmuteAudio(), () => 'Không bật được mic')
      else await run(() => stream.muteAudio(), () => 'Không tắt được mic')
    } finally {
      audioPending.current = false
    }
  }

  const camera = () => {
    if (self) {
      setNotice('')
      void toggleCamera(Boolean(self.bVideoOn))
    }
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
    self, custom: true, notice, audioBlocked: Boolean(audioPrompt), audioPrompt, connectAudio, sharePreview, deviceControls,
    mic: () => void mic(), camera, share: () => void toggleShare(), view,
    toggleView: () => setView((current) => current === 'gallery' ? 'speaker' : 'gallery'),
  }
}
