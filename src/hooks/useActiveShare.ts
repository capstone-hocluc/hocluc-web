import { useEffect, useState } from 'react'
import type { VideoSdkClient } from '../lib/video-sdk'

/** Whose screen the room shows right now, 0 for no one. */
export function useActiveShare(client: VideoSdkClient | null) {
  const [userId, setUserId] = useState(0)
  useEffect(() => {
    if (!client) return
    const stream = client.getMediaStream()
    const change = (payload: { state: 'Active' | 'Inactive'; userId: number }) => {
      if (payload.state === 'Active') setUserId(payload.userId)
      else setUserId((current) => current === payload.userId ? 0 : current)
    }
    // Someone may already be sharing when this person joins.
    const refresh = () => setUserId(stream.getActiveShareUserId())
    client.on('active-share-change', change)
    refresh()
    return () => {
      client.off('active-share-change', change)
      setUserId(0)
    }
  }, [client])
  return userId
}
