import { useEffect, useState } from 'react'
import type { VideoSdkClient } from '../lib/video-sdk'

/** Whose screen the room shows right now, 0 for no one. */
export function useActiveShare(client: VideoSdkClient | null) {
  const [userId, setUserId] = useState(0)
  useEffect(() => {
    if (!client) return
    const stream = client.getMediaStream()
    const change = (payload: { state: 'Active' | 'Inactive'; userId: number }) => {
      setUserId(payload.state === 'Active' ? payload.userId : stream.getActiveShareUserId())
    }
    // Someone may already be sharing when this person joins.
    const refresh = () => setUserId(stream.getActiveShareUserId())
    client.on('active-share-change', change)
    client.on('user-updated', refresh)
    refresh()
    return () => {
      client.off('active-share-change', change)
      client.off('user-updated', refresh)
      setUserId(0)
    }
  }, [client])
  return userId
}
