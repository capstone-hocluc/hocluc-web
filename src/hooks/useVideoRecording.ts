import { useEffect, useState } from 'react'
import { videoSdkFailure, type VideoSdkClient } from '../lib/video-sdk'

/**
 * Cloud recording of the room. Only the teacher (the room's host) starts and stops it; everyone sees that it is on.
 * The finished recording reaches the class through Zoom's webhook.
 */
export function useVideoRecording(client: VideoSdkClient | null, teacher: boolean) {
  const [on, setOn] = useState(false)
  const [available, setAvailable] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!client) return
    const recording = client.getRecordingClient()
    const change = (status: string) => setOn(status === 'Recording' || status === 'Paused')
    const check = () => setAvailable(teacher && client.isHost() && recording.canStartRecording())
    change(recording.getCloudRecordingStatus())
    check()
    client.on('recording-change', change)
    // Host rights can arrive a moment after joining.
    client.on('user-updated', check)
    return () => {
      client.off('recording-change', change)
      client.off('user-updated', check)
      setOn(false)
      setAvailable(false)
    }
  }, [client, teacher])
  const toggle = async () => {
    if (!client || busy) return
    setBusy(true)
    setError('')
    try {
      const recording = client.getRecordingClient()
      const result = on ? await recording.stopCloudRecording() : await recording.startCloudRecording()
      if (result instanceof Error) throw result
    } catch (reason) {
      setError(videoSdkFailure(reason, on ? 'Không dừng được ghi hình' : 'Không bắt đầu ghi hình được'))
    } finally {
      setBusy(false)
    }
  }
  return { on, available, busy, error, toggle }
}
