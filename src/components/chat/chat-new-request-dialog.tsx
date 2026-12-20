import { useEffect, useRef, useState } from 'react'
import { useUnsavedActionGuard } from '../../hooks/useUnsavedActionGuard'
import { chatError, chatIdentity } from '../../hooks/useChatWorkspace'
import { chatService } from '../../services/chatService'
import { ApiError } from '../../lib/api'
import { refreshCredits } from '../../lib/credits'
import type { ChatSubjectOption, CreateChatConversation } from '../../types/chat'
import * as Dialog from '@radix-ui/react-dialog'
import { ImagePlus } from 'lucide-react'
import { X } from '../console/icons'
import Button from '../ui/Button'
import Notice from '../ui/Notice'
import FormulaTextarea from '../ui/math/FormulaTextarea'
import FormulaPreview from './FormulaPreview'
import SubjectChipGroup from './SubjectChipGroup'
import ChatStarNotice from './chat-star-notices'

const MAX_BODY_LENGTH = 4000
const field =
  'w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[15px] font-semibold text-text-heading outline-none placeholder:text-text-faint focus:border-primary focus:ring-primary/20 focus:ring-4 disabled:opacity-50'

function isSubjectOption(item: unknown): item is ChatSubjectOption {
  return (
    Boolean(item) &&
    typeof item === 'object' &&
    typeof (item as ChatSubjectOption).id === 'string' &&
    (item as ChatSubjectOption).id.length > 0 &&
    typeof (item as ChatSubjectOption).name === 'string' &&
    (item as ChatSubjectOption).name.length > 0
  )
}

function extractSubjects(data: unknown): ChatSubjectOption[] {
  if (!data || typeof data !== 'object') return []
  const raw = (data as { subjects?: unknown }).subjects
  if (!Array.isArray(raw)) return []
  return raw.filter(isSubjectOption)
}

/**
 * The student's way into a new conversation: what the question is about, what it will cost in Star, and the
 * subject the server asks for when it cannot pick a mentor without one.
 */
