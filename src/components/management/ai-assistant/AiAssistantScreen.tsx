import { assistantError } from './chat/assistant-error'
// The AI exam composer, laid out like a document editor: header with menus, formatting toolbar, the document
// panel (the exams, templates) on the left, the A4 paper in the middle, the AI chat on the right, a status bar below.
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { AssistantRuntime } from '@assistant-ui/react'
import { importAiPaper, rewriteAiSelection, type AiAssistantMode, type AiConversation, type AiRevisedItem, type AiAttachment, type AiConfirmRequest, type AiPaperImport, type AiSolutionStyle } from '../../../services/aiAssistantService'
import { useAiAssistant, type AiComposeSettings } from '../../../hooks/useAiAssistant'
import { useQuizAccess } from '../../../hooks/useQuizAccess'
import { getErrorMessage } from '../../../lib/errors'
import ThemeProvider from '../../common/ThemeProvider'
import Button from '../../console/button'
import ConfirmDialog from '../../console/confirm-dialog'
import Notice from '../../console/notice'
import { SheetContent, SheetOverlay, SheetTitle } from '../../tailgrids/core/sheet'
import { Skeleton } from '../../tailgrids/core/skeleton'
import ResizeHandle from '../../ui/ResizeHandle'
import FormulaDialog, { type FormulaValue } from '../../ui/math/FormulaDialog'
import { DIVIDER_WIDTH, PANEL_LIMITS, usePanelWidths } from './use-panel-widths'
import { buildPaper, isSoloGroup, questionNumbers, type ExamPaperQuestion } from './exam-format'
import ChatPanel from './ChatPanel'
import ChatBar from './ChatBar'
import { useChatDock } from './use-chat-dock'
import ExamPaper from './ExamPaper'
import SaveExamDialog from './save/SaveExamDialog'
import ExamQuestionReviewDialog, { type ExamQuestionReview } from './review/ExamQuestionReviewDialog'
import PatternPicker from './review/PatternPicker'
import { FALLBACK_REVIEW_REASON } from './review/ReviewComment'
import ReviewFlagPopover from './review/ReviewFlagPopover'
import ReviewQueueNotice from './review/ReviewQueueNotice'
import { useReviewQueue, wordsOf } from './review/use-review-queue'
import { savedQuizStatus } from './save/saved-quiz-status'
import Status from '../../console/status'
import { useDraftBank } from './use-draft-bank'
import DocHeader from '../exam-doc/DocHeader'
import DocSheet from '../exam-doc/DocSheet'
import DocRuler from '../exam-doc/DocRuler'
import DocToolbar from '../exam-doc/DocToolbar'
import { requestQuestion } from '../quiz/exam-rail-open'
import ExamListTab from './exam-list-tab'
import WorkspaceTree, { ShowExamListButton } from './WorkspaceTree'
import { parentHeadingText, partHeadings, questionsToBlocks } from '../exam-doc/draft-to-doc'
import { scrollToPos } from '../exam-doc/doc-outline'
import { EditorOutlineTree, PaperOutlineTree } from '../exam-doc/doc-tree'
import { ExamDocContext, type ExamDocContextValue } from '../exam-doc/exam-doc-context'
import { clearExam, deliveredItems, findTagged, partHeadingPlace, questionInsertPos } from '../exam-doc/exam-tags'
import { refreshChartImages } from '../exam-doc/chart-refresh'
import { downloadExamOnlyDocx, keyParts, removeAnswerKey, replaceAnswerKey, type KeyParts } from '../exam-doc/answer-key'
import { replaceCover } from '../exam-doc/exam-cover'
import { restoreSoloPassages } from '../exam-doc/solo-passages'
import { replaceQuestionBlocks, replaceSheetRange } from '../exam-doc/replace-question'
import { useSheetWork } from './use-sheet-work'
import { examSheet, sheetDocument, sheetQuestion, sheetQuestions, type DraftPlace } from '../exam-doc/doc-snapshot'
import { applySheetEdit, renumber } from '../exam-doc/sheet-edits'
import { createValueStore, useStoreValue } from '../../../lib/value-store'
import type { ReadingTurn } from './reading-turn'
import type { AiRun } from '../../../hooks/useAiAssistant'
import SheetQuoteBridge from './SheetQuoteBridge'
import { sendQuotedPiece } from '../exam-doc/sheet-rewrite'
import { cancelAiEdit, resolveAiEdit } from '../exam-doc/nodes/ai-suggestions'
import { useWheelZoom } from '../exam-doc/use-wheel-zoom'
import { revisedNumbers } from './revise-request'
import { AssistantChatProvider } from './chat/AssistantChatProvider'
import { ChatActionsProvider } from './chat/ChatActionsProvider'
import type { ChatActions, ExamDownload } from './chat/chat-actions'
import { showErrorToast, showSuccessToast } from '../../../lib/toastBus'
import { downloadDocument, downloadPdf } from '../exam-doc/export'
import { useDocEditor } from '../exam-doc/use-doc-editor'
import { useExamDocument } from '../exam-doc/use-exam-document'
import type { BankSource } from '../../../services/questionBankService'
import { useSourceActions } from '../question-bank/use-source-actions'
import PaperReadingWorkspace from './PaperReadingWorkspace'
import SheetWriting from './SheetWriting'
import { useSheetReviewMarks, type ReviewMarkAnchor } from './use-sheet-review-marks'
import { useBankPapers } from './use-bank-papers'
import { clearRequestedPaper, requestedPaper, showPaperInAddress } from './open-paper'

const runIsAgent = (run: AiRun | null) => Boolean(run?.agent)

const GREETING_BUCKETS: Record<'morning' | 'afternoon' | 'evening' | 'night', string[]> = {
  morning: [
    'Chào buổi sáng.',
    'Buổi sáng tốt lành — cùng soạn đề nhé.',
    'Hôm nay bạn muốn soạn đề gì?',
  ],
  afternoon: [
    'Chào buổi chiều.',
    'Chiều nay bạn đang nghĩ về đề nào?',
    'Hôm nay bạn muốn soạn đề gì?',
  ],
  evening: [
    'Chào buổi tối.',
    'Buổi tối yên tĩnh — mình cùng soạn đề nhé.',
    'Hôm nay bạn muốn soạn đề gì?',
  ],
  night: [
    'Đã khuya rồi.',
    'Vẫn thức để soạn đề à?',
    'Hôm nay bạn muốn soạn đề gì?',
  ],
}

function greetingForHour(hour: number) {
  if (hour >= 5 && hour < 12) return GREETING_BUCKETS.morning
  if (hour >= 12 && hour < 17) return GREETING_BUCKETS.afternoon
  if (hour >= 17 && hour < 22) return GREETING_BUCKETS.evening
  return GREETING_BUCKETS.night
}

