import { useRef, useState, type ReactNode } from 'react'
import { useAiAssistant } from '../../../hooks/useAiAssistant'
import { getErrorMessage } from '../../../lib/errors'
import { isDefiniteTeacherQuestionWriteRejection } from '../../../services/teacherQuizService'
import Button from '../../console/button'
import Notice from '../../console/notice'
import EmbeddedAssistantDock from '../ai-assistant/EmbeddedAssistantDock'
import type { ExamPaper } from '../ai-assistant/exam-format'
import { appendQuizDraft, pendingQuizDraftItemIds, quizAssistantSheet } from './quiz-assistant-draft'

interface Props {
  quizId: string
  open: boolean
  docked: boolean
  busy: boolean
  blockedReason: string
  appendFeedback?: ReactNode
  readPaper: () => ExamPaper
  onClose: () => void
  onBusyChange: (busy: boolean) => void
  onAppendResult: (message: string) => void
}

/** The AI assistant beside a quiz being edited: the questions it writes are added to the quiz from here. */
export default function QuizAssistantDock({
  quizId, open, docked, busy, blockedReason, appendFeedback, readPaper, onClose, onBusyChange, onAppendResult,
}: Props) {
  const chat = useAiAssistant(undefined, undefined, { quizId, readSheet: () => quizAssistantSheet(readPaper()) })
  const appending = useRef(false)
  const [draftRefreshFailed, setDraftRefreshFailed] = useState<string | null>(null)
  const loading = chat.conversationsLoading || chat.draftLoading
  const draftStale = chat.activeId !== null && draftRefreshFailed === chat.activeId
  const ids = draftStale ? [] : pendingQuizDraftItemIds(chat.draftItems, quizId)
  const showAppend = ids.length > 0 && !chat.running && !loading

  async function retryDraftRefresh() {
    const id = chat.activeId
    if (!id || busy || chat.running) return
    onBusyChange(true)
    try {
      if (await chat.refreshDraft(id)) setDraftRefreshFailed((failedId) => failedId === id ? null : failedId)
    } finally {
      onBusyChange(false)
    }
  }

  async function append() {
    const id = chat.activeId
    if (!id || !showAppend || blockedReason || busy || appending.current) return
    appending.current = true
    onBusyChange(true)
    chat.setNotice(null)
    try {
      const { result, draftRefreshed } = await appendQuizDraft(id, { quizId, itemIds: ids }, chat.refreshDraft)
      if (!draftRefreshed) setDraftRefreshFailed(id)
      onAppendResult(`Đã thêm ${result.questionCount} câu vào bài. Bỏ qua ${result.skipped.length} câu.`)
    } catch (error) {
      if (isDefiniteTeacherQuestionWriteRejection(error)) chat.setNotice(getErrorMessage(error))
      else {
        if (!(await chat.refreshDraft(id))) setDraftRefreshFailed(id)
        onAppendResult(`Chưa xác nhận được kết quả thêm câu hỏi. ${getErrorMessage(error)} Kiểm tra bài sau khi tải lại.`)
      }
    } finally {
      appending.current = false
      onBusyChange(false)
    }
  }

  return (
    <EmbeddedAssistantDock chat={chat} open={open} docked={docked} busy={busy}
      greeting="Bạn muốn thêm câu hỏi nào?"
      confirmDescription="Bạn có thể thêm câu hỏi đã soạn vào bài sau khi hoàn tất."
      dockedClassName="flex w-[var(--console-docked-sheet-width,min(460px,36vw))] shrink-0 border-l border-card-border"
      onClose={onClose}
      onSelectConversation={(id) => {
        if (id !== chat.activeId && id === draftRefreshFailed) setDraftRefreshFailed(null)
      }}
      footer={(appendFeedback || showAppend || draftStale) && (
        <div className="flex shrink-0 flex-col gap-1 border-t border-card-border px-3 py-2">
          {appendFeedback}
          {showAppend && (
            <>
              <Button disabled={busy || Boolean(blockedReason)} onClick={() => void append()}>
                Thêm {ids.length} câu vào bài
              </Button>
              {blockedReason && <p className="m-0 text-xs text-text-tertiary">{blockedReason}</p>}
            </>
          )}
          {draftStale && (
            <Notice tone="danger" role="alert">
              Chưa tải lại được bản nháp cuộc trò chuyện.
              <Button size="sm" appearance="outline" disabled={busy || chat.running} onClick={() => void retryDraftRefresh()}>
                Tải lại bản nháp
              </Button>
            </Notice>
          )}
        </div>
      )}
    />
  )
}