export default function ChatNewRequestDialog({
  price,
  balance,
  attachmentsEnabled = false,
  maxFileBytes = 10 * 1024 * 1024,
  maxAttachments = 3,
  onCancel,
  onCreated,
}: {
  /** Credits the question costs and the student's balance, from the chat capabilities. */
  price?: number
  balance?: number | null
  attachmentsEnabled?: boolean
  maxFileBytes?: number
  maxAttachments?: number
  onCancel: () => void
  onCreated: (id: string) => void
}) {
  const [subjects, setSubjects] = useState<ChatSubjectOption[]>([])
  const [subject, setSubject] = useState('')
  const [needsSubject, setNeedsSubject] = useState(false)
  const [loadingSubjects, setLoadingSubjects] = useState(false)
  const [blockedNoMentor, setBlockedNoMentor] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const createdConversation = useRef<string | null>(null)
  const uploadedIds = useRef<string[]>([])
  const attachmentMessageId = useRef(crypto.randomUUID())
  const [error, setError] = useState('')
  const [errorTone, setErrorTone] = useState<'danger' | 'warning'>('danger')
  const [busy, setBusy] = useState(false)
  useUnsavedActionGuard(false, busy)
  const [locked, setLocked] = useState(false)
  const requestId = useRef(crypto.randomUUID())
  const submitting = useRef(false)
  const lockedPayload = useRef<{
    title: string
    initialMessage: string
    clientRequestId: string
  } | null>(null)
  function chooseFiles(selection: FileList | null) {
    if (!selection?.length) return
    const chosen = Array.from(selection)
    if (files.length + chosen.length > maxAttachments) {
      setError(`Chỉ được đính kèm tối đa ${maxAttachments} ảnh.`)
      setErrorTone('danger')
      return
    }
    if (chosen.some(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size <= 0 || file.size > maxFileBytes)) {
      setError('Chỉ nhận ảnh JPG, PNG hoặc WebP trong giới hạn dung lượng.')
      setErrorTone('danger')
      return
    }
    setError('')
    setFiles(previous => [...previous, ...chosen])
  }
  const alive = useRef(true)
  const scope = useRef(chatIdentity())
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  async function loadFallbackSubjects(fallback: ChatSubjectOption[]) {
    setLoadingSubjects(true)
    try {
      const result = await chatService.listSubjects()
      if (!alive.current || scope.current !== chatIdentity()) return
      const fetched = (result.data ?? []).filter(isSubjectOption)
      setSubjects(fetched.length > 0 ? fetched : fallback)
    } catch (cause) {
      if (!alive.current || scope.current !== chatIdentity()) return
      if (fallback.length > 0) {
        setSubjects(fallback)
      } else {
        setError(chatError(cause))
        setErrorTone('danger')
      }
    } finally {
      if (alive.current && scope.current === chatIdentity()) setLoadingSubjects(false)
    }
  }
  async function create() {
    if (submitting.current || busy || blockedNoMentor || loadingSubjects) return
    const base = lockedPayload.current ?? {
      title: title.trim(),
      initialMessage: body.trim(),
      clientRequestId: requestId.current,
    }
    if (!base.title || !base.initialMessage) return
    if (needsSubject && !subject) return
    const payload: CreateChatConversation = subject
      ? { ...base, subjectCategoryId: subject }
      : { ...base }
    lockedPayload.current = base
    submitting.current = true
    setLocked(true)
    setBusy(true)
    setError('')
    let completed = false
    try {
      if (!createdConversation.current) {
        const result = await chatService.createConversation(payload)
        if (!alive.current || scope.current !== chatIdentity()) return
        if (!result.data) throw new Error('Yêu cầu chưa được xác nhận.')
        createdConversation.current = result.data.id
        void refreshCredits()
      }
      const conversationId = createdConversation.current
      for (const file of files.slice(uploadedIds.current.length)) {
        const reservation = await chatService.reserveAttachment(conversationId, {
          name: file.name, mimeType: file.type, sizeBytes: file.size,
        })
        if (!alive.current || scope.current !== chatIdentity()) return
        if (!reservation.data) throw new Error('Không nhận được đường dẫn tải ảnh.')
        await chatService.uploadAttachment(reservation.data, file)
        if (!alive.current || scope.current !== chatIdentity()) return
        const attachment = await chatService.completeAttachment(conversationId, reservation.data.attachmentId)
        if (!alive.current || scope.current !== chatIdentity()) return
        if (!attachment.data) throw new Error('Ảnh chưa được xác nhận.')
        uploadedIds.current.push(attachment.data.id)
      }
      if (uploadedIds.current.length) {
        await chatService.sendMessage(conversationId, {
          body: 'Ảnh đính kèm', clientMessageId: attachmentMessageId.current, attachmentIds: uploadedIds.current,
        })
      }
      if (alive.current && scope.current === chatIdentity()) {
        completed = true
        onCreated(conversationId)
      }
    } catch (cause) {
      if (!alive.current || scope.current !== chatIdentity()) return
      if (cause instanceof ApiError && cause.code === 'CHAT_SUBJECT_REQUIRED') {
        const wasAlreadyNeeded = needsSubject
        const incoming = extractSubjects(cause.data)
        setNeedsSubject(true)
        setError(chatError(cause))
        setErrorTone('warning')
        if (wasAlreadyNeeded) {
          setSubject('')
          void loadFallbackSubjects(incoming.length > 0 ? incoming : subjects)
        } else if (incoming.length > 0) {
          setSubjects(incoming)
        } else {
          void loadFallbackSubjects([])
        }
      } else if (cause instanceof ApiError && cause.code === 'CHAT_NO_MENTOR') {
        setBlockedNoMentor(true)
        setError(chatError(cause))
        setErrorTone('danger')
      } else {
        setError(createdConversation.current ? `Yêu cầu đã được tạo nhưng ảnh chưa gửi xong. ${chatError(cause)} Bạn có thể thử lại.` : chatError(cause))
        setErrorTone('danger')
      }
    } finally {
      if (!completed) {
        submitting.current = false
        if (alive.current && scope.current === chatIdentity()) setBusy(false)
      }
    }
  }
  return (
    <Dialog.Root open onOpenChange={(open) => {
      if (!open) {
        if (!busy) {
          if (createdConversation.current) onCreated(createdConversation.current)
          else onCancel()
        }
      }
    }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-80 bg-surface-overlay backdrop-blur-[5px]" />
        <Dialog.Content aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-80 grid max-h-[90dvh] w-[min(560px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-2xl border border-border-primary bg-surface-elevated p-6 text-text-heading shadow-[0_28px_70px_rgba(10,16,35,0.25)] outline-none">
        <Dialog.Title className="m-0 pr-8 text-xl font-semibold">Tạo yêu cầu hỗ trợ</Dialog.Title>
        <Dialog.Close aria-label="Đóng" disabled={busy} className="absolute right-4 top-4 text-text-subtle"><X size={19} /></Dialog.Close>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void create()
        }}
        className="space-y-4"
      >
        {error && (
          <Notice tone={errorTone} role="alert">
            {error}
          </Notice>
        )}
        <label className="block text-sm font-semibold text-text-heading">
          Tiêu đề
          <input
            required
            aria-label="Tiêu đề yêu cầu"
            maxLength={200}
            className={`mt-1 ${field}`}
            value={title}
            disabled={busy || locked}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Nhập tiêu đề"
          />
        </label>
        <label className="block text-sm font-semibold text-text-heading">
          Bài toán hoặc câu hỏi
          <div className="mt-1">
            <FormulaTextarea
              required
              ariaLabel="Nội dung yêu cầu"
              rows={5}
              maxLength={MAX_BODY_LENGTH}
              unstyled
              className={field}
              value={body}
              disabled={busy || locked}
              onValueChange={setBody}
              placeholder="Nhập bài toán hoặc câu hỏi"
            />
          </div>
        </label>
        <FormulaPreview text={body} className="border-line font-normal text-text-heading" />
          <div className="space-y-2">
            <label className={`inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-text-heading focus-within:ring-2 focus-within:ring-primary/30 ${attachmentsEnabled ? 'cursor-pointer hover:bg-primary-soft' : 'opacity-60'}`}>
              <ImagePlus size={16} aria-hidden="true" /> Đính kèm ảnh
              <input type="file" className="sr-only" aria-label="Đính kèm ảnh" accept="image/jpeg,image/png,image/webp" multiple
                disabled={!attachmentsEnabled || busy || locked || files.length >= maxAttachments}
                onChange={event => { chooseFiles(event.target.files); event.target.value = '' }} />
            </label>
            {!attachmentsEnabled && <p className="text-sm text-text-secondary">Máy chủ hiện chưa bật tính năng đính kèm ảnh.</p>}
            {files.length > 0 && <ul className="space-y-1 text-sm text-text-secondary">
              {files.map((file, index) => <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-2">
                <span className="truncate">{file.name}</span>
                <button type="button" className="text-primary" disabled={busy || locked} onClick={() => setFiles(previous => previous.filter((_, i) => i !== index))}>Bỏ ảnh</button>
              </li>)}
            </ul>}
          </div>
        {needsSubject && (
          <SubjectChipGroup
            subjects={subjects}
            value={subject}
            onChange={setSubject}
            disabled={busy || blockedNoMentor || loadingSubjects}
            loading={loadingSubjects}
          />
        )}
        <ChatStarNotice variant="price" price={price} balance={balance} />
        <div className="flex justify-end gap-3">
          <Button appearance="outline" disabled={busy} onClick={() => createdConversation.current ? onCreated(createdConversation.current) : onCancel()}>
            Hủy
          </Button>
          <Button
            type="submit"
            disabled={
              busy ||
              blockedNoMentor ||
              loadingSubjects ||
              !title.trim() ||
              !body.trim() ||
              (needsSubject && !subject)
            }
          >
            {busy
              ? 'Đang tạo…'
              : locked &&
                  !blockedNoMentor &&
                  errorTone === 'danger' &&
                  (!needsSubject || Boolean(subject))
                ? 'Thử tạo lại'
                : 'Tạo yêu cầu'}
          </Button>
        </div>
      </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
