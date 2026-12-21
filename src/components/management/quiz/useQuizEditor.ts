import { useCallback, useRef, useState } from 'react'
import { ApiError } from '../../../lib/api'
import { isCourseQuizType } from '../../../lib/quiz-types'
import { useQuizAccess } from '../../../hooks/useQuizAccess'
import { AmbiguousTeacherQuestionSaveError, getTeacherQuiz, publishTeacherQuiz, updateTeacherQuiz, type TeacherQuizEditor } from '../../../services/teacherQuizService'
import { arrayMove } from '../crud/use-drag-reorder'
import type { DraftQuestion, DraftSection } from './exam-draft'
import { useEditorLayout } from './editor-layout'
import { examSavePayload, isExamLocked, validateExam, withKindDefaults, type AssessmentType, type ExamSettings } from './exam-settings'
import { describePublishProblems } from './publish-problems'
import { isAnswerable } from '../../../lib/quiz-answers'
import { quizPublishConfirmation } from './quiz-publish-confirmation'
import { createDraftQuestion, createDraftSection, createUnassignedSection, quizEditorSections, recoverQuizDraft, sectionStructureIsSupported } from './quiz-editor-draft'
import { courseQuizFieldErrors, quizEditorSettingsOf, quizEditorUpdatePayload } from './quiz-editor-settings'
import { quizQuestionProblem } from './quiz-editor-validation'
import { formatApiError, mapTeacherQuizValidationErrors, type QuizFieldError } from './quiz-form-errors'
import { saveQuizQuestions } from './save-quiz-questions'

function editorBaseline(snapshot: TeacherQuizEditor) {
  const settings = quizEditorSettingsOf(snapshot.quiz)
  const sections = quizEditorSections(snapshot)
  return {
    snapshot,
    settings,
    sections,
    signature: JSON.stringify({ settings, sections }),
    structureReadOnly: !sectionStructureIsSupported(snapshot, sections),
  }
}

