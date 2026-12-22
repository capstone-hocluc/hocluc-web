import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { useAiAssistant } from '../../../hooks/useAiAssistant'
import { getErrorMessage } from '../../../lib/errors'
import { exportAiDraftToQuiz } from '../../../services/aiAssistantService'
import { getTeacherQuiz } from '../../../services/teacherQuizService'
import type { ExamDownload } from '../ai-assistant/chat/chat-actions'
import { downloadExamOnlyDocx } from '../exam-doc/answer-key'
import { scrollToPos } from '../exam-doc/doc-outline'
import { downloadDocument, downloadPdf } from '../exam-doc/export'
import { applySheetEdit } from '../exam-doc/sheet-edits'
import { pendingQuizDraftItemIds } from './quiz-assistant-draft'
import type { QuizSheetHandle } from './sheet/QuizDocSheet'
import { rewriteOnQuizSheet } from './sheet/quiz-sheet-rewrite'

/** Said of a question the quiz already holds; not news to the teacher. */
const ALREADY_ADDED = 'Đã thêm vào bài này'

interface Options {
  chat: ReturnType<typeof useAiAssistant>
  sheet: QuizSheetHandle | null
  quizId: string
  /** Why questions cannot be added to the quiz now (it is published, say); empty when they can. */
  blockedReason: string
  onNotice: (message: string) => void
}

/**
 * The AI assistant writing on a quiz's own sheet, as it writes on an exam's in the AI workspace: each question it
 * finishes is added to the quiz and written onto the sheet at once (the server keeps its solution, labels and figures),
 * a finished set gets its solutions under the answer key, and what the assistant changes on the exam (questions taken
 * off or moved, lines of words, questions rewritten, the answer key) is changed on the sheet.
 *
 * While questions are being added the sheet holds its saves, which would otherwise delete questions it does not show
 * yet. When the quiz cannot be read back after an addition, the hold stays until `confirm` reads it.
 */