export default function AiAssistantScreen({
  onBack,
  backHref,
  backLabel,
  canImport = false,
  onOpenExam,
  account,
}: {
  onBack: () => void
  backHref: string
  backLabel?: string
  /** The viewer may load papers into the bank (the AI reads them here, as it writes an exam). */
  canImport?: boolean
  /** Opens a mock exam of the console in its editor; with it the left panel lists them under "Đề thi". */
  onOpenExam?: (id: string) => void
  /** The signed-in person's menu, on the right of the header as in the console. */
  account?: ReactNode
}) {
  const bankPapers = useBankPapers(true)
  const ai = useAiAssistant(bankPapers, canImport ? (conversationId, paper) => void loadPaper(conversationId, paper) : undefined)
  // The loaded paper on the sheet instead of an exam: one asked for by the bank's list (or kept in the address) at
  // first. The list refreshes it; `queued` covers one just loaded, before the list has it.
  const [viewingId, setViewingId] = useState<string | null>(requestedPaper)
  const [queued, setQueued] = useState<BankSource | null>(null)
  // The open paper's reading, which the chat shows as its latest turn; it changes with every step of the reading.
  const [readingTurn] = useState(() => createValueStore<ReadingTurn | null>(null))
  useEffect(clearRequestedPaper, [])
  const viewingPaper = viewingId
    ? (bankPapers.papers.find((paper) => paper.id === viewingId) ?? (queued?.id === viewingId ? queued : null))
    : null
  // A paper that is not in the list (deleted, or not allowed) leaves the address once the list is in.
  const shownPaperId = bankPapers.settled ? (viewingPaper?.id ?? null) : viewingId
  useEffect(() => showPaperInAddress(shownPaperId), [shownPaperId])
  const { refresh: refreshPapers } = bankPapers
  const openQueued = useCallback(
    (source: BankSource) => {
      setQueued(source)
      setViewingId(source.id)
      refreshPapers()
    },
    [refreshPapers]
  )
  // Whether Jev can label a paper only matters once one is open here.
  const sourceActions = useSourceActions(openQueued, { watchLabelling: canImport && viewingPaper !== null })
  const { actionError, setActionError: clearActionError } = sourceActions
  useEffect(() => {
    if (!actionError) return
    showErrorToast(actionError)
    clearActionError('')
  }, [actionError, clearActionError])
  const [chatOpen, setChatOpen] = useState(true)
  const [chatSheet, setChatSheet] = useState(false)
  const [chatDock, setChatDock] = useChatDock()
  const chatBeside = chatOpen && chatDock === 'side'
  const chatBar = chatOpen && chatDock === 'bottom'
  const [outlineOpen, setOutlineOpen] = useState(true)
  const [outlineSheet, setOutlineSheet] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<AiConversation | null>(null)
  // Exams whose outline the viewer unfolded in the list (a click on its row, "Hiện bố cục"), kept here so a paper opened
  // from the list (its own workspace) keeps it too.
  const [outlined, setOutlined] = useState<ReadonlySet<string>>(() => new Set())
  const showOutline = useCallback(
    (key: string, shown: boolean) =>
      setOutlined((current) => {
        if (current.has(key) === shown) return current
        const next = new Set(current)
        if (shown) next.add(key)
        else next.delete(key)
        return next
      }),
    []
  )
  const [greeting] = useState(() => {
    const bucket = greetingForHour(new Date().getHours())
    return bucket[Math.floor(Math.random() * bucket.length)]
  })
  const highlight = useRef<number | null>(null)
  const { row, attachRow, widths, max, change } = usePanelWidths(chatBeside, outlineOpen)
  const [zoom, setZoom] = useState(1)
  const [showRuler, setShowRuler] = useState(true)
  const [pages, setPages] = useState(1)
  // The formula being written: `pos` is set when an existing formula node is edited.
  const [formula, setFormula] = useState<{ pos: number | null; initial: FormulaValue | null } | null>(null)

  const examDoc = useExamDocument(ai.activeId ?? null, ai.paper, ai.draftLoading, {
    createdId: ai.createdConversationId,
    requestConversation: ai.ensureConversation,
  })
  const editFormula = useCallback((pos: number, value: FormulaValue) => setFormula({ pos, initial: value }), [])
  const insertFormula = useCallback(() => setFormula({ pos: null, initial: null }), [])
  const editor = useDocEditor({
    content: examDoc.loaded?.content ?? null,
    onChange: examDoc.onChange,
    onEditFormula: editFormula,
    onInsertFormula: insertFormula,
    onPages: setPages,
  })

  // Only the free document is edited here, and not while a newer version saved elsewhere waits for a decision.
  const editable = examDoc.mode === 'FREE' && !examDoc.conflict && !examDoc.loading
  useEffect(() => {
    if (editor && editor.isEditable !== editable) editor.setEditable(editable, false)
  }, [editor, editable])

  // The runs that replace the exam save the sheet first, take the old exam off it once the server took them, and read
  // it again when the server puts the old exam back (the run was stopped).
  const [sheetCleared, setSheetCleared] = useState(0)
  // Once the assistant changed the exam there is, its new questions are numbered by the sheet: the draft's numbers
  // still count the questions it took off. A new exam replacing the sheet numbers from the draft again.
  const numberOnSheet = useRef(false)
  const agentRun = useStoreValue(ai.runStore, runIsAgent)
  useEffect(() => {
    if (agentRun) numberOnSheet.current = true
  }, [agentRun])
  // Where the draft put each AI question: the sheet reads a question's part and passage from it.
  const draftPlaces = useMemo(
    () => new Map<string, DraftPlace>(ai.paper.questions.map((question) => [question.id, { part: question.partId, group: question.groupId ?? null }])),
    [ai.paper]
  )
  const { attachSheet } = ai
  const { saveNow, reloadFromServer } = examDoc
  const freeEditor = examDoc.mode === 'FREE' ? editor : null
  useEffect(() => {
    attachSheet({
      save: saveNow,
      clear: () => {
        if (!freeEditor || freeEditor.isDestroyed) return
        numberOnSheet.current = false
        clearExam(freeEditor)
        setSheetCleared((count) => count + 1)
        // Saved at once: a reload before the usual pause would read the old exam back and add the new one under it.
        void saveNow()
      },
      reload: reloadFromServer,
      read: () => (freeEditor && !freeEditor.isDestroyed ? examSheet(freeEditor.state.doc, draftPlaces) : null),
    })
    return () => attachSheet(null)
  }, [attachSheet, saveNow, reloadFromServer, freeEditor, draftPlaces])

  // Draft questions the document has not received yet (the AI is writing, or the document was closed during a run)
  // are written under their own part. The teacher's caret stays where it is and Ctrl+Z does not take them back out;
  // the document remembers which items it received, so one the teacher deleted is not written again.
  useEffect(() => {
    if (!editor || examDoc.loading || ai.draftLoading) return
    const delivered = deliveredItems(editor.state)
    if (delivered === null) {
      // Saved before items were tracked: what the draft holds now counts as written.
      const ids = ai.paper.questions.map((question) => question.id)
      editor.view.dispatch(editor.state.tr.setDocAttribute('deliveredItems', ids).setMeta('addToHistory', false))
      return
    }
    const fresh = ai.paper.questions.filter((question) => !delivered.has(question.id))
    if (fresh.length === 0) return
    const tr = editor.state.tr
    const partOrder = ai.paper.parts.map((part) => part.id)
    const positions = new Map(ai.paper.questions.map((question) => [question.id, question.position]))
    // A question written again after a failed try lands after the ones that follow it: it goes back to its place, and
    // the sheet numbers its questions again (each was numbered from the draft as it stood when it landed).
    let landedBefore = false
    for (const question of fresh) {
      const part = ai.paper.parts.find((item) => item.id === question.partId)
      if (part && findTagged(tr.doc, 'examPart', part.id) === null) {
        const place = partHeadingPlace(tr.doc, part.id, partOrder, parentHeadingText(part))
        tr.insert(place.pos, partHeadings(part, place.parentShown).map((block) => editor.schema.nodeFromJSON(block)))
      }
      const shownGroups = new Set<string>()
      if (question.groupId && findTagged(tr.doc, 'examGroup', question.groupId) !== null) shownGroups.add(question.groupId)
      // A question's own passage leads only it, so its lead can name it ("trả lời câu 7").
      const nodes = questionsToBlocks(ai.paper, [question], { shownGroups, complete: isSoloGroup(question.groupId) }).map((block) =>
        editor.schema.nodeFromJSON(block)
      )
      const later = (id: string) => (positions.get(id) ?? -Infinity) > question.position
      const pos = questionInsertPos(tr.doc, question.partId, { later, group: question.groupId ?? null })
      landedBefore ||= pos < questionInsertPos(tr.doc, question.partId)
      tr.insert(pos, nodes)
    }
    if (numberOnSheet.current || landedBefore) renumber(tr, draftPlaces)
    // Each question's "Câu n." line marks it as written (see ExamTags): no doc attribute changes, which would draw the
    // whole sheet again for every question that lands.
    editor.view.dispatch(tr.setMeta('addToHistory', false))
    // The cover counts the questions as they land: a whole exam gets it with its first question, and an exam that has
    // one keeps it in step. The assistant changing the exam there is never brings back a cover the teacher took off.
    replaceCover(editor, ai.paper, numberOnSheet.current ? 'refresh' : 'write')
    // A clear of the sheet also takes off questions of the new run that landed before it: they are written again.
  }, [ai.paper, ai.draftLoading, examDoc.loading, editor, sheetCleared, draftPlaces])

  const sheetScroller = useRef<HTMLElement>(null)
  // The comment a review mark on the sheet opened, by the mark; and the questions paged through one at a time.
  const [reviewFlag, setReviewFlag] = useState<{ id: string; anchor: ReviewMarkAnchor } | null>(null)
  const [review, setReview] = useState<ExamQuestionReview | null>(null)
  // While a comment is open the sheet stays by its question instead of following what the AI writes.
  const noScroller = useRef<HTMLElement>(null)
  // Showing what a run changed takes the caret to the sheet: not from under a teacher writing on a question.
  const showChanged = useEffectEvent((pos: number) => {
    if (editor && !reviewFlag && !review) scrollToPos(editor, pos)
  })
  // Ctrl + wheel or a pinch over the sheet zooms the paper, not the page.
  useWheelZoom(sheetScroller, zoom, setZoom)

  // A compose run that ends leaves the answer key after the exam: the answer table and the solution guide, written
  // once every question it added is on the sheet. The teacher's later edits to the key stay until they ask for a new
  // one ("Cập nhật đáp án"). Only a run the server took counts: a refused send changed nothing, so its key stays. A
  // revise run only updates a key the exam already has (as each rewritten question arrives, below).
  const keyWrittenFor = useRef(ai.examRunsEnded)
  const solutionStyle = ai.settings.solutionStyle
  useEffect(() => {
    if (keyWrittenFor.current === ai.examRunsEnded) return
    if (ai.running || !editor || examDoc.loading || ai.draftLoading || examDoc.mode !== 'FREE') return
    const delivered = deliveredItems(editor.state)
    if (delivered && ai.paper.questions.some((question) => !delivered.has(question.id))) return
    keyWrittenFor.current = ai.examRunsEnded
    // A whole exam also gets its cover (how it is taken, its structure); a set of questions gets none.
    replaceCover(editor, ai.paper, 'write')
    replaceAnswerKey(editor, ai.paper, solutionStyle)
  }, [ai.examRunsEnded, ai.paper, ai.running, ai.draftLoading, examDoc.loading, examDoc.mode, editor, solutionStyle])

  const keepSheetWork = useSheetWork({
    conversationId: ai.activeId ?? null,
    examRunsEnded: ai.examRunsEnded,
    running: ai.running,
    ready: !ai.draftLoading && !examDoc.loading,
    hasQuestions: ai.paper.questions.length > 0,
    paper: ai.paper,
    sheetSettled: () => keyWrittenFor.current === ai.examRunsEnded,
    send: (text) => void sendMessage(text),
  })

  // A question the AI rewrote ("Sửa câu 2") replaces its blocks where it stands, keeping its number; an exam that has
  // an answer key gets it written again for the new answer, and the sheet shows the question.
  const writtenRevisions = useRef(new Map<string, number>())
  const { addRunStep } = ai
  useEffect(() => {
    if (!editor || examDoc.loading || examDoc.mode !== 'FREE') return
    const rewritten = ai.paper.questions.filter(
      (question) => question.revision > 0 && writtenRevisions.current.get(question.id) !== question.revision
    )
    if (rewritten.length === 0) return
    let shown: number | null = null
    for (const question of rewritten) {
      writtenRevisions.current.set(question.id, question.revision)
      const at = replaceQuestionBlocks(editor, ai.paper, question)
      shown ??= at
    }
    const parts = keyParts(editor.state.doc)
    if ((parts.table || parts.guide) && replaceAnswerKey(editor, ai.paper, solutionStyle, parts)) addRunStep('Cập nhật đáp án')
    if (shown !== null) showChanged(shown)
  }, [ai.paper, addRunStep, examDoc.loading, examDoc.mode, editor, solutionStyle])

  // A question only the sheet holds (the teacher typed it), rewritten by the AI: written over that question, keeping its
  // number; the passage above it stays, so the rewrite brings its own only when the question had none.
  const sheetContexts = useRef(new Map<number, boolean>())
  const writtenRewrites = useRef(0)
  useEffect(() => {
    if (!editor || examDoc.loading || examDoc.mode !== 'FREE') return
    const pending = ai.rewrites.filter((rewrite) => rewrite.seq > writtenRewrites.current)
    if (pending.length === 0) return
    let shown: number | null = null
    for (const rewrite of pending) {
      writtenRewrites.current = Math.max(writtenRewrites.current, rewrite.seq)
      const target = sheetQuestions(editor.state.doc).filter((question) => question.number === rewrite.number && !question.itemId)
      const at = target[0] ?? sheetQuestion(sheetQuestions(editor.state.doc), rewrite.number)
      if (!at) continue
      const keepsPassage = sheetContexts.current.get(rewrite.number) ?? Boolean(at.context)
      const question = keepsPassage
        ? { ...rewrite.question, passage: null, passageImageUrl: null, passageChart: null }
        : rewrite.question
      const paper = buildPaper(null, [{ id: `sheet-${rewrite.seq}`, sectionCode: 'SHEET', groupKey: null, position: rewrite.number,
        question, source: 'AI', kept: true, checkResult: null }], '')
      replaceSheetRange(editor, at.from, at.to, rewrite.number, questionsToBlocks(paper, paper.questions, { complete: true }))
      shown ??= at.from
    }
    if (shown !== null) showChanged(shown)
  }, [ai.rewrites, examDoc.loading, examDoc.mode, editor])

  // The assistant took questions off the exam or moved them: the sheet changes the same way (once each), and an exam
  // with an answer key gets it written again for the new numbers.
  const madeEdits = useRef(new Set<string>())
  const { sheetEdits, activeId } = ai
  useEffect(() => {
    if (!editor || examDoc.loading || examDoc.mode !== 'FREE') return
    const pending = sheetEdits.filter((edit) => edit.conversationId === activeId && !madeEdits.current.has(edit.editId))
    if (pending.length === 0) return
    let changed = false
    for (const edit of pending) {
      madeEdits.current.add(edit.editId)
      changed = applySheetEdit(editor, edit, draftPlaces) || changed
    }
    if (changed) rewriteKey()
  }, [sheetEdits, activeId, draftPlaces, examDoc.loading, examDoc.mode, editor]) // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * An exam that has an answer key gets it written again from the sheet as it is now, a step of the run going on or,
   * once a run ended, of its reply.
   */
  function rewriteKey(step: (label: string) => void = addRunStep) {
    if (!editor) return
    replaceCover(editor, ai.paper, 'refresh')
    const parts = keyParts(editor.state.doc)
    if ((parts.table || parts.guide) && replaceAnswerKey(editor, ai.paper, solutionStyle, parts)) step('Cập nhật đáp án')
  }

  // An assistant run that ended changed the exam there is: an exam with an answer key gets it written again once the
  // questions it added are on the sheet; one without a key gets none.
  const keyRewrittenFor = useRef(ai.agentRunsEnded)
  useEffect(() => {
    if (keyRewrittenFor.current === ai.agentRunsEnded) return
    if (ai.running || !editor || examDoc.loading || ai.draftLoading || examDoc.mode !== 'FREE') return
    const delivered = deliveredItems(editor.state)
    if (delivered && ai.paper.questions.some((question) => !delivered.has(question.id))) return
    keyRewrittenFor.current = ai.agentRunsEnded
    rewriteKey(ai.addReplyStep)
  }, [ai.agentRunsEnded, ai.paper, ai.running, ai.draftLoading, examDoc.loading, examDoc.mode, editor]) // eslint-disable-line react-hooks/exhaustive-deps

  // What the teacher asked the assistant to do to the answer key, done once the run's questions are on the sheet: it is
  // written as "Cập nhật đáp án" writes it (solutions asked for, "lời giải đầy đủ", stay the exam's from then on), or
  // its solutions or the whole of it come off.
  const keyAskedFor = useRef(ai.answerKeyRequest?.seq ?? 0)
  useEffect(() => {
    const request = ai.answerKeyRequest
    if (!request || keyAskedFor.current === request.seq) return
    if (ai.running || !editor || examDoc.loading || ai.draftLoading) return
    const delivered = deliveredItems(editor.state)
    if (delivered && ai.paper.questions.some((question) => !delivered.has(question.id))) return
    keyAskedFor.current = request.seq
    const { ask } = request
    if (ask.action === 'remove') {
      removeAnswerKey(editor, ask.part)
      return
    }
    const style = ask.solutions ?? solutionStyle
    if (style !== solutionStyle) ai.setSettings((previous) => ({ ...previous, solutionStyle: style }))
    writeAnswerKey(style, { table: true, guide: ask.guide !== false })
  }, [ai.answerKeyRequest, ai.paper, ai.running, ai.draftLoading, examDoc.loading, editor]) // eslint-disable-line react-hooks/exhaustive-deps

  // Charts are drawn again from their data when an exam opens, so one saved with an older drawing looks current.
  useEffect(() => {
    // A refreshed drawing is saved like an edit, once; later opens find it current and change nothing.
    if (!editor || examDoc.loading || ai.draftLoading) return
    refreshChartImages(editor, ai.paper)
  }, [ai.paper, ai.draftLoading, examDoc.loading, editor])

  // A question's own passage (a bank question's reading text, function or rules) goes back above it in exams
  // written before such passages were printed; saved like an edit, once.
  useEffect(() => {
    if (!editor || examDoc.loading || ai.draftLoading || examDoc.mode !== 'FREE') return
    restoreSoloPassages(editor, ai.paper)
  }, [ai.paper, ai.draftLoading, examDoc.loading, examDoc.mode, editor])

  const docContext = useMemo<ExamDocContextValue>(
    () => ({
      editor,
      mode: examDoc.mode,
      setMode: examDoc.setMode,
      saveState: examDoc.saveState,
      saveError: examDoc.saveError,
      loading: examDoc.loading,
      zoom,
      setZoom,
      showRuler,
      setShowRuler,
      openFormula: (kind) => setFormula({ pos: null, initial: kind === 'chem' ? { latex: '\\ce{}', display: false } : null }),
      pages,
    }),
    [
      editor,
      examDoc.mode,
      examDoc.setMode,
      examDoc.saveState,
      examDoc.saveError,
      examDoc.loading,
      zoom,
      showRuler,
      pages,
    ]
  )

  // The console shell owns this flag on its own pages; the assistant renders
  // outside it, so it carries the console font and token overrides itself.
  useEffect(() => {
    document.documentElement.dataset.console = ''
    return () => {
      delete document.documentElement.dataset.console
    }
  }, [])

  useEffect(
    () => () => {
      if (highlight.current !== null) window.clearTimeout(highlight.current)
    },
    []
  )

  const numberOf = useMemo(() => questionNumbers(ai.paper), [ai.paper])

  // The question bank's side of the exam: what is saved there, and what the viewer may save. Looked up again when the
  // draft's questions change, but not for each question a run adds (once the run ends). Writing into the bank is
  // authoring work: a teacher only teaches, so for one (or before the active role is known) nothing is looked up.
  const quizAccess = useQuizAccess()
  const bankAllowed = quizAccess.role === 'STAFF' || quizAccess.role === 'MANAGER' || quizAccess.role === 'ADMINISTRATOR'
  const writtenQuestions = useMemo(() => ai.paper.questions.filter((question) => !question.failure), [ai.paper])
  const bankKey = ai.running ? 'running' : ai.paper.questions.map((question) => question.id).join(',')
  // Looked up once the draft is in, so opening an exam asks once (not for the empty draft, then again for its questions).
  const bank = useDraftBank(ai.draftLoading ? null : (ai.activeId ?? null), bankKey, bankAllowed)
  const [pendingReplace, setPendingReplace] = useState<{ total: number; kept: number } | null>(null)
  // A new exam (or a mock of a loaded paper) the assistant starts on an empty sheet replaces nothing: it goes once the
  // assistant's turn is over, with no dialog; anything the assistant needs to know it asks in the chat. The exam is
  // counted again then; one that holds questions after all is replaced only when the teacher agrees.
  const composeAsk = ai.confirmRequest?.action === 'compose' || ai.confirmRequest?.action === 'mock' ? ai.confirmRequest : null
  const replaceTotal = composeAsk
    ? Math.max(
        composeAsk.total,
        ai.paper.questions.length,
        examDoc.mode === 'FREE' && editor ? sheetQuestions(editor.state.doc).length : 0
      )
    : 0
  const startNow = composeAsk && replaceTotal === 0 && composeAsk.content ? composeAsk : null
  function beginExam(request: Extract<AiConfirmRequest, { action: 'compose' | 'mock' }>) {
    ai.dismissConfirm()
    keepSheetWork(request.after)
    if (request.action === 'mock') {
      void ai.send(request.content, {
        mode: 'mock-exam',
        compose: { confirmed: true, agreed: true, bankSourceId: request.sourceId },
      })
    } else {
      void sendMessage(request.content, 'proposal')
    }
  }
  const startExam = useEffectEvent(beginExam)
  useEffect(() => {
    if (startNow && !ai.running) startExam(startNow)
  }, [startNow, ai.running])
  const reviewQueue = useReviewQueue({
    conversationId: ai.activeId ?? null,
    questions: writtenQuestions,
    messages: ai.messages,
    running: ai.running,
    cancelling: ai.cancelling,
    composeAgent: ai.composeAgent,
    ready: !ai.draftLoading && !examDoc.loading && !examDoc.conflict,
    // The answer key is written, no exam or sheet work is about to be sent, and no question waits for an answer.
    settled: () =>
      ai.runStore.get() === null &&
      !ai.confirmRequest &&
      !pendingReplace &&
      (examDoc.mode !== 'FREE' ||
        (keyWrittenFor.current === ai.examRunsEnded &&
          keyRewrittenFor.current === ai.agentRunsEnded &&
          (!ai.answerKeyRequest || keyAskedFor.current === ai.answerKeyRequest.seq))),
    numberFor: (id) => quizItems().numberOf.get(id) ?? null,
    send: requestFix,
  })
  const waitingIds = reviewQueue.waiting.map((fix) => fix.itemId)
  useSheetReviewMarks(editor, writtenQuestions, waitingIds, (id, anchor) => setReviewFlag({ id, anchor }))
  const waitingShown = waitingIds.find((id) => writtenQuestions.some((question) => question.id === id))
  // The chat on assistant-ui: its thread and composer read the conversation the hook keeps, and its sends come here.
  // The runtime is made by AssistantChatProvider (it follows the run on its own); the page reaches its composer here.
  const chatRuntime = useRef<AssistantRuntime | null>(null)
  const composerOf = () => chatRuntime.current?.thread.composer ?? null
  // The questions the save takes, while its dialog is open, with the numbers they print as.
  const [saveDialog, setSaveDialog] = useState<{ items: string[]; numberOf: Map<string, number> } | null>(null)
  const canSave = (quizAccess.canWrite || bankAllowed) && writtenQuestions.length > 0
  // Where the quiz made from the exam stands with students, as its status is now.
  const quizStatus = savedQuizStatus(ai.activeConversation?.savedQuizStatus)
  const { save: saveToBank } = bank

  /**
   * The written questions a quiz made from the exam takes, in order: on the free document those its sheet holds now (a
   * question taken off the sheet stays in the draft), on the question cards those the draft keeps. Each with the number
   * it prints as: on the free document the sheet's, since the draft still counts the questions taken off it.
   */
  function quizItems(): { items: string[]; numberOf: Map<string, number> } {
    if (examDoc.mode === 'FREE' && editor) {
      const written = new Set(writtenQuestions.map((question) => question.id))
      const printed = new Map<string, number>()
      for (const question of sheetQuestions(editor.state.doc)) {
        if (question.itemId && written.has(question.itemId) && !printed.has(question.itemId)) {
          printed.set(question.itemId, question.number)
        }
      }
      return { items: [...printed.keys()], numberOf: printed }
    }
    return { items: writtenQuestions.filter((question) => question.kept).map((question) => question.id), numberOf }
  }

  function openSave() {
    const save = quizItems()
    if (save.items.length === 0) showErrorToast('Trang đề không còn câu nào do AI soạn để lưu.')
    else setSaveDialog(save)
  }

  /** Pages through the questions the save would take, in the order the sheet prints them, from `startId`. */
  function openReview(startId?: string) {
    const save = quizItems()
    const ids = save.items.length > 0 ? save.items : writtenQuestions.map((question) => question.id)
    if (ids.length === 0) return
    setReviewFlag(null)
    setSaveDialog(null)
    setReview({ ids, numberOf: save.numberOf, startId: startId && ids.includes(startId) ? startId : ids[0] })
  }

  /** "Duyệt" on a check's comment: the fix goes at once, or waits for the run going on (the comment then says so). */
  function approveFix(question: ExamPaperQuestion, number: number, note: string) {
    const sending = reviewQueue.approve(question, number, note)
    if (!sending) return
    setReviewFlag(null)
    setReview(null)
    void sending.then((sent) => {
      if (sent) openChat()
    })
  }

  /**
   * A check's comment, accepted, sent to the assistant as a request to rewrite the question by it, led by the teacher's
   * own words when they typed any.
   */
  function requestFix(question: ExamPaperQuestion, number: number, note: string): Promise<boolean> {
    const reasons = (question.reasons.length > 0 ? question.reasons : [FALLBACK_REVIEW_REASON]).join('; ')
    // The assistant weighs the comment itself (a question held back only by its pattern gets a pattern to pick, not a
    // rewrite). Without it the words must name the question to rewrite.
    const request = ai.composeAgent
      ? note
        ? `Câu ${number}: ${note} (nhận xét của hệ thống: ${reasons})`
        : `Câu ${number} cần duyệt: ${reasons}. Xử lý giúp mình theo nhận xét này.`
      : note
        ? `Sửa câu ${number}: ${note} (nhận xét của AI: ${reasons})`
        : `Sửa câu ${number} theo nhận xét: ${reasons}`
    return sendMessage(request)
  }

  /** The closest patterns to pick for a question held back by its pattern; a pick is saved at once, with no run. */
  function patternPickerOf(question: ExamPaperQuestion, number: number) {
    if (!question.patternInDoubt || !ai.activeId) return null
    return (
      <PatternPicker
        conversationId={ai.activeId}
        itemId={question.id}
        words={wordsOf(question)}
        onPick={async (choice) => {
          try {
            const saved = await ai.setPattern(question.id, choice.code)
            if (!saved) return
            showSuccessToast(`Đã gán nhãn "${choice.name}" cho câu ${number}`)
            if (!saved.checkResult?.needsReview) setReviewFlag(null)
          } catch (error) {
            showErrorToast(getErrorMessage(error))
          }
        }}
      />
    )
  }

  /**
   * The rewritten questions that still keep their earlier words, each with the last reply that rewrote it: only the
   * words just before its latest rewrite are kept, so an older reply has nothing of its own to show.
   */
  function changedQuestions() {
    const lastChange = new Map<string, string>()
    for (const message of ai.messages) for (const id of message.changedItems ?? []) lastChange.set(id, message.id)
    return writtenQuestions
      .filter((question) => question.previous && lastChange.has(question.id))
      .map((question) => ({ id: question.id, number: numberOf.get(question.id) ?? 0, messageId: lastChange.get(question.id) ?? '' }))
      .sort((a, b) => a.number - b.number)
  }

  /** The questions a run rewrote, each beside the words it had before, from `startId`. */
  function openChanges(ids: string[], startId: string) {
    const shown = ids.filter((id) => writtenQuestions.some((question) => question.id === id && question.previous))
    if (shown.length === 0) return
    setReviewFlag(null)
    setSaveDialog(null)
    setReview({ ids: shown, numberOf, startId: shown.includes(startId) ? startId : shown[0], compare: true })
  }

  const saveOneToBank = useCallback(
    async (id: string) => {
      const label = `Câu ${numberOf.get(id) ?? '?'}`
      try {
        const [result] = await saveToBank([id])
        if (result?.result === 'SKIPPED') showErrorToast(`${label}: ${result.reason ?? 'chưa lưu được'}`)
        else if (result) showSuccessToast(`Đã lưu ${label.toLowerCase()} vào ngân hàng`)
      } catch (error) {
        showErrorToast(getErrorMessage(error))
      }
    },
    [numberOf, saveToBank]
  )

  /** The finished exam from the chat: a Word file, or a PDF of the A4 sheets (which only the free document is on). */
  function downloadExam(format: ExamDownload) {
    if (format === 'docx-exam') {
      if (editor) void downloadExamOnlyDocx(editor)
      return
    }
    if (format === 'pdf' || format === 'pdf-exam') {
      if (examDoc.mode !== 'FREE') showErrorToast('Tải PDF chỉ có ở chế độ Văn bản tự do')
      else if (editor) void downloadPdf(editor, { examOnly: format === 'pdf-exam' })
      return
    }
    if (editor) void downloadDocument(editor, 'docx')
  }

  /**
   * Sends the composer's words; resolves false when they do not go, and the composer gets them back. "Sửa câu 2 …" in
   * compose mode rewrites those questions: each number is the one the sheet prints (or the question cards show), looked
   * up to its draft question before anything is sent. `replacing`: the teacher already agreed to replace the exam;
   * 'proposal' when the words are the request the assistant proposed (its reply said them, so the chat does not show
   * them again), not the teacher's own.
   */
  function sendMessage(
    text: string,
    replacing: boolean | 'proposal' = false,
    attachments: AiAttachment[] = [],
    after?: string | null
  ): Promise<boolean> {
    const onSheet = examDoc.mode === 'FREE' && editor ? editor : null
    // The assistant takes every message: it reads the sheet as the teacher sees it and answers, changes the exam, or
    // starts a new one (`replacing`: the teacher agreed to replace the exam there is).
    if (ai.composeAgent) {
      const sheet = onSheet ? examSheet(onSheet.state.doc, draftPlaces) : undefined
      return ai.send(text, {
        attachments,
        compose: {
          ...(sheet ? { sheet } : {}),
          ...(replacing ? { confirmed: true } : {}),
          ...(replacing === 'proposal' ? { agreed: true } : {}),
        },
        ...(after !== undefined ? { after } : {}),
      })
    }
    // A question about the exam reads the sheet the teacher sees.
    if (ai.mode === 'ask') {
      return ai.send(text, {
        ...(onSheet ? { document: sheetDocument(onSheet.state.doc) } : {}),
        attachments,
        ...(after !== undefined ? { after } : {}),
      })
    }
    // "Sửa câu 2 …" revises in compose and mock-exam alike, once there is an exam to revise.
    const hasQuestions = ai.paper.questions.length > 0 || (onSheet ? sheetQuestions(onSheet.state.doc).length > 0 : false)
    const numbers = ai.mode === 'compose' || hasQuestions ? revisedNumbers(text) : null
    if (!numbers) {
      const total = Math.max(ai.paper.questions.length, onSheet ? sheetQuestions(onSheet.state.doc).length : 0)
      // A new run replaces the exam, the questions kept and those typed on the sheet included: ask first.
      if (!replacing && total > 0) {
        setPendingReplace({ total, kept: ai.paper.questions.filter((question) => question.kept).length })
        return Promise.resolve(false)
      }
      return ai.send(text, replacing ? { compose: { confirmed: true, ...(replacing === 'proposal' ? { agreed: true } : {}) } } : undefined)
    }
    const targets: AiRevisedItem[] = []
    const missing: number[] = []
    if (onSheet) {
      // Any question the sheet prints, typed by the teacher or written by the AI, as it reads now.
      const questions = sheetQuestions(onSheet.state.doc)
      for (const number of numbers) {
        const found = sheetQuestion(questions, number)
        if (!found) missing.push(number)
        else {
          sheetContexts.current.set(number, Boolean(found.context))
          targets.push({ number, ...(found.itemId ? { itemId: found.itemId } : {}), text: found.text, ...(found.context ? { context: found.context } : {}) })
        }
      }
    } else {
      const byNumber = new Map<number, string>()
      numberOf.forEach((number, id) => byNumber.set(number, id))
      for (const number of numbers) {
        const itemId = byNumber.get(number)
        if (itemId) targets.push({ number, itemId })
        else missing.push(number)
      }
    }
    if (missing.length > 0) {
      ai.setNotice(`Đề không có câu ${missing.join(', ')} để sửa.`)
      return Promise.resolve(false)
    }
    return ai.send(text, { revise: targets })
  }

  /**
   * The paper the teacher asked the assistant to load, loaded at once (once per turn that asks): it opens here as the AI
   * reads it, the chat beside it. The server reads a file once: asked again, a paper being read is refused, and one read
   * already is not read again (only its questions still without a label are labelled).
   */
  async function loadPaper(conversationId: string, paper: AiPaperImport) {
    try {
      openQueued(await importAiPaper(conversationId, paper))
    } catch (reason) {
      ai.setNotice(`Chưa nạp được đề ${paper.exam.name}: ${getErrorMessage(reason)}`)
    }
  }

  /** Words a send of the page's own (a retry, a subject chosen) did not get through go back to an empty composer. */
  function giveBack(text: string | null) {
    const composer = composerOf()
    if (composer && text && !composer.getState().text) composer.setText(text)
  }

  /** "Thay đề" in the question before a new run: the composer's words go, past the question. */
  function replaceExam() {
    setPendingReplace(null)
    const composer = composerOf()
    const text = composer?.getState().text ?? ''
    composer?.setText('')
    void sendMessage(text, true).then((sent) => giveBack(sent ? null : text))
  }

  /**
   * The teacher's words about the piece of the sheet they put in the chat ("Nhờ AI sửa"): the piece goes to the AI,
   * marked on the sheet as the questions being written are, and its new words come back beside it as a suggestion to
   * accept or turn down. The chat shows the request and says how it went; the exam's conversation is made now for a
   * new exam. Resolves false (the words go back to the composer) when the piece is no longer on the sheet.
   */
  async function rewriteQuoted(instruction: string): Promise<boolean> {
    const piece = editor ? sendQuotedPiece(editor) : null
    if (!editor || !piece) {
      ai.setNotice('Đoạn đã chọn không còn trên trang đề. Hãy chọn lại rồi bấm "Nhờ AI sửa".')
      return false
    }
    const conversationId = ai.activeId ?? (await ai.ensureConversation(ai.activeConversation?.title || 'Đề thi mới'))
    if (!conversationId) {
      cancelAiEdit(editor, piece.id)
      ai.setNotice('Chưa mở được đề để nhờ trợ lý AI sửa.')
      return false
    }
    const settle = ai.addPageTurn(instruction, piece.selection, 'Đang sửa đoạn đã chọn trên trang đề…')
    void rewriteAiSelection(conversationId, { selection: piece.selection, context: piece.context, instruction })
      .then((replacement) => {
        settle(
          resolveAiEdit(editor, piece.id, { replacement, shape: piece.shape })
            ? 'Đã sửa xong. Gợi ý hiện ngay cạnh đoạn đã chọn trên trang đề: bấm ✓ để nhận, ✕ để bỏ.'
            : 'Đoạn đã chọn vừa bị sửa nên chưa đưa gợi ý vào. Hãy chọn lại rồi nhờ AI sửa lần nữa.'
        )
      })
      .catch((error: unknown) => {
        cancelAiEdit(editor, piece.id)
        settle(assistantError(error))
      })
    return true
  }

  /** The answer key written again from the questions the sheet holds now, in the chosen solution style. */
  function writeAnswerKey(style: AiSolutionStyle = solutionStyle, parts?: KeyParts) {
    setChatSheet(false)
    if (!editor || examDoc.mode !== 'FREE') {
      showErrorToast('Đáp án chỉ ghi được ở chế độ Văn bản tự do')
      return
    }
    replaceAnswerKey(editor, ai.paper, style, parts)
    let at: number | null = null
    editor.state.doc.forEach((node, pos) => {
      if (at === null && node.attrs.examKey && node.type.name === 'heading') at = pos
    })
    if (at === null) showErrorToast('Đề chưa có câu nào của trợ lý AI để làm đáp án')
    else if (!reviewFlag && !review) scrollToPos(editor, at)
  }

  function jumpToQuestion(id: string) {
    setChatSheet(false)
    setOutlineSheet(false)
    if (examDoc.mode === 'FREE' && editor) {
      // The free document marks each AI question's "Câu n." line with its draft item.
      const pos = findTagged(editor.state.doc, 'examItem', id)
      if (pos !== null) scrollToPos(editor, pos)
      return
    }
    setFocusedId(id)
    if (highlight.current !== null) window.clearTimeout(highlight.current)
    highlight.current = window.setTimeout(() => setFocusedId(null), 2200)
    window.setTimeout(() => {
      document
        .getElementById(`exam-question-${id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 80)
  }

  function startNew() {
    setViewingId(null)
    ai.startNew()
    composerOf()?.setText('')
    setOutlineSheet(false)
    setEditingId(null)
    setFocusedId(null)
  }

  async function addQuestion(partId: string) {
    const id = await ai.addManual(partId)
    if (!id) return
    setEditingId(id)
    jumpToQuestion(id)
  }

  function pickPrompt(mode: AiAssistantMode, prompt: string) {
    ai.setMode(mode)
    composerOf()?.setText(prompt)
  }

  /** The bar fits any width; the panel beside the paper is a sheet on a narrow screen. */
  const chatInline = () => chatDock === 'bottom' || window.matchMedia('(min-width: 1024px)').matches

  function toggleChat() {
    if (chatInline()) setChatOpen((open) => !open)
    else setChatSheet((open) => !open)
  }

  function openChat() {
    if (chatInline()) setChatOpen(true)
    else setChatSheet(true)
  }

  function dockBottom() {
    setChatDock('bottom')
    setChatSheet(false)
    setChatOpen(true)
  }

  function dockSide() {
    setChatDock('side')
    if (window.matchMedia('(min-width: 1024px)').matches) setChatOpen(true)
    else {
      setChatOpen(false)
      setChatSheet(true)
    }
  }

  function toggleOutline() {
    if (window.matchMedia('(min-width: 1280px)').matches) setOutlineOpen((open) => !open)
    else setOutlineSheet((open) => !open)
  }

  /** The list of exams is the left panel (a sheet on a narrow screen). */
  function toggleTree() {
    setChatSheet(false)
    if (window.matchMedia('(min-width: 1280px)').matches) setOutlineOpen((open) => !open)
    else setOutlineSheet((open) => !open)
  }

  const chatPanelProps = {
    messages: ai.messages,
    mode: ai.mode,
    pending: ai.running,
    loading: ai.draftLoading,
    greeting,
    notice: ai.notice,
    onDismissNotice: () => ai.setNotice(null),
    settings: ai.settings,
    onSettingsChange: (patch: Partial<AiComposeSettings>) =>
      ai.setSettings((previous) => ({ ...previous, ...patch })),
    papers: ai.papers,
    papersLoading: ai.papersLoading,
    papersError: ai.papersError,
    onReloadPapers: ai.reloadPapers,
    // The assistant takes every message: there is no mode to pick.
    onModeChange: ai.composeAgent ? undefined : ai.setMode,
    onStop: ai.cancel,
    onStartNew: startNew,
    conversationsOpen: outlineOpen || outlineSheet,
    onOpenConversations: toggleTree,
    onPickPrompt: pickPrompt,
  }
  // What the turns of the thread do: the reply's own buttons, and the run its progress follows.
  function regenerate() {
    const last = ai.messages.at(-1)
    if (last?.role === 'assistant' && last.error && last.retryText) void ai.retry(last.id).then(giveBack)
    else ai.regenerate()
  }

  const chatActions: ChatActions = {
    onDownload: downloadExam,
    onAnswerKey: () => writeAnswerKey(),
    onRetry: (messageId) => void ai.retry(messageId).then(giveBack),
    onChooseSubject: (messageId, subjectName) => void ai.chooseSubject(messageId, subjectName).then(giveBack),
    onAnswerReadingPermission: (messageId, allow) => {
      setViewingId(null)
      void ai.answerReadingPermission(messageId, allow)
    },
    reviewQuestions: writtenQuestions
      .filter((question) => question.needsReview)
      .map((question) => ({ id: question.id, number: numberOf.get(question.id) ?? 0 }))
      .sort((a, b) => a.number - b.number),
    onShowQuestion: jumpToQuestion,
    changedQuestions: changedQuestions(),
    onShowChanges: openChanges,
  }

  /** The left panel: every exam and loaded paper, grouped. */
  const renderTree = (chrome: {
    onCollapse?: () => void
    onClose?: () => void
    outline?: ReactNode
    className: string
    style?: CSSProperties
  }) => (
    <WorkspaceTree
      conversations={ai.conversations}
      papers={bankPapers.papers}
      activeId={ai.activeId}
      activePaperId={viewingPaper?.id ?? null}
      loading={ai.conversationsLoading || bankPapers.loading}
      onSelect={(id) => {
        setViewingId(null)
        ai.selectConversation(id)
        setOutlineSheet(false)
        setEditingId(null)
        setFocusedId(null)
      }}
      onSelectPaper={(id) => {
        setViewingId(id)
        setOutlineSheet(false)
      }}
      onNew={startNew}
      canImport={canImport}
      onRename={(id, title) => void ai.renameConversation(id, title)}
      onDelete={(id) => setPendingDelete(ai.conversations.find((item) => item.id === id) ?? null)}
      outlined={outlined}
      onOutlineChange={showOutline}
      exams={onOpenExam && (
        <ExamListTab
          onOpen={(id, questionId) => {
            requestQuestion(id, questionId)
            onOpenExam(id)
          }}
        />
      )}
      {...chrome}
    />
  )
  const composeOutline =
    examDoc.mode === 'FREE' ? (
      <EditorOutlineTree
        editor={editor}
        depth={2}
        onJump={(pos) => {
          setOutlineSheet(false)
          if (editor) scrollToPos(editor, pos)
        }}
      />
    ) : (
      <PaperOutlineTree paper={ai.paper} numberOf={numberOf} onJump={jumpToQuestion} depth={2} />
    )


  // The chat is the same beside an exam and beside a loaded paper: switching between them keeps its thread and composer.
  const withChat = (content: ReactNode) => (
    <ThemeProvider>
      <AssistantChatProvider
        run={ai.runStore}
        reading={readingTurn}
        runtimeRef={chatRuntime}
        conversationId={ai.activeId ?? null}
        messages={ai.messages}
        running={ai.running}
        loading={ai.draftLoading}
        sendBlocked={ai.mode === 'mock-exam' && !ai.settings.bankSourceId}
        onSend={(text, attachments, quote) => {
          // The assistant works on the exam: a message sent while a paper is shown goes back to that exam.
          setViewingId(null)
          // Words under a piece of the sheet say how to rewrite it.
          return quote !== undefined ? rewriteQuoted(text) : sendMessage(text, false, attachments)
        }}
        // A question takes images and PDFs; where the assistant changes the exam, staff attach a paper for it to load.
        // Files go to a question, or to the assistant (a paper to load into the bank). With no exam open yet, attaching
        // makes the exam first, which tells whether the assistant is on before the words are sent.
        onAttach={ai.mode === 'ask' || ai.composeAgent || !ai.activeId ? ai.uploadAttachment : undefined}
        onCancel={ai.cancel}
        onRegenerate={regenerate}
        examCard={!ai.composeAgent}
        allMessages={ai.allMessages}
        onShowBranch={ai.showBranch}
        onEdit={(text, after) => {
          // A question asked again in compose would replace the exam; only an ask question has versions.
          if (ai.mode !== 'ask') {
            ai.setNotice('Chỉ sửa được câu hỏi ở chế độ Hỏi đáp.')
            return Promise.resolve(false)
          }
          return sendMessage(text, false, [], after)
        }}
      >
        <ChatActionsProvider value={chatActions}>{content}</ChatActionsProvider>
      </AssistantChatProvider>
    </ThemeProvider>
  )

  // The assistant in a sheet, on a screen too narrow for it beside the paper.
  const chatSheetOverlay = (
    <SheetOverlay isOpen={chatSheet} onOpenChange={setChatSheet}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-[min(380px,92vw)]! min-w-0! max-w-[92vw]! gap-0 border-l border-card-border bg-card-background p-0 sm:max-w-[92vw]!"
      >
        <SheetTitle className="sr-only">Trợ lý AI</SheetTitle>
        <ChatPanel
          {...chatPanelProps}
          onClose={() => setChatSheet(false)}
          onDockBottom={dockBottom}
          className="flex h-full w-full"
        />
      </SheetContent>
    </SheetOverlay>
  )

  if (viewingPaper) {
    const labelling = sourceActions.labelling
    return withChat(
      <PaperReadingWorkspace
        key={viewingPaper.id}
        source={viewingPaper}
        onBack={onBack}
        backHref={backHref}
        backLabel={backLabel}
        onNew={startNew}
        onClose={() => setViewingId(null)}
        account={account}
        renderTree={renderTree}
        chatOpen={chatOpen || chatSheet}
        onToggleChat={toggleChat}
        chatBeside={chatBeside}
        onCollapseChat={() => setChatOpen(false)}
        onReading={readingTurn.set}
        renderChat={({ onCollapse, className, style }) => (
          <ChatPanel
            {...chatPanelProps}
            card
            onCollapse={onCollapse}
            onDockBottom={dockBottom}
            style={style}
            className={className}
          />
        )}
        chatBar={
          chatBar ? (
            <ChatBar {...chatPanelProps} run={ai.runStore} onDockSide={dockSide} onHide={() => setChatOpen(false)} />
          ) : undefined
        }
        onLoadAgain={
          canImport && viewingPaper.status === 'FAILED' ? () => sourceActions.loadAgain(viewingPaper) : undefined
        }
        onLabel={
          canImport && viewingPaper.status === 'DONE' && viewingPaper.unlabelledCount > 0 && labelling?.ready !== false
            ? () => sourceActions.askLabelling(viewingPaper)
            : undefined
        }
        onSolve={
          canImport && viewingPaper.status === 'DONE' && (viewingPaper.unansweredCount ?? 0) > 0
            ? () => sourceActions.askSolving(viewingPaper)
            : undefined
        }
        onKeyApplied={canImport && viewingPaper.status === 'DONE' ? refreshPapers : undefined}
        labellingBlocker={labelling && !labelling.ready ? labelling.reason : null}
      >
        {sourceActions.dialogs}
        {chatSheetOverlay}
      </PaperReadingWorkspace>
    )
  }

  return withChat(
      <ExamDocContext.Provider value={docContext}>
      <div className="flex h-dvh w-full flex-col overflow-hidden bg-background-gray-secondary_alt_2 dark:bg-background-gray-secondary font-sans text-text-primary">
        <SheetQuoteBridge editor={editor} enabled={editable} onOpenChat={openChat} onError={showErrorToast} />
        <DocHeader
          title={ai.activeConversation?.title ?? ''}
          editable={Boolean(ai.activeConversation)}
          onTitleChange={(title) => {
            if (ai.activeConversation) void ai.renameConversation(ai.activeConversation.id, title)
          }}
          onBack={onBack}
          backHref={backHref}
          backLabel={backLabel}
          chatOpen={chatOpen || chatSheet}
          onToggleChat={toggleChat}
          outlineOpen={outlineOpen || outlineSheet}
          onToggleOutline={toggleOutline}
          onNew={startNew}
          onSave={canSave ? openSave : undefined}
          account={account}
          actions={
            <>
              {quizStatus && (
                <Status tone={quizStatus.tone} className="hidden md:inline-flex">
                  {quizStatus.label}
                </Status>
              )}
              {canSave && (
                <Button size="sm" onClick={openSave}>
                  Lưu
                </Button>
              )}
            </>
          }
        />

        <div ref={attachRow} className="flex min-h-0 min-w-0 flex-1">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="shrink-0 px-2 pb-1 sm:px-3">
              <DocToolbar />
            </div>

            <div className="relative flex min-h-0 min-w-0 flex-1">
              <ShowExamListButton listOpen={outlineOpen} onClick={toggleOutline} />
              {outlineOpen && (
                <>
                  {renderTree({
                    onCollapse: () => setOutlineOpen(false),
                    outline: composeOutline,
                    style: { width: widths.outline },
                    className: 'hidden shrink-0 border-r border-card-border bg-card-background xl:flex',
                  })}
                  <ResizeHandle
                    label="Kéo để đổi độ rộng danh sách đề"
                    value={widths.outline}
                    min={PANEL_LIMITS.outline.min}
                    max={max.outline}
                    defaultValue={PANEL_LIMITS.outline.default}
                    step={16}
                    direction={1}
                    homeEnd
                    onChange={(value, keep) => change('outline', value, keep)}
                    valueAt={(clientX) => {
                      const box = row.current?.getBoundingClientRect()
                      return box ? clientX - box.left - DIVIDER_WIDTH / 2 : null
                    }}
                    className="hidden w-1.5 shrink-0 xl:flex"
                  />
                </>
              )}

              <div className="relative flex min-h-0 min-w-0 flex-1">
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                {examDoc.mode === 'FREE' && !(examDoc.loadError && examDoc.loading) && <DocRuler scroller={sheetScroller} />}
                <main
                  ref={sheetScroller}
                  className="app-scroll relative min-h-0 min-w-0 flex-1 overflow-auto bg-background-gray-secondary [scrollbar-gutter:stable]"
                >
                  {waitingIds.length > 0 && !ai.draftLoading && !examDoc.loading && !examDoc.conflict && (
                    <ReviewQueueNotice
                      numbers={reviewQueue.waiting.map((fix) => quizItems().numberOf.get(fix.itemId) ?? fix.number)}
                      held={reviewQueue.held}
                      onShow={waitingShown === undefined ? undefined : () => openReview(waitingShown)}
                      onSend={reviewQueue.sendWaiting}
                    />
                  )}
                  {examDoc.mode === 'FREE' ? (
                    examDoc.loadError && examDoc.loading ? (
                      <div className="mx-auto max-w-[560px] px-4 py-10">
                        <Notice tone="danger">
                          {examDoc.loadError}
                          <Button size="sm" appearance="outline" onClick={examDoc.retryLoad}>
                            Thử lại
                          </Button>
                        </Notice>
                      </div>
                    ) : (
                      <>
                        {examDoc.conflict && (
                          <div className="sticky top-0 z-20 mx-auto max-w-[794px] px-4 pt-3 print:hidden">
                            <Notice tone="warning">
                              Đề này vừa được lưu ở nơi khác.
                              <Button size="sm" onClick={() => examDoc.resolveConflict('reload')}>
                                Tải bản mới nhất
                              </Button>
                              <Button size="sm" appearance="outline" onClick={() => examDoc.resolveConflict('keep')}>
                                Giữ bản của tôi
                              </Button>
                            </Notice>
                          </div>
                        )}
                        <DocSheet stickyRuler={false} />
                      </>
                    )
                  ) : (
                  <div className="mx-auto w-full max-w-[794px] px-3 py-5 sm:px-6 sm:py-8">
                    {ai.draftLoading ? (
                      <PaperSkeleton />
                    ) : (
                      <ExamPaper
                        paper={ai.paper}
                        numberOf={numberOf}
                        editingId={editingId}
                        focusedId={focusedId}
                        onStartEdit={setEditingId}
                        onStopEdit={() => setEditingId(null)}
                        onSave={(id, patch) => {
                          void ai.updateQuestion(id, patch).then(() => setEditingId(null))
                        }}
                        onDelete={(id) => {
                          void ai.deleteItem(id)
                          if (editingId === id) setEditingId(null)
                        }}
                        onKeep={(id, kept) => void ai.toggleKeep(id, kept)}
                        onMove={(sourceId, targetId) => void ai.moveItem(sourceId, targetId)}
                        onAdd={(partId) => void addQuestion(partId)}
                        bank={bankAllowed ? {
                          saved: (id) => Boolean(bank.savedQuestionId(id)),
                          canSave: bank.canSave,
                          saving: bank.isSaving,
                          onSave: (id) => void saveOneToBank(id),
                        } : undefined}
                      />
                    )}
                  </div>
                  )}
                  <SheetWriting
                    editor={editor}
                    run={ai.runStore}
                    scroller={reviewFlag ? noScroller : sheetScroller}
                    following={ai.running && examDoc.mode === 'FREE'}
                    raised={chatBar}
                  />
                </main>
                </div>
                {chatBar && (
                  <ChatBar
                    {...chatPanelProps}
                    run={ai.runStore}
                    onDockSide={dockSide}
                    onHide={() => setChatOpen(false)}
                  />
                )}
              </div>
            </div>
          </div>
          {chatBeside && (
            <>
              <ResizeHandle
                label="Kéo để đổi độ rộng trợ lý AI"
                value={widths.chat}
                min={PANEL_LIMITS.chat.min}
                max={max.chat}
                defaultValue={PANEL_LIMITS.chat.default}
                step={16}
                direction={-1}
                homeEnd
                onChange={(value, keep) => change('chat', value, keep)}
                valueAt={(clientX) => {
                  const box = row.current?.getBoundingClientRect()
                  return box ? box.right - clientX - DIVIDER_WIDTH / 2 : null
                }}
                className="hidden w-1.5 shrink-0 lg:flex"
              />
              <ChatPanel
                {...chatPanelProps}
                card
                onCollapse={() => setChatOpen(false)}
                onDockBottom={dockBottom}
                style={{ width: widths.chat }}
                className="hidden shrink-0 lg:flex"
              />
            </>
          )}
        </div>


        {saveDialog && ai.activeId && (
          <SaveExamDialog
            conversationId={ai.activeId}
            title={ai.activeConversation?.title ?? ''}
            itemIds={saveDialog.items}
            questions={writtenQuestions}
            numberOf={saveDialog.numberOf}
            bank={bankAllowed ? bank : null}
            canMakeQuiz={quizAccess.canWrite}
            role={quizAccess.role}
            onClose={() => setSaveDialog(null)}
            onReview={openReview}
            onSaved={(as, opened) => {
              if (ai.activeId) void ai.markPublished(ai.activeId, as, opened ? 'PUBLISHED' : 'DRAFT')
            }}
          />
        )}

        {review && (
          <ExamQuestionReviewDialog
            review={review}
            questions={writtenQuestions}
            fixOf={reviewQueue.fixOf}
            patternPickerOf={patternPickerOf}
            onClose={() => setReview(null)}
            onApprove={approveFix}
            onSave={canSave ? () => {
              setReview(null)
              openSave()
            } : undefined}
          />
        )}

        {reviewFlag && (() => {
          const question = writtenQuestions.find((item) => item.id === reviewFlag.id)
          if (!question) return null
          const number = quizItems().numberOf.get(question.id) ?? numberOf.get(question.id) ?? 0
          return (
            <ReviewFlagPopover
              anchor={reviewFlag.anchor}
              number={number}
              reasons={question.reasons}
              patternPicker={patternPickerOf(question, number)}
              fix={reviewQueue.fixOf(question.id)}
              onClose={() => setReviewFlag(null)}
              onApprove={(note) => approveFix(question, number, note)}
            />
          )
        })()}

        {chatSheetOverlay}

        <SheetOverlay isOpen={outlineSheet} onOpenChange={setOutlineSheet}>
          <SheetContent
            side="left"
            showCloseButton={false}
            className="w-[min(280px,85vw)]! min-w-0! max-w-[85vw]! gap-0 border-r border-card-border bg-card-background p-0 sm:max-w-[85vw]!"
          >
            <SheetTitle className="sr-only">Đề của tôi</SheetTitle>
            {renderTree({
              onClose: () => setOutlineSheet(false),
              outline: composeOutline,
              className: 'flex h-full w-full',
            })}
          </SheetContent>
        </SheetOverlay>

        {formula && (
          <FormulaDialog
            initial={formula.initial}
            onClose={() => setFormula(null)}
            onSave={(value) => {
              // The document may have changed under the dialog: edit in place only if a formula is still there.
              if (formula.pos !== null && editor?.state.doc.nodeAt(formula.pos)?.type.name === 'math') {
                editor.chain().focus().updateMath(formula.pos, value).run()
              } else {
                editor?.chain().focus().insertMath(value).run()
              }
              setFormula(null)
            }}
            onDelete={
              formula.pos === null
                ? undefined
                : () => {
                    const pos = formula.pos as number
                    if (editor?.state.doc.nodeAt(pos)?.type.name === 'math') {
                      editor.chain().focus().deleteRange({ from: pos, to: pos + 1 }).run()
                    }
                    setFormula(null)
                  }
            }
          />
        )}

        {pendingReplace && (
          <ConfirmDialog
            title="Soạn đề mới thay đề hiện tại?"
            description={`${pendingReplace.total} câu hiện có sẽ bị thay, kể cả ${pendingReplace.kept} câu đã giữ. Muốn sửa một câu, nhắn "Sửa câu 2 …".`}
            cancelLabel="Huỷ"
            confirmLabel="Thay đề"
            variant="danger"
            onCancel={() => setPendingReplace(null)}
            onConfirm={replaceExam}
          />
        )}

        {ai.confirmRequest?.action === 'mock' && replaceTotal > 0 && (
          <ConfirmDialog
            title={`Soạn đề mô phỏng theo ${ai.confirmRequest.name}?`}
            description={`${replaceTotal} câu hiện có sẽ bị thay, kể cả ${ai.paper.questions.filter((question) => question.kept).length} câu đã giữ.`}
            cancelLabel="Giữ đề"
            confirmLabel="Thay đề"
            variant="danger"
            onCancel={ai.dismissConfirm}
            onConfirm={() => {
              if (composeAsk) beginExam(composeAsk)
            }}
          />
        )}

        {ai.confirmRequest?.action === 'compose' && replaceTotal > 0 && (
          <ConfirmDialog
            title="Soạn đề mới thay đề hiện tại?"
            description={`${replaceTotal} câu hiện có sẽ bị thay, kể cả ${ai.paper.questions.filter((question) => question.kept).length} câu đã giữ.`}
            cancelLabel="Giữ đề"
            confirmLabel="Thay đề"
            variant="danger"
            onCancel={ai.dismissConfirm}
            onConfirm={() => {
              if (composeAsk?.content) beginExam(composeAsk)
            }}
          />
        )}

        {ai.confirmRequest?.action === 'remove' && (
          <ConfirmDialog
            title={`Bỏ ${ai.confirmRequest.numbers.length} câu khỏi đề?`}
            description={`Câu ${ai.confirmRequest.numbers.join(', ')} sẽ bị bỏ, các câu sau được đánh số lại.`}
            cancelLabel="Giữ nguyên"
            confirmLabel="Bỏ câu"
            variant="danger"
            onCancel={ai.dismissConfirm}
            onConfirm={() => {
              const request = ai.confirmRequest
              ai.dismissConfirm()
              if (request?.action === 'remove' && editor && examDoc.mode === 'FREE' && applySheetEdit(editor, request, draftPlaces)) rewriteKey()
            }}
          />
        )}

        {pendingDelete && (
          <ConfirmDialog
            title="Xoá cuộc trò chuyện"
            description={`Xoá "${pendingDelete.title}" cùng toàn bộ đề nháp của cuộc trò chuyện này?`}
            cancelLabel="Huỷ"
            confirmLabel="Xoá"
            variant="danger"
            onCancel={() => setPendingDelete(null)}
            onConfirm={() => {
              const id = pendingDelete.id
              setPendingDelete(null)
              reviewQueue.forget(id)
              void ai.deleteConversation(id)
            }}
          />
        )}
      </div>
      </ExamDocContext.Provider>
  )
}

function PaperSkeleton() {
  return (
    <div aria-hidden className="quiz-paper min-h-[420px] border border-card-border">
      <Skeleton className="mx-auto mt-2 h-5 w-1/2" />
      <Skeleton className="mx-auto mt-3 h-3 w-1/3" />
      <div className="mt-8 space-y-6">
        {[0, 1, 2].map((index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  )
}
