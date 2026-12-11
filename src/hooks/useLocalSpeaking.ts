import { useEffect, useState } from 'react'
import type { VideoSdkClient } from '../lib/video-sdk'

// Zoom reports levels from 0 to 9. A short hold keeps the light steady between syllables.
const SPEAKING_LEVEL = 2
const QUIET_HOLD_MS = 500

export function useLocalSpeaking(client: VideoSdkClient | null, microphoneOn: boolean, microphoneId?: string) {
  const [speaking, setSpeaking] = useState(false)
  useEffect(() => {
    if (!client || !microphoneOn) return
    let quietTimer: number | undefined
    const onLevel = ({ level }: { level: number }) => {
      if (level < SPEAKING_LEVEL) return
      setSpeaking(true)
      window.clearTimeout(quietTimer)
      quietTimer = window.setTimeout(() => setSpeaking(false), QUIET_HOLD_MS)
    }
    client.on('current-audio-level-change', onLevel)
    return () => {
      client.off('current-audio-level-change', onLevel)
      window.clearTimeout(quietTimer)
      setSpeaking(false)
    }
  }, [client, microphoneOn, microphoneId])
  return microphoneOn && speaking
}
