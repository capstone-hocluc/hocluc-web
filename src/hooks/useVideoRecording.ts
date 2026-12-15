import { useEffect, useRef, useState } from 'react'
import { videoSdkErrorCode, type VideoSdkClient } from '../lib/video-sdk'

export function useVideoRecording(client: VideoSdkClient | null, teacher: boolean) {
  const [status, setStatus] = useState('Stopped')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const on = status === 'Recording' || status === 'Paused'

  useEffect(() => {
    if (!client) return
    const recording = client.getRecordingClient()
    const change = (next: string) => setStatus(next)
    client.on('recording-change', change)
    change(recording.getCloudRecordingStatus())
    return () => client.off('recording-change', change)
  }, [client])

  const toggle = async () => {
    if (!client || !teacher || pending.current) return
    if (!client.isHost()) {
      setError('Bạn chưa có quyền ghi hình')
      return
    }
    const recording = client.getRecordingClient()
    const current = recording.getCloudRecordingStatus()
    const stopping = current === 'Recording' || current === 'Paused'
    if (!stopping && !recording.canStartRecording()) {
      setError('Phòng học chưa được bật ghi hình đám mây')
      return
    }

    pending.current = true
    setBusy(true)
    setError('')
    try {
      const result = stopping ? await recording.stopCloudRecording() : await recording.startCloudRecording()
      if (result !== '') throw result
    } catch (error) {
      const code = videoSdkErrorCode(error)
      if (code === 7200) setError('Tài khoản Zoom chưa được bật ghi hình đám mây')
      else if (code === 7201) setError('Bạn chưa có quyền dừng ghi hình')
      else setError(stopping ? 'Không dừng được ghi hình' : 'Không bắt đầu được ghi hình')
    } finally {
      setStatus(recording.getCloudRecordingStatus())
      pending.current = false
      setBusy(false)
    }
  }

  return { on, paused: status === 'Paused', busy, error, toggle }
}
