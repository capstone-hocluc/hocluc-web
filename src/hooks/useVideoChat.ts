import { useEffect, useRef, useState } from 'react'
import { getLiveRoomChat, sendLiveRoomChat, type LiveRoomChatMessage } from '../services/liveClassService'

function merge(previous: LiveRoomChatMessage[], incoming: LiveRoomChatMessage[]) {
  const messages = new Map(previous.map((message) => [message.id, message]))
  for (const message of incoming) messages.set(message.id, message)
  return [...messages.values()].sort((first, second) => first.id - second.id)
}

export function useVideoChat(liveClassId: string, joined: boolean, open: boolean) {
  const [messages, setMessages] = useState<LiveRoomChatMessage[]>([])
  const [unread, setUnread] = useState(0)
  const [historyError, setHistoryError] = useState('')
  const [sendError, setSendError] = useState('')
  const openRef = useRef(open)
  const pending = useRef<{ text: string; requestId: string } | null>(null)
  const sending = useRef(false)

  useEffect(() => { openRef.current = open }, [open])

  useEffect(() => {
    if (!joined) return
    const abort = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    let after = 0
    let initial = true
    const read = async () => {
      try {
        const page = await getLiveRoomChat(liveClassId, after, abort.signal)
        if (abort.signal.aborted) return
        if (page.length) {
          after = page[page.length - 1].id
          setMessages((previous) => merge(previous, page))
          const arrivals = initial || openRef.current ? 0 : page.filter((message) => !message.mine).length
          if (arrivals) setUnread((count) => count + arrivals)
        }
        setHistoryError('')
        if (page.length === 100) {
          timer = setTimeout(() => void read(), 0)
          return
        }
        initial = false
      } catch {
        if (abort.signal.aborted) return
        setHistoryError('Không tải được tin nhắn')
      }
      timer = setTimeout(() => void read(), 2500)
    }
    void read()
    return () => {
      abort.abort()
      clearTimeout(timer)
    }
  }, [liveClassId, joined])

  const send = async (text: string) => {
    const trimmed = text.trim()
    if (!joined || !trimmed || sending.current) return false
    if (pending.current?.text !== trimmed) pending.current = { text: trimmed, requestId: crypto.randomUUID() }
    sending.current = true
    try {
      const sent = await sendLiveRoomChat(liveClassId, pending.current)
      setMessages((previous) => merge(previous, [sent]))
      pending.current = null
      setSendError('')
      return true
    } catch {
      setSendError('Không gửi được tin nhắn')
      return false
    } finally {
      sending.current = false
    }
  }

  return {
    messages: messages.map((message) => ({
      id: String(message.id), text: message.text, sender: message.sender, time: Date.parse(message.sentAt), outgoing: message.mine,
    })),
    unread, error: sendError || historyError, send, clearUnread: () => setUnread(0),
  }
}
