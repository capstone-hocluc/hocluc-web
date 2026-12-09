import { useEffect, useState } from 'react'

// Zoom reports talkers while they speak; a talker who has not been reported for this long has stopped.
const QUIET_AFTER_MS = 1200

type SpeakerListener = (speakers: { userId: number }[]) => void

/** A Zoom client of either kind of room: both report talkers through 'active-speaker'. */
interface SpeakerClient {
  on(event: 'active-speaker', listener: SpeakerListener): void
  off(event: 'active-speaker', listener: SpeakerListener): void
}

/** The user ids that are talking right now, from Zoom's active-speaker events. */
export function useActiveSpeakers(client: SpeakerClient | null) {
  const [speaking, setSpeaking] = useState<ReadonlySet<number>>(new Set())
  useEffect(() => {
    if (!client) return
    const lastHeard = new Map<number, number>()
    const prune = () => {
      const now = Date.now()
      for (const [userId, time] of lastHeard) if (now - time > QUIET_AFTER_MS) lastHeard.delete(userId)
      setSpeaking((previous) => {
        const next = new Set(lastHeard.keys())
        return next.size === previous.size && [...next].every((userId) => previous.has(userId)) ? previous : next
      })
    }
    const heard: SpeakerListener = (speakers) => {
      const now = Date.now()
      for (const { userId } of speakers) lastHeard.set(userId, now)
      prune()
    }
    const timer = window.setInterval(prune, 400)
    client.on('active-speaker', heard)
    return () => { window.clearInterval(timer); client.off('active-speaker', heard); setSpeaking(new Set()) }
  }, [client])
  return speaking
}
