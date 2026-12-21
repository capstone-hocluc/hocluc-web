import { useCallback, useEffect, useRef, useState } from 'react'
import type { Editor, JSONContent } from '@tiptap/react'
import { ApiError } from '../../../../lib/api'
import { getErrorMessage } from '../../../../lib/errors'
import { getQuizSheet, saveQuizSheet, type TeacherQuizEditor, type TeacherQuizSection } from '../../../../services/teacherQuizService'
import type { ExamPaper } from '../../ai-assistant/exam-format'
import { keyParts, removeAnswerKey, replaceAnswerKey } from '../../exam-doc/answer-key'
import { bracketFormulas, markTags } from '../../exam-doc/draft-to-doc'
import type { SaveState } from '../../exam-doc/exam-doc-context'
import { examDocJSON } from '../../exam-doc/exam-tags'
import { LOOSE_PART, paperQuestion } from '../paper/quiz-to-paper'
import { insertMissingQuestions, quizSheetSeed, reconcileSheet } from './quiz-sheet-doc'
import { readQuizSheet, type ReadSheet, type SheetProblem, type SheetRetag } from './read-quiz-sheet'

/** How long typing rests before the sheet is saved. */
const SAVE_DELAY_MS = 1200
const RETRY_MS = 5000
const TAGS = ['examItem', 'examGroup', 'examPart'] as const

const docJson = (editor: Editor) => JSON.stringify(examDocJSON(editor))

/** Writes tags onto the sheet as the save needs them; not an edit (Ctrl+Z leaves them). */
function retag(editor: Editor, retags: SheetRetag[]) {
  if (retags.length === 0) return
  const tr = editor.state.tr
  for (const { pos, attr, value } of retags) {
    const node = tr.doc.nodeAt(pos)
    if (node) tr.setNodeMarkup(pos, undefined, { ...node.attrs, [attr]: value })
  }
  editor.view.dispatch(tr.setMeta('addToHistory', false))
}

/** The sections in the order a save lists them: each section, then its sub-sections. */
function flatSections(sections: TeacherQuizSection[]) {
  const bySequence = (a: TeacherQuizSection, b: TeacherQuizSection) => a.sequence - b.sequence
  return [...sections].sort(bySequence).flatMap((section) => [section, ...[...section.children].sort(bySequence)])
}

/** The keys of new questions, passages and parts become the ids the save gave them, wherever they are on the sheet now. */
function renameKeys(editor: Editor, names: ReadonlyMap<string, string>) {
  if (names.size === 0) return
  const tr = editor.state.tr
  editor.state.doc.forEach((node, pos) => {
    const attrs: Record<string, unknown> = {}
    for (const tag of TAGS) {
      const value = node.attrs[tag]
      if (typeof value === 'string' && names.has(value)) attrs[tag] = names.get(value)
    }
    if (Object.keys(attrs).length > 0) tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs })
  })
  if (tr.docChanged) editor.view.dispatch(tr.setMeta('addToHistory', false))
}

/**
 * BẢNG ĐÁP ÁN after the end line, written from the options marked right, and HƯỚNG DẪN GIẢI with each question's
 * solution when `guide` (by default, when the sheet has it already). `explanations`: solutions not saved yet, by the
 * question's tag.
 */
function writeAnswerKey(
  editor: Editor,
  read: ReadSheet,
  saved: TeacherQuizEditor,
  explanations: ReadonlyMap<string, string>,
  guide = keyParts(editor.state.doc).guide,
) {
  const choice = read.questions.filter((question) => question.options.length >= 2)
  const paper: ExamPaper = {
    id: saved.quiz.id,
    title: saved.quiz.title,
    durationMinutes: saved.quiz.durationMinutes ?? null,
    examFormat: saved.quiz.type,
    parts: [...read.partTitles].map(([id, title]) => ({ id, title, code: null, parentTitle: null, firstNumber: null, targetCount: null })),
    groups: [],
    questions: choice.map((question) => paperQuestion({
      id: question.ref,
      groupId: null,
      sequence: question.number,
      questionText: '',
      options: question.options.map((option, index) => ({ id: `${question.ref}-${index}`, sequence: index, ...option })),
      explanation: explanations.get(question.ref) ?? question.saved?.explanation ?? null,
      imageUrl: null,
      needsReview: false,
      reviewNote: null,
    }, question.part ?? LOOSE_PART, question.number)),
  }
  replaceAnswerKey(editor, paper, 'short', { table: true, guide })
}

interface Loaded {
  content: JSONContent
  /** The sheet as read differs from what the server holds (a first sheet, or one made to agree with the quiz). */
  unsaved: boolean
}

