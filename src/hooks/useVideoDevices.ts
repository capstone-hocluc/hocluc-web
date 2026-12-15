import { useCallback, useEffect, useRef, useState } from 'react'
import { videoSdkErrorCode, type VideoSdkClient, type VideoSdkStream } from '../lib/video-sdk'

type DeviceKind = 'microphone' | 'speaker' | 'camera'
type Preferences = Partial<Record<DeviceKind, string>>
interface DeviceOption {
  deviceId: string
  label: string
}

const STORAGE_KEY = 'hocluc.live-room.devices'
const DEVICE_NAMES: Record<DeviceKind, string> = { microphone: 'micrô', speaker: 'loa', camera: 'camera' }

function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    return Object.fromEntries(
      Object.keys(DEVICE_NAMES).flatMap((kind) => typeof saved?.[kind] === 'string' ? [[kind, saved[kind]]] : []),
    )
  } catch {
    return {}
  }
}

function availablePreference(deviceId: string | undefined, options: DeviceOption[]) {
  // Before permission is granted the browser can return a list with hidden IDs.
  return options.some((device) => device.deviceId && device.deviceId !== 'default') &&
    !options.some((device) => device.deviceId === deviceId) ? undefined : deviceId
}

function assertSuccess(result: unknown) {
  if (result instanceof Error || videoSdkErrorCode(result) !== undefined) throw result
}

function getDevices(stream: VideoSdkStream, client: VideoSdkClient, saved: Preferences) {
  const self = client.getCurrentUserInfo()
  const microphone = stream.getMicList()
  const speaker = stream.getSpeakerList()
  const camera = stream.getCameraList()
  return {
    microphone: { options: microphone, active: self?.audio ? stream.getActiveMicrophone() : availablePreference(saved.microphone, microphone) },
    speaker: { options: speaker, active: self?.audio ? stream.getActiveSpeaker() : availablePreference(saved.speaker, speaker) },
    camera: { options: camera, active: self?.bVideoOn ? stream.getActiveCamera() : availablePreference(saved.camera, camera) ?? stream.getActiveCamera() },
  }
}

export function useVideoDevices(client: VideoSdkClient | null, stream: VideoSdkStream | null) {
  const [stored] = useState(readPreferences)
  const preferences = useRef(stored)
  const pending = useRef({ audio: false, camera: false })
  const [devices, setDevices] = useState<ReturnType<typeof getDevices> | null>(null)
  const [deviceNotice, setDeviceNotice] = useState('')
  const refresh = useCallback(() => {
    if (client && stream) setDevices(getDevices(stream, client, preferences.current))
  }, [client, stream])

  useEffect(() => {
    if (!client || !stream) return
    client.on('device-change', refresh)
    client.on('device-permission-change', refresh)
    client.on('current-audio-change', refresh)
    return () => {
      client.off('device-change', refresh)
      client.off('device-permission-change', refresh)
      client.off('current-audio-change', refresh)
    }
  }, [client, stream, refresh])

  const startAudio = useCallback(async (mute: boolean) => {
    if (!stream || pending.current.audio) return
    pending.current.audio = true
    try {
      assertSuccess(await stream.startAudio({
        mute,
        microphoneId: availablePreference(preferences.current.microphone, stream.getMicList()),
        speakerId: availablePreference(preferences.current.speaker, stream.getSpeakerList()),
      }))
    } finally {
      pending.current.audio = false
      refresh()
    }
  }, [stream, refresh])

  const toggleCamera = async (videoOn: boolean) => {
    if (!stream || pending.current.camera) return
    pending.current.camera = true
    setDeviceNotice('')
    try {
      const cameraId = availablePreference(preferences.current.camera, stream.getCameraList())
      assertSuccess(await (videoOn ? stream.stopVideo() : stream.startVideo(cameraId ? { cameraId } : undefined)))
    } catch {
      setDeviceNotice('Không đổi được camera')
    } finally {
      pending.current.camera = false
      refresh()
    }
  }

  const selectDevice = async (kind: DeviceKind, deviceId: string) => {
    const group = kind === 'camera' ? 'camera' : 'audio'
    if (!client || !stream || pending.current[group]) return
    pending.current[group] = true
    setDeviceNotice('')
    try {
      const self = client.getCurrentUserInfo()
      if (kind === 'camera' && self?.bVideoOn) assertSuccess(await stream.switchCamera(deviceId))
      if (kind === 'microphone' && self?.audio) assertSuccess(await stream.switchMicrophone(deviceId))
      if (kind === 'speaker' && self?.audio) assertSuccess(await stream.switchSpeaker(deviceId))
      preferences.current = { ...preferences.current, [kind]: deviceId }
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences.current)) } catch { /* Keep the choice for this room. */ }
    } catch {
      setDeviceNotice(`Không chọn được ${DEVICE_NAMES[kind]}`)
    } finally {
      pending.current[group] = false
      refresh()
    }
  }

  return { devices, deviceNotice, refresh, selectDevice, startAudio, toggleCamera }
}

export type VideoDevices = ReturnType<typeof useVideoDevices>
export type VideoDeviceKind = DeviceKind