export function useQuizAssistantSheet({ chat, sheet, quizId, blockedReason, onNotice }: Options) {
  const [landing, setLanding] = useState(false)
  const [tried, setTried] = useState<ReadonlySet<string>>(() => new Set())
  const [failed, setFailed] = useState<string | null>(null)
  // The quiz may hold questions the sheet lacks: the sheet saves nothing until it is read again.
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null)
  const going = useRef(false)
  // Questions added since the solutions were last written for a finished set.
  const landedSinceKey = useRef(0)
  const notice = useRef(onNotice)
  useEffect(() => {
    notice.current = onNotice
  })

  const pending = useMemo(
    () => pendingQuizDraftItemIds(chat.draftItems, quizId).filter((id) => !tried.has(id)),
    [chat.draftItems, quizId, tried],
  )
  const settled = pending.length === 0 && !landing && !chat.draftLoading
  const editor = sheet?.editor ?? null
  const { activeId, refreshDraft } = chat

  /** Reads the quiz back onto the sheet and lets it save again; false (still held) when it cannot be read. */
  const readBack = useCallback(async (handle: QuizSheetHandle) => {
    try {
      handle.adopt(await getTeacherQuiz(quizId))
    } catch (error) {
      setUnconfirmed(`Chưa tải lại được bài sau khi thêm câu, nên trang bài tạm chưa lưu. ${getErrorMessage(error)}`)
      return false
    }
    setUnconfirmed(null)
    handle.release()
    return true
  }, [quizId])

  const land = useCallback(async (handle: QuizSheetHandle, conversationId: string, ids: string[]) => {
    going.current = true
    setLanding(true)
    setTried((before) => new Set([...before, ...ids]))
    try {
      if (!(await handle.flush())) {
        setFailed('Trang bài chưa lưu được nên chưa thêm câu mới vào bài.')
        return
      }
      handle.hold()
      let failure: unknown = null
      let result: Awaited<ReturnType<typeof exportAiDraftToQuiz>> | null = null
      try {
        result = await exportAiDraftToQuiz(conversationId, { quizId, itemIds: ids })
      } catch (error) {
        failure = error
      }
      // Read back whatever the answer: an addition that failed on its way back may still have added questions.
      if (!(await readBack(handle))) return
      if (failure) {
        setFailed(`Chưa thêm được câu vào bài. ${getErrorMessage(failure)}`)
        return
      }
      if (result) {
        landedSinceKey.current += result.questionCount
        const reasons = [...new Set(result.skipped.map((item) => item.reason).filter((reason) => reason !== ALREADY_ADDED))]
        const left = result.skipped.filter((item) => item.reason !== ALREADY_ADDED).length
        if (left > 0) notice.current(`Chưa thêm ${left} câu vào bài: ${reasons.join('; ')}.`)
      }
      void refreshDraft(conversationId)
    } finally {
      going.current = false
      setLanding(false)
    }
  }, [quizId, readBack, refreshDraft])

  // Each question the assistant finishes goes into the quiz and onto the sheet, a few at a time while it writes.
  useEffect(() => {
    if (!sheet?.editor || !activeId || pending.length === 0 || going.current || failed || unconfirmed || blockedReason) return
    void land(sheet, activeId, pending)
  }, [sheet, activeId, pending, failed, unconfirmed, blockedReason, land])

  // A run that added questions (a set composed, or questions the assistant added) leaves their solutions under the
  // answer key, as an exam the workspace composes does.
  const runsEnded = chat.examRunsEnded + chat.agentRunsEnded
  const keyFor = useRef(runsEnded)
  useEffect(() => {
    if (keyFor.current === runsEnded || chat.running || !settled || !sheet?.editor) return
    keyFor.current = runsEnded
    if (landedSinceKey.current === 0) return
    landedSinceKey.current = 0
    sheet.writeKey(true)
  }, [runsEnded, chat.running, settled, sheet])

  // What the teacher asked done to the answer key ("cho xem lời giải chi tiết"), once the run's questions are in.
  const keyAsked = useRef(chat.answerKeyRequest?.seq ?? 0)
  useEffect(() => {
    const request = chat.answerKeyRequest
    if (!request || keyAsked.current === request.seq || chat.running || !settled || !sheet?.editor) return
    keyAsked.current = request.seq
    if (request.ask.action === 'remove') sheet.removeKey(request.ask.part)
    else sheet.writeKey(request.ask.guide !== false)
  }, [chat.answerKeyRequest, chat.running, settled, sheet])

  // Questions taken off or moved, and lines of words changed: made on the sheet once each, like the teacher's edits.
  const madeEdits = useRef(new Set<string>())
  useEffect(() => {
    if (!editor) return
    for (const edit of chat.sheetEdits) {
      if (edit.conversationId !== activeId || madeEdits.current.has(edit.editId)) continue
      madeEdits.current.add(edit.editId)
      applySheetEdit(editor, edit)
    }
  }, [chat.sheetEdits, activeId, editor])

  // A question rewritten ("làm câu 3 khó hơn") is written over it, keeping its place, and saved with its new solution.
  const writtenRewrites = useRef(0)
  useEffect(() => {
    if (!sheet?.editor) return
    let shown: number | null = null
    for (const rewrite of chat.rewrites) {
      if (rewrite.seq <= writtenRewrites.current) continue
      writtenRewrites.current = rewrite.seq
      const done = rewriteOnQuizSheet(sheet.editor, rewrite)
      if (!done) continue
      if (done.ref) sheet.explain(done.ref, rewrite.question.explanation?.trim() ?? '')
      shown ??= done.pos
    }
    if (shown !== null) scrollToPos(sheet.editor, shown)
  }, [chat.rewrites, sheet])

  /** The sheet as a file, made from what it shows now. */
  const download = useCallback((format: ExamDownload) => {
    if (!editor) return
    if (format === 'docx-exam') void downloadExamOnlyDocx(editor)
    else if (format === 'pdf' || format === 'pdf-exam') void downloadPdf(editor, { examOnly: format === 'pdf-exam' })
    else void downloadDocument(editor, 'docx')
  }, [editor])

  return {
    landing,
    failed,
    unconfirmed,
    /** Tries again the questions that could not be added. */
    retry: () => {
      setFailed(null)
      setTried(new Set())
    },
    /** Reads the quiz again after an addition whose outcome is not known. */
    confirm: () => {
      if (sheet) void readBack(sheet)
    },
    download,
    writeKey: () => sheet?.writeKey(true),
  }
}
