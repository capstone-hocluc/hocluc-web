import { useCallback, useEffect, useRef, useState } from 'react'
import type { LiveRoom } from '../services/liveClassService'
import type { VideoSdkClient, VideoSdkStream } from '../lib/video-sdk'

export type VideoRoomStatus = 'connecting' | 'ready' | 'failed' | 'closed'

// A remount (React Strict Mode, a quick reload of the page) waits for the previous room to be left first:
// Zoom keeps one client per page.
let previousLeave: Promise<unknown> = Promise.resolve()

/** Joins the class room inside HocLuc and leaves it when the page goes away. */
export function useVideoSdkRoom(room: LiveRoom | null) {
  const [client, setClient] = useState<VideoSdkClient | null>(null)
  const [stream, setStream] = useState<VideoSdkStream | null>(null)
  const [status, setStatus] = useState<VideoRoomStatus>('connecting')
  /** Why Zoom closed the room for this person: the teacher ended it or removed them. */
  const [closedBy, setClosedBy] = useState<'ended' | 'removed' | null>(null)
  const leftRef = useRef(false)

  useEffect(() => {
    if (!room?.signature || !room.sessionName || !room.userName) return
    const { signature, sessionName, userName } = room
    let disposed = false
    let created: VideoSdkClient | null = null
    let joined = false
    const onConnection = (payload: { state: string; reason?: string }) => {
      if (payload.state === 'Closed') {
        setStatus('closed')
        setClosedBy(payload.reason === 'ended by host' ? 'ended' : payload.reason ? 'removed' : null)
      } else if (payload.state === 'Fail') setStatus('failed')
      else if (payload.state === 'Connected') setStatus('ready')
    }
    const connect = async () => {
      await previousLeave
      if (disposed) return
      const { default: ZoomVideo } = await import('@zoom/videosdk')
      if (disposed) return
      const zoom = ZoomVideo.createClient()
      created = zoom
      // Without cross-origin isolation the browser still shows several videos, as the SDK's own sample does.
      await zoom.init('en-US', 'Global', {
        patchJsMedia: true,
        leaveOnPageUnload: true,
        stayAwake: true,
        enforceMultipleVideos: !window.crossOriginIsolated,
      })
      if (disposed) return
      zoom.on('connection-change', onConnection)
      await zoom.join(sessionName, signature, userName)
      joined = true
      if (disposed) return
      leftRef.current = false
      setClient(zoom)
      setStream(zoom.getMediaStream())
      setStatus('ready')
    }
    const connecting = connect().catch((error: unknown) => {
      if (disposed) return
      console.warn('Could not join the class room', error)
      setStatus('failed')
    })
    return () => {
      disposed = true
      setClient(null)
      setStream(null)
      // A join still under way finishes first, so the room it opens is left too.
      previousLeave = connecting.then(async () => {
        if (!created) return
        created.off('connection-change', onConnection)
        if (joined && !leftRef.current) await created.leave().catch(() => undefined)
        const { default: ZoomVideo } = await import('@zoom/videosdk')
        await ZoomVideo.destroyClient()
      }).catch(() => undefined)
    }
  }, [room])

  /** Leaves the room; with `end` the teacher closes it for everyone. */
  const leave = useCallback(async (end = false) => {
    if (!client || leftRef.current) return
    await client.leave(end)
    leftRef.current = true
  }, [client])

  return { client, stream, status, closedBy, leave }
}
