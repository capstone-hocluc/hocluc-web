import { useCallback, useEffect, useRef, useState } from 'react'
import { videoSdkFailure, type VideoSdkClient } from '../lib/video-sdk'

type Message = { id: string; text: string; sender: string; senderId: number; time: number }
type ZoomChatMessage = { id?: string; message?: string; sender: { name: string; userId: number }; timestamp: number }

function toMessage(payload: ZoomChatMessage): Message | null {
  if (!payload.message) return null
  return { id: payload.id || `${payload.sender.userId}-${payload.timestamp}`, text: payload.message, sender: payload.sender.name, senderId: payload.sender.userId, time: payload.timestamp }
}

/** The class chat of a room inside HocLuc, in the shape the room's chat panel takes. */
export function useVideoChat(client: VideoSdkClient | null, open: boolean) {
  const [messages, setMessages] = useState<Message[]>([])
  const [unread, setUnread] = useState(0)
  const [error, setError] = useState('')
  const openRef = useRef(open)
  useEffect(() => { openRef.current = open }, [open])
  const add = useCallback((message: Message | null) => {
    if (message) setMessages((previous) => previous.some((item) => item.id === message.id) ? previous : [...previous, message])
  }, [])
  useEffect(() => {
    if (!client) return
    const chat = client.getChatClient()
    chat.getHistory().forEach((payload) => add(toMessage(payload)))
    const receive = (payload: ZoomChatMessage) => {
      add(toMessage(payload))
      if (payload.message && !openRef.current && payload.sender.userId !== client.getCurrentUserInfo()?.userId) setUnread((count) => count + 1)
    }
    client.on('chat-on-message', receive)
    return () => client.off('chat-on-message', receive)
  }, [add, client])
  const send = useCallback(async (text: string) => {
    if (!client || !text.trim()) return false
    try {
      const sent = await client.getChatClient().sendToAll(text)
      if (sent instanceof Error) throw sent
      add(toMessage(sent))
      setError('')
      return true
    } catch (reason) {
      setError(videoSdkFailure(reason, 'Không gửi được tin nhắn'))
      return false
    }
  }, [add, client])
  return { messages, unread, error, send, clearUnread: () => setUnread(0) }
}