export function useQuizEditor(initial: TeacherQuizEditor, onSaved: (message: string) => void, refreshBlocked: boolean) {
  const access = useQuizAccess()
  const [original, setOriginal] = useState(initial)
  const [baseline, setBaseline] = useState(() => editorBaseline(initial))
  const [loadedFrom, setLoadedFrom] = useState(initial)
  // Saves the quiz's sheet (see QuizDocSheet), when its questions are written on it; resolves to the quiz as saved.
  const sheetFlush = useRef<(() => Promise<TeacherQuizEditor | null>) | null>(null)
  const attachSheet = useCallback((flush: (() => Promise<TeacherQuizEditor | null>) | null) => {
    sheetFlush.current = flush
  }, [])
  const quiz = original.quiz
  const courseQuiz = isCourseQuizType(quiz.type)
  const [settings, setSettings] = useState(baseline.settings)
  const [sections, setSections] = useState(baseline.sections)
  const [selectedId, setSelectedId] = useState<string | null>(() => courseQuiz && initial.questions.length === 0
    ? sections[0]?.questions[0]?.clientId ?? null : null)
  const [focusQuestion, setFocusQuestion] = useState(courseQuiz && initial.questions.length === 0)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [layout] = useEditorLayout()
  // As in the AI exam workspace, the assistant rests beside the sheet of a draft on a wide screen: a question or the
  // settings take its place while they are open, and it comes back when they close, until the author closes it.
  // It rests only where it sits beside the sheet: over a lesson or chapter quiz kept in the console it would cover the page.
  const besideSheet = !courseQuiz || layout === 'workspace'
  const [chatResting, setChatResting] = useState(() => access.canWrite && initial.quiz.status === 'DRAFT' && !isExamLocked(initial.quiz)
    && window.matchMedia('(min-width: 1280px)').matches && besideSheet)
  const [chatOpen, setChatOpen] = useState(chatResting && selectedId === null)
  const [chatMounted, setChatMounted] = useState(chatResting)
  const [restedBeside, setRestedBeside] = useState(besideSheet)
  if (restedBeside !== besideSheet) {
    setRestedBeside(besideSheet)
    // Moved into the console while the editor is open: the assistant stops resting, as it would now cover the page.
    if (!besideSheet) {
      setChatOpen(false)
      setChatResting(false)
    }
  }
  const [error, setError] = useState('')
  const [saving, setBusy] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<QuizFieldError, string>>>({})
  const [ambiguousQuestionSave, setAmbiguousQuestionSave] = useState(false)
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false)
  // Which kind of exam it is; a draft nobody sat can still become the other kind, from its settings.
  const savedKind: AssessmentType = initial.quiz.type === 'EXAM' ? 'EXAM' : 'PLACEMENT'
  const [kind, setKind] = useState(savedKind)
  const [heldForSavedKind, setHeldForSavedKind] = useState<Pick<ExamSettings, 'practiceAllowed' | 'duration'> | null>(null)
  // Append only reloads a clean form, so the new snapshot is also the new baseline.
  if (loadedFrom !== initial) {
    setLoadedFrom(initial)
    const next = editorBaseline(initial)
    setBaseline(next)
    setOriginal(initial)
    setSettings(next.settings)
    setSections(next.sections)
    setKind(savedKind)
    setHeldForSavedKind(null)
  }
  const busy = saving || refreshBlocked
  const { structureReadOnly } = baseline
  const hasUnsavedChanges = JSON.stringify({ settings, sections }) !== baseline.signature || (!courseQuiz && kind !== savedKind)
  const settingsLocked = isExamLocked(quiz)
  const published = quiz.status !== 'DRAFT'
  const canEditContent = access.canWrite && !settingsLocked && !published && !ambiguousQuestionSave
  const canEditQuestions = canEditContent && !structureReadOnly
  const numbered = sections.flatMap((section) => section.questions.map((question) => ({ section, question })))
  const appendBlockedReason = published || settingsLocked ? 'Chỉ nhập vào bản nháp chưa có lượt làm.'
    : ambiguousQuestionSave ? 'Tải lại bài để xác nhận kết quả lưu trước khi nhập.'
      : hasUnsavedChanges ? 'Lưu thay đổi rồi mở lại bài trước khi nhập file.' : ''
  const importBlockedReason = appendBlockedReason || (structureReadOnly ? 'Cấu trúc bài này đang ở chế độ chỉ xem.' : '')

  function selectPaperItem(id: string, focus = false) {
    setSettingsOpen(false)
    setChatOpen(false)
    setSelectedId(id)
    setFocusQuestion(focus)
  }

  /** The settings open in a dialog over the editor: the question or the assistant beside the sheet stays as it is. */
  function showSettings(open: boolean) {
    setSettingsOpen(open)
  }

  function toggleChat() {
    if (!chatOpen) {
      setSelectedId(null)
      setSettingsOpen(false)
      setChatMounted(true)
    }
    setChatOpen(!chatOpen)
    setChatResting(!chatOpen)
  }

  /** Closes the question beside the sheet; the assistant returns if it was resting there. */
  function closePanel() {
    setSelectedId(null)
    if (chatResting && canEditContent) setChatOpen(true)
  }

  function closeChat() {
    setChatOpen(false)
    setChatResting(false)
  }

  function updateSettings<K extends keyof ExamSettings>(key: K, value: ExamSettings[K]) {
    setSettings((current) => ({ ...current, [key]: value }))
    const field = key === 'maxAttempts' ? 'attempts' : key === 'passingPercentage' ? 'passing' : key
    if (field === 'title' || field === 'duration' || field === 'attempts' || field === 'passing') {
      setFieldErrors((current) => ({ ...current, [field]: undefined }))
      if (courseQuiz) setError('')
    }
  }

  const updateSection = (clientId: string, update: Partial<DraftSection>) => {
    setSections((items) => items.map((section) => section.clientId === clientId ? { ...section, ...update } : section))
  }

  const updateQuestion = (sectionId: string, clientId: string, update: Partial<DraftQuestion>) => {
    setSections((items) => items.map((section) => section.clientId !== sectionId ? section : ({
      ...section,
      questions: section.questions.map((question) => question.clientId === clientId ? { ...question, ...update } : question),
    })))
  }

  const addSection = () => {
    const unassigned = sections.find((section) => section.unassigned)
    const next = sections.filter((section) => !section.unassigned)
    const created = createDraftSection('Phần ' + (next.length + 1))
    next.push(created)
    if (unassigned) next.push(unassigned)
    setSections(next)
    selectPaperItem(created.clientId)
  }

  const addQuestion = (sectionId: string) => {
    const created = createDraftQuestion()
    setSections((items) => items.map((section) => section.clientId === sectionId ? { ...section, questions: [...section.questions, created] } : section))
    selectPaperItem(created.clientId, courseQuiz)
  }

  const deleteQuestion = (sectionId: string, clientId: string) => {
    const index = numbered.findIndex((entry) => entry.question.clientId === clientId)
    const neighbour = numbered[index + 1] ?? numbered[index - 1]
    setSections((items) => items.map((section) => section.clientId === sectionId
      ? { ...section, questions: section.questions.filter((question) => question.clientId !== clientId) }
      : section))
    selectPaperItem(neighbour ? neighbour.question.clientId : sectionId)
  }

  const moveSection = (clientId: string, direction: -1 | 1) => {
    setSections((items) => {
      const index = items.findIndex((section) => section.clientId === clientId)
      const nextIndex = index + direction
      if (index < 0 || nextIndex < 0 || nextIndex >= items.length || items[nextIndex]?.unassigned) return items
      const next = [...items]
      ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
      return next
    })
  }

  const removeSection = (section: DraftSection) => {
    setSections((items) => {
      const remaining = items.filter((item) => item.clientId !== section.clientId)
      if (section.questions.length === 0) return remaining
      const currentUnassigned = remaining.find((item) => item.unassigned)
      const questions = [...(currentUnassigned?.questions ?? []), ...section.questions]
      const withoutUnassigned = remaining.filter((item) => !item.unassigned)
      return [...withoutUnassigned, createUnassignedSection(questions, withoutUnassigned.length === 0)]
    })
  }

  const moveQuestion = (sectionId: string, clientId: string, direction: -1 | 1) => {
    if (!access.canWrite || !canEditQuestions || busy) return
    setSections((items) => items.map((section) => {
      if (section.clientId !== sectionId) return section
      const index = section.questions.findIndex((question) => question.clientId === clientId)
      const nextIndex = index + direction
      if (index < 0 || nextIndex < 0 || nextIndex >= section.questions.length) return section
      const next = [...section.questions]
      ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
      return { ...section, questions: next }
    }))
  }

  function reorderQuestion(fromId: string, toId: string) {
    if (!canEditQuestions || busy) return
    setSections((items) => items.map((section) => {
      const byId = new Map(section.questions.map((question) => [question.clientId, question]))
      if (!byId.has(fromId) || !byId.has(toId)) return section
      const order = arrayMove([...byId.keys()], fromId, toId)
      return { ...section, questions: order.map((id) => byId.get(id)) }
    }))
  }

  function shiftQuestion(id: string, direction: -1 | 1) {
    const entry = numbered.find(({ question }) => question.clientId === id)
    if (entry) moveQuestion(entry.section.clientId, id, direction)
  }

  /**
   * The sheet saved its questions: they are the quiz's now, for the question list, the checks before publishing and the
   * assistant. What is typed in the settings stays as it is.
   */
  function adoptSaved(saved: TeacherQuizEditor) {
    const next = editorBaseline(saved)
    setOriginal(saved)
    setBaseline((current) => ({ ...next, settings: current.settings, signature: JSON.stringify({ settings: current.settings, sections: next.sections }) }))
    setSections(next.sections)
  }

  function validateSave(publish: boolean, current = sections, saved = original): boolean {
    const settingsErrors = courseQuiz ? courseQuizFieldErrors(settings, quiz) : {}
    const settingsError = courseQuiz
      ? Object.values(settingsErrors)[0]
      : validateExam(settings, kind, quiz)
    if (settingsError) {
      setFieldErrors(settingsErrors)
      setError(courseQuiz ? 'Vui lòng kiểm tra các trường được đánh dấu.' : settingsError)
      showSettings(true)
      return false
    }

    if (canEditContent) {
      const problem = quizQuestionProblem(current, saved, { publish, courseQuiz, fixedStructure: structureReadOnly })
      if (problem.message) {
        setFieldErrors({})
        setError(problem.message)
        if (problem.questionId) selectPaperItem(problem.questionId)
        return false
      }
    }

    return true
  }

  /** Saves the form and, with `publish`, sends the quiz out. */
  async function save(publish: boolean) {
    if (!access.canWrite || busy || published || ambiguousQuestionSave || (publish && settingsLocked)) return
    // Written on the sheet, the questions are saved with it: what is still typed but unsaved goes first.
    let fromSheet: TeacherQuizEditor | null = null
    if (canEditContent && sheetFlush.current) {
      setBusy(true)
      try {
        fromSheet = await sheetFlush.current()
      } finally {
        setBusy(false)
      }
      if (!fromSheet) {
        setError('Trang đề chưa lưu được. Xem thông báo dưới trang giấy rồi thử lại.')
        return
      }
    }
    if (!(fromSheet ? validateSave(publish, editorBaseline(fromSheet).sections, fromSheet) : validateSave(publish))) return

    setBusy(true)
    setError('')
    setFieldErrors({})
    const before = original
    try {
      await updateTeacherQuiz(quiz.id, courseQuiz ? quizEditorUpdatePayload(settings, quiz.type, settingsLocked)
        : settingsLocked ? { title: settings.title.trim(), description: settings.description.trim() } : examSavePayload(settings, kind, quiz))
      if (canEditContent && !fromSheet) await saveQuizQuestions(before, sections, canEditQuestions, setSections)
      if (publish) await publishTeacherQuiz(quiz.id)
      setOriginal(await getTeacherQuiz(quiz.id))
      const label = courseQuiz ? 'quiz' : kind === 'PLACEMENT' ? 'đề đánh giá đầu vào' : 'đề thi thử'
      onSaved(publish ? `Đã lưu và xuất bản ${label}.` : `Đã lưu thay đổi ${label}.`)
    } catch (saveError) {
      if (saveError instanceof AmbiguousTeacherQuestionSaveError) {
        setAmbiguousQuestionSave(true)
        return
      }
      let message = formatApiError(saveError)
      if (courseQuiz && saveError instanceof ApiError) {
        const validation = mapTeacherQuizValidationErrors(saveError.errors ?? {})
        setFieldErrors(validation.fields)
        if (validation.fields.title || validation.fields.duration || validation.fields.attempts || validation.fields.passing) showSettings(true)
      }
      try {
        const refreshed = await getTeacherQuiz(quiz.id)
        setOriginal(refreshed)
        setSections((draftSections) => recoverQuizDraft(draftSections, before, refreshed))
        const blockers = refreshed.quiz.publishProblems?.filter(Boolean) ?? []
        if (publish && saveError instanceof ApiError && saveError.status === 409 && blockers.length > 0) {
          message = `Chưa thể xuất bản: ${describePublishProblems(blockers)}. Hoàn thiện nội dung trong bài rồi thử lại.`
        }
      } catch {
        // Keep the form available if refreshing the saved state also fails.
      }
      setError(message)
    } finally {
      setBusy(false)
    }
  }

  // A copy sent to another kind or course is published as a quiz of its own, so it replaces nothing.
  const targetChanged = !courseQuiz && (kind !== savedKind || (Boolean(settings.courseId) && settings.courseId !== quiz.courseId))
  const publishConfirmation = targetChanged ? null : quizPublishConfirmation(quiz)

  // A placement test is analysed by area, so publishing it shows how many questions each area has.
  const placementPublish = !courseQuiz && kind === 'PLACEMENT'

  /** The sheet's unsaved words go to the server; false when that failed. */
  async function flushSheet() {
    return sheetFlush.current ? (await sheetFlush.current()) !== null : true
  }

  /** Publishing stops to ask when the quiz takes the place of one learners are using, or is a placement test. */
  function requestPublish() {
    if (!access.canWrite || busy || published || ambiguousQuestionSave || settingsLocked) return
    // Written on the sheet, the checks run in save, once the sheet is saved.
    if (!sheetFlush.current && !validateSave(true)) return
    const unanswerable = !courseQuiz && kind === 'PLACEMENT' ? numbered.find(({ question }) => !isAnswerable(question.questionType)) : undefined
    if (unanswerable) {
      setError('Đề đánh giá đầu vào chưa nhận câu tự luận hay trả lời ngắn. Đổi loại câu hỏi, hoặc đổi loại đề thành thi thử trong Thiết lập.')
      selectPaperItem(unanswerable.question.clientId)
      return
    }
    if (publishConfirmation || placementPublish) {
      setError('')
      setPublishConfirmOpen(true)
      return
    }
    void save(true)
  }

  async function confirmPublish() {
    try {
      await save(true)
    } finally {
      setPublishConfirmOpen(false)
    }
  }

  function updateKind(next: AssessmentType) {
    if (next === kind) return
    setKind(next)
    const defaults = withKindDefaults(settings, next)
    if (next !== savedKind) {
      setHeldForSavedKind({ practiceAllowed: settings.practiceAllowed, duration: settings.duration })
      setSettings(defaults)
      return
    }
    // Back on the saved kind, what picking the other kind changed returns to what the form held before.
    const held = heldForSavedKind ?? baseline.settings
    setSettings({
      ...defaults,
      practiceAllowed: held.practiceAllowed,
      duration: defaults.duration === settings.duration ? settings.duration : held.duration,
    })
  }

  function cancelPublish() {
    if (!busy) setPublishConfirmOpen(false)
  }

  return {
    quiz, courseQuiz, kind, updateKind, settings, sections, numbered, selectedId, setSelectedId, focusQuestion, settingsOpen, showSettings,
    chatOpen, chatMounted, closeChat, closePanel, toggleChat, error, busy, setBusy, fieldErrors, ambiguousQuestionSave,
    settingsLocked, published, canEditContent, canEditQuestions, hasUnsavedChanges, importBlockedReason,
    publishConfirmation, placementPublish, flushSheet, publishConfirmOpen, requestPublish, confirmPublish, cancelPublish,
    selectPaperItem, updateSettings, updateSection, updateQuestion, addSection, addQuestion, deleteQuestion,
    moveSection, removeSection, moveQuestion, reorderQuestion, shiftQuestion, save, adoptSaved, attachSheet,
  }
}