/**
 * The quiz's sheet: read once, then saved by itself a moment after each change, with the questions, passages and parts
 * it holds (one request, one transaction). Saves never overlap; a change made during one is saved after it. A save
 * refused because the sheet was saved elsewhere stops saving until the page is reloaded.
 */
export function useQuizSheet(quizId: string, saved: TeacherQuizEditor, onSaved: (editor: TeacherQuizEditor) => void) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [loadError, setLoadError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)
  const [state, setState] = useState<SaveState>('saved')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [problems, setProblems] = useState<SheetProblem[]>([])

  const editorRef = useRef<Editor | null>(null)
  const version = useRef(0)
  const latest = useRef(saved)
  const ownSaves = useRef(new WeakSet<TeacherQuizEditor>())
  const serverJson = useRef('')
  const timer = useRef<number | null>(null)
  const running = useRef(false)
  const again = useRef(false)
  const stopped = useRef(false)
  // Set while the save writes on the sheet itself (tags, the answer key): those changes are not the author's.
  const quiet = useRef(false)
  // The save that runs again (after a failure, or for what was typed during one) is the latest one.
  const saveAgain = useRef<() => void>(() => undefined)
  // Held while the assistant's questions are added to the quiz and not yet on the sheet: a save then would delete them.
  const held = useRef(0)
  // Solutions of questions the assistant rewrote on the sheet, by the question's tag, sent with its next save.
  const explanations = useRef(new Map<string, string>())
  const savedHandler = useRef(onSaved)
  useEffect(() => {
    savedHandler.current = onSaved
  })

  useEffect(() => {
    let live = true
    getQuizSheet(quizId).then((sheet) => {
      if (!live) return
      version.current = sheet.version
      const stored = sheet.content ? bracketFormulas(markTags(sheet.content as JSONContent)) : null
      const content = stored ? reconcileSheet(stored, latest.current) : quizSheetSeed(latest.current)
      setLoadError('')
      setLoaded({ content, unsaved: !stored || JSON.stringify(content) !== JSON.stringify(sheet.content) })
    }).catch((error: unknown) => {
      if (live) setLoadError(getErrorMessage(error) || 'Không tải được trang đề.')
    })
    return () => {
      live = false
    }
  }, [quizId, reloadCount])

  const save = useCallback(async () => {
    const editor = editorRef.current
    if (!editor || editor.isDestroyed || stopped.current) return
    // Saved once the hold ends (see `release`).
    if (running.current || held.current > 0) {
      again.current = true
      return
    }
    running.current = true
    try {
      let read = readQuizSheet(editor.state.doc, latest.current)
      quiet.current = true
      try {
        if (read.retags.length > 0) {
          retag(editor, read.retags)
          read = readQuizSheet(editor.state.doc, latest.current)
        }
        writeAnswerKey(editor, read, latest.current, explanations.current)
      } finally {
        quiet.current = false
      }
      const sent = docJson(editor)
      setProblems(read.problems)
      setState('saving')
      const explained = new Map(explanations.current)
      const questions = read.request.questions.map((entry) => {
        const explanation = explained.get(entry.id ?? entry.key ?? '')
        return explanation !== undefined && entry.question ? { ...entry, question: { ...entry.question, explanation } } : entry
      })
      const result = await saveQuizSheet(quizId, { version: version.current, content: JSON.parse(sent), ...read.request, questions })
      for (const [ref, explanation] of explained) {
        if (explanations.current.get(ref) === explanation) explanations.current.delete(ref)
      }
      if (!result.editor) throw new Error('Không lưu được trang đề.')
      version.current = result.version
      latest.current = result.editor
      ownSaves.current.add(result.editor)
      const names = new Map(Object.entries(result.ids))
      const sections = flatSections(result.editor.sections)
      if (sections.length === read.sectionRefs.length) {
        read.sectionRefs.forEach((ref, index) => {
          if (ref.startsWith('new-')) names.set(ref, sections[index].id)
        })
      }
      if (!editor.isDestroyed) {
        const typedSince = docJson(editor) !== sent
        quiet.current = true
        try {
          renameKeys(editor, names)
        } finally {
          quiet.current = false
        }
        serverJson.current = typedSince ? '' : docJson(editor)
        setState(typedSince ? 'unsaved' : 'saved')
        if (typedSince) again.current = true
      }
      setSaveError(null)
      savedHandler.current(result.editor)
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        stopped.current = true
        setState('conflict')
        setSaveError('Đề vừa được lưu ở nơi khác. Tải lại trang để xem bản mới nhất.')
      } else {
        setState('error')
        setSaveError(getErrorMessage(error) || 'Không lưu được trang đề.')
        if (timer.current !== null) window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => saveAgain.current(), RETRY_MS)
      }
    } finally {
      running.current = false
    }
    if (again.current && !stopped.current && held.current === 0) {
      again.current = false
      saveAgain.current()
    }
  }, [quizId])
  useEffect(() => {
    saveAgain.current = () => void save()
  }, [save])

  const schedule = useCallback((delay = SAVE_DELAY_MS) => {
    if (stopped.current) return
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      timer.current = null
      void save()
    }, delay)
  }, [save])

  /** The editor of the loaded sheet; a first sheet, or one made to agree with the quiz, is saved at once. */
  const attach = useCallback((editor: Editor | null) => {
    editorRef.current = editor
    if (!editor || !loaded) return
    serverJson.current = loaded.unsaved ? '' : docJson(editor)
    if (loaded.unsaved) schedule(0)
  }, [loaded, schedule])

  const onChange = useCallback(() => {
    const editor = editorRef.current
    if (!editor || stopped.current || quiet.current || docJson(editor) === serverJson.current) return
    setState((current) => (current === 'saving' ? current : 'unsaved'))
    schedule()
  }, [schedule])

  /** Saves now what is not saved yet (before publishing, say); resolves to the quiz as saved, or null if it could not be. */
  const flush = useCallback(async (): Promise<TeacherQuizEditor | null> => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
    const editor = editorRef.current
    if (!editor || editor.isDestroyed) return null
    for (let round = 0; round < 3 && !stopped.current; round++) {
      while (running.current || held.current > 0) await new Promise((resolve) => window.setTimeout(resolve, 100))
      if (docJson(editor) === serverJson.current) return latest.current
      await save()
    }
    while (running.current) await new Promise((resolve) => window.setTimeout(resolve, 100))
    return !stopped.current && docJson(editor) === serverJson.current ? latest.current : null
  }, [save])

  /** No save goes out until `release`: the quiz is getting questions the sheet does not show yet. */
  const hold = useCallback(() => {
    held.current += 1
  }, [])

  /** Ends a hold; what changed meanwhile, the questions written onto the sheet included, is saved at once. */
  const release = useCallback(() => {
    held.current = Math.max(0, held.current - 1)
    if (held.current === 0) schedule(0)
  }, [schedule])

  /**
   * The quiz as the server holds it now, with questions the assistant added: they are written onto the sheet (where it
   * ends), and the screen takes the quiz as saved. The sheet saves them once the hold ends.
   */
  const adopt = useCallback((quiz: TeacherQuizEditor) => {
    latest.current = quiz
    ownSaves.current.add(quiz)
    const editor = editorRef.current
    if (editor && !editor.isDestroyed) insertMissingQuestions(editor, quiz)
    savedHandler.current(quiz)
  }, [])

  /** Writes the answer key again, with the solutions (HƯỚNG DẪN GIẢI) or the answer table alone. */
  const writeKey = useCallback((guide: boolean) => {
    const editor = editorRef.current
    if (!editor || editor.isDestroyed) return
    writeAnswerKey(editor, readQuizSheet(editor.state.doc, latest.current), latest.current, explanations.current, guide)
  }, [])

  /** Takes the solutions off the answer key; the answer table, which the quiz is marked by, is written again on save. */
  const removeKey = useCallback((part: 'guide' | 'all') => {
    const editor = editorRef.current
    if (editor && !editor.isDestroyed) removeAnswerKey(editor, part)
  }, [])

  /** The solution of a question the assistant rewrote on the sheet (by its tag), saved with it. */
  const explain = useCallback((ref: string, explanation: string) => {
    explanations.current.set(ref, explanation)
  }, [])

  // The quiz changed on another screen (the assistant added questions to it): they are written onto the open sheet.
  useEffect(() => {
    if (ownSaves.current.has(saved) || saved === latest.current) return
    latest.current = saved
    const editor = editorRef.current
    if (!editor || editor.isDestroyed) return
    const next = reconcileSheet(examDocJSON(editor), saved)
    if (JSON.stringify(next) === JSON.stringify(examDocJSON(editor))) return
    editor.commands.setContent(next, { emitUpdate: false })
    schedule(0)
  }, [saved, schedule])

  // Leaving with words not yet saved asks first; the timer is dropped with the page.
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (state === 'unsaved' || state === 'saving' || state === 'error') event.preventDefault()
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [state])
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
  }, [])

  return {
    content: loaded?.content ?? null,
    loadError,
    reload: () => setReloadCount((count) => count + 1),
    state,
    saveError,
    problems,
    attach,
    onChange,
    flush,
    hold,
    release,
    adopt,
    writeKey,
    removeKey,
    explain,
  }
}
