import { useEffect, useRef, useState } from 'react'
import { useUnsavedActionGuard } from '../../hooks/useUnsavedActionGuard'
import { chatError, chatIdentity } from '../../hooks/useChatWorkspace'
import { chatService } from '../../services/chatService'
import { ApiError } from '../../lib/api'
import { refreshCredits } from '../../lib/credits'
import type { ChatSubjectOption, CreateChatConversation } from '../../types/chat'
import Button from '../ui/Button'
import Modal from '../ui/Modal'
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
  onCancel,
  onCreated,
}: {
  /** Credits the question costs and the student's balance, from the chat capabilities. */
  price?: number
  balance?: number | null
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
      const result = await chatService.createConversation(payload)
      if (alive.current && scope.current === chatIdentity()) {
        if (!result.data) throw new Error('Yêu cầu chưa được xác nhận.')
        completed = true
        void refreshCredits()
        onCreated(result.data.id)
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
        setError(chatError(cause))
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
    <Modal
      open
      title="Tạo yêu cầu hỗ trợ"
      maxWidth={560}
      onClose={() => {
        if (!busy) onCancel()
      }}
    >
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
          <Button appearance="outline" disabled={busy} onClick={onCancel}>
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
    </Modal>
  )
}
