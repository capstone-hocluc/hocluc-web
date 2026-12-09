import { useCallback, useEffect, useRef, useState } from 'react'
import { chatService } from '../services/chatService'
import type { ChatAttachment, SendChatMessage } from '../types/chat'
import { chatError, chatIdentity, mergeMessages, useChatWorkspace } from './useChatWorkspace'

export type ChatThreadController = ReturnType<typeof useChatThreadController>['controller']

/**
 * The open conversation's own behaviour: what is being written, what is being sent, how far the reader has
 * scrolled, and which messages they have seen. It belongs to the thread pane, so both sides of a conversation
 * keep exactly the same guarantees about retries, revocation and the read cursor.
 *
 * The transcript's scroll element comes back beside the controller rather than inside it: a ref is not render
 * data, and only the pane that mounts the transcript may hold it.
 */
export function useChatThreadController(
  conversationId: string | undefined,
  chat: ReturnType<typeof useChatWorkspace>,
  canSend: boolean
) {
  const [draft, setDraft] = useState('')
  const [attachments, setAttachments] = useState<ChatAttachment[]>([])
  const [pendingSend, setPendingSend] = useState<SendChatMessage | null>(null)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [composerError, setComposerError] = useState('')
  const [newMessages, setNewMessages] = useState(false)
  const scroll = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const previousMessageCount = useRef(0)
  const nearBottom = useRef(true)
  const scrollToEnd = useRef(false)
  const prepending = useRef(false)
  const pendingPrepend = useRef<{ top: number; height: number } | null>(null)
  const readSequence = useRef(0)
  const activeSelection = useRef(conversationId)
  useEffect(() => {
    activeSelection.current = conversationId
  }, [conversationId])

  const discardDraft = useCallback(() => {
    setDraft('')
    setAttachments([])
    setPendingSend(null)
    setComposerError('')
  }, [])

  useEffect(() => {
    // Account and route changes must purge editor data before new conversation use.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    discardDraft()
    setBusy(false)
    setUploading(false)
    nearBottom.current = true
    previousMessageCount.current = 0
    setNewMessages(false)
    readSequence.current = 0
  }, [conversationId, chat.identity, discardDraft])
  useEffect(() => {
    // A missing detail means access was revoked or the request is gone: drop the
    // composer so a purged transcript can never be replayed into a new send.
    if (chat.detail || chat.detailLoading) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    discardDraft()
  }, [chat.detail, chat.detailLoading, discardDraft])

  const { messages: visibleMessages, readableSequence, refreshInbox } = chat
  const markVisibleRead = useCallback(() => {
    // A confirmed POST can render above unseen messages. Never acknowledge
    // past the contiguous REST batch that has actually committed to the UI.
    const latest = Math.min(visibleMessages.at(-1)?.sequence ?? 0, readableSequence)
    if (
      !conversationId ||
      !nearBottom.current ||
      document.visibilityState !== 'visible' ||
      !document.hasFocus() ||
      latest <= readSequence.current
    )
      return
    const id = conversationId,
      scope = chatIdentity()
    readSequence.current = latest
    void chatService
      .markRead(id, latest)
      .then(() => {
        if (scope === chatIdentity() && activeSelection.current === id)
          void refreshInbox(undefined, true)
      })
      .catch(() => {
        if (scope === chatIdentity() && activeSelection.current === id) readSequence.current = 0
      })
  }, [visibleMessages, readableSequence, refreshInbox, conversationId])

  useEffect(() => {
    const count = chat.messages.length
    const container = scroll.current
    const prepend = pendingPrepend.current
    if (container && prepend) {
      // Restore the reading position after older messages were prepended; this
      // runs after React committed the new articles, so scrollHeight is final.
      container.scrollTop = prepend.top + (container.scrollHeight - prepend.height)
      pendingPrepend.current = null
      prepending.current = false
    } else if (container && count > previousMessageCount.current && !prepending.current) {
      if (nearBottom.current || scrollToEnd.current || previousMessageCount.current === 0) {
        container.scrollTop = container.scrollHeight
        setNewMessages(false)
      } else setNewMessages(true)
    }
    scrollToEnd.current = false
    previousMessageCount.current = count
    if (!prepending.current && !pendingPrepend.current) markVisibleRead()
  }, [chat.messages, markVisibleRead])

  useEffect(() => {
    window.addEventListener('focus', markVisibleRead)
    document.addEventListener('visibilitychange', markVisibleRead)
    return () => {
      window.removeEventListener('focus', markVisibleRead)
      document.removeEventListener('visibilitychange', markVisibleRead)
    }
  }, [markVisibleRead])
  useEffect(() => {
    // A rendered formula or an attachment can grow after the transcript was pinned to its bottom
    // (web fonts land late), which would leave the newest message under the fold. While the reader
    // is at the bottom, any growth of the transcript keeps them there.
    const container = scroll.current
    const observed = content.current
    if (!container || !observed || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (nearBottom.current || scrollToEnd.current)
        container.scrollTop = container.scrollHeight
    })
    observer.observe(observed)
    return () => observer.disconnect()
  }, [])

  const send = useCallback(async () => {
    if (!conversationId || !canSend || busy || uploading || (!draft.trim() && !attachments.length))
      return
    const id = conversationId,
      scope = chatIdentity()
    const payload = pendingSend ?? {
      body: draft.trim(),
      clientMessageId: crypto.randomUUID(),
      attachmentIds: attachments.map((file) => file.id),
    }
    // Freeze the payload on failure so retry always reuses the same key and content.
    setPendingSend(payload)
    setBusy(true)
    setComposerError('')
    try {
      const response = await chatService.sendMessage(id, payload)
      // A response that lands after access was revoked must not repaint the purge.
      if (scope !== chatIdentity() || activeSelection.current !== id || chat.isAccessRevoked())
        return
      if (!response.data) throw new Error('Máy chủ chưa xác nhận tin nhắn.')
      scrollToEnd.current = true
      chat.setMessages((previous) => mergeMessages(previous, [response.data!]))
      setDraft('')
      setAttachments([])
      setPendingSend(null)
      void chat.refreshDetail()
      void chat.refreshInbox()
    } catch (cause) {
      if (scope === chatIdentity() && activeSelection.current === id && !chat.isAccessRevoked()) {
        setComposerError(chatError(cause))
        void chat.refreshDetail()
      }
    } finally {
      if (scope === chatIdentity() && activeSelection.current === id) setBusy(false)
    }
  }, [conversationId, canSend, busy, uploading, draft, attachments, pendingSend, chat])

  const attach = useCallback(
    async (files: FileList | null) => {
      if (!files?.length || !conversationId || !canSend || uploading || busy || pendingSend) return
      const id = conversationId,
        scope = chatIdentity()
      const chosen = [...files]
      const max = chat.capabilities?.maxAttachments ?? 3
      if (chosen.length + attachments.length > max) {
        setComposerError(`Mỗi tin nhắn tối đa ${max} tệp.`)
        return
      }
      const maxBytes = chat.capabilities?.maxFileBytes ?? 10 * 1024 * 1024
      if (
        chosen.some(
          (file) =>
            !['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type) ||
            file.size > maxBytes
        )
      ) {
        setComposerError('Chỉ nhận ảnh JPEG, PNG, WebP hoặc PDF trong giới hạn dung lượng.')
        return
      }
      setUploading(true)
      setComposerError('')
      try {
        for (const file of chosen) {
          const reservation = await chatService.reserveAttachment(id, {
            name: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
          })
          if (scope !== chatIdentity() || activeSelection.current !== id) return
          if (!reservation.data) throw new Error('Không nhận được đường dẫn tải tệp.')
          await chatService.uploadAttachment(reservation.data, file)
          if (scope !== chatIdentity() || activeSelection.current !== id) return
          const complete = await chatService.completeAttachment(id, reservation.data.attachmentId)
          if (scope !== chatIdentity() || activeSelection.current !== id) return
          if (!complete.data) throw new Error('Tệp chưa được xác minh.')
          setAttachments((previous) => [...previous, complete.data!])
        }
      } catch (cause) {
        if (scope === chatIdentity() && activeSelection.current === id)
          setComposerError(chatError(cause))
      } finally {
        if (scope === chatIdentity() && activeSelection.current === id) setUploading(false)
      }
    },
    [conversationId, canSend, uploading, busy, pendingSend, attachments, chat.capabilities]
  )

  const download = useCallback(
    async (attachmentId: string, fileName: string) => {
      if (!conversationId) return
      const scope = chatIdentity(),
        id = conversationId
      const preview = window.open('about:blank', '_blank')
      if (preview) preview.opener = null
      try {
        const content = await chatService.downloadAttachmentContent(id, attachmentId)
        if (scope !== chatIdentity() || activeSelection.current !== id) {
          preview?.close()
          return
        }
        const objectUrl = URL.createObjectURL(content)
        if (preview && !preview.closed) preview.location.replace(objectUrl)
        else {
          const link = document.createElement('a')
          link.href = objectUrl
          link.download = fileName
          link.click()
        }
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
      } catch (cause) {
        preview?.close()
        if (scope === chatIdentity() && activeSelection.current === id)
          setComposerError(chatError(cause))
      }
    },
    [conversationId]
  )

  const resolve = useCallback(async () => {
    if (!conversationId || busy || !canSend) return
    const scope = chatIdentity(),
      id = conversationId
    setBusy(true)
    try {
      await chatService.resolve(id)
      if (scope === chatIdentity() && activeSelection.current === id) {
        await chat.refreshDetail()
        void chat.refreshInbox()
      }
    } catch (cause) {
      if (scope === chatIdentity() && activeSelection.current === id)
        setComposerError(chatError(cause))
    } finally {
      if (scope === chatIdentity() && activeSelection.current === id) setBusy(false)
    }
  }, [conversationId, busy, canSend, chat])

  const loadOlderAtTop = useCallback(async () => {
    const container = scroll.current
    if (!container || pendingPrepend.current) return
    pendingPrepend.current = { top: container.scrollTop, height: container.scrollHeight }
    prepending.current = true
    const loaded = await chat.loadOlder()
    if (!loaded) {
      pendingPrepend.current = null
      prepending.current = false
    }
  }, [chat])

  const onScroll = useCallback(() => {
    const container = scroll.current
    if (!container) return
    nearBottom.current = container.scrollHeight - container.scrollTop - container.clientHeight < 90
    if (nearBottom.current) {
      setNewMessages(false)
      markVisibleRead()
    }
  }, [markVisibleRead])

  const jumpToLatest = useCallback(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight
    nearBottom.current = true
    setNewMessages(false)
    markVisibleRead()
  }, [markVisibleRead])

  return {
    scroll,
    content,
    controller: {
      draft,
      setDraft,
      attachments,
      setAttachments,
      pendingSend,
      setPendingSend,
      busy,
      uploading,
      composerError,
      setComposerError,
      newMessages,
      hasOlder: chat.hasOlder,
      discardDraft,
      send,
      attach,
      download,
      resolve,
      loadOlderAtTop,
      onScroll,
      jumpToLatest,
      // A send is locked while the reader cannot send at all, or while one is in flight or awaiting a retry.
      sendLocked: !canSend || busy || Boolean(pendingSend),
    },
  }
}
