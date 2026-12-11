import { useCallback, useEffect, useState } from 'react'
import { videoSdkFailure, type VideoSdkClient, type VideoSdkParticipant } from '../lib/video-sdk'

/** Everyone in the class room, kept current from Zoom's user events. */
export function useVideoParticipants(client: VideoSdkClient | null) {
  const [people, setPeople] = useState<VideoSdkParticipant[]>([])
  const [currentUserId, setCurrentUserId] = useState<number | undefined>()
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (!client) return
    const refresh = () => {
      setPeople(client.getAllUser().map((person) => ({ ...person })))
      setCurrentUserId(client.getCurrentUserInfo()?.userId)
    }
    client.on('user-added', refresh)
    client.on('user-updated', refresh)
    client.on('user-removed', refresh)
    client.on('current-audio-change', refresh)
    refresh()
    return () => {
      client.off('user-added', refresh)
      client.off('user-updated', refresh)
      client.off('user-removed', refresh)
      client.off('current-audio-change', refresh)
      setPeople([])
    }
  }, [client])
  /** Runs a host action; a refusal from Zoom shows above the class list. */
  const action = useCallback(async (operation: () => Promise<unknown>) => {
    try {
      setNotice('')
      await operation()
      return true
    } catch (error) {
      setNotice(videoSdkFailure(error, 'Thao tác không thành công.'))
      return false
    }
  }, [])
  const self = people.find((person) => person.userId === currentUserId) ?? null
  return { people, self, currentUserId, notice, action }
}
