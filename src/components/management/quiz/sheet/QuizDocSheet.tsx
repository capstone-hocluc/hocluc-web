import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Editor } from '@tiptap/react'
import type { TeacherQuizEditor } from '../../../../services/teacherQuizService'
import Button from '../../../console/button'
import DocSheet from '../../exam-doc/DocSheet'
import DocToolbar from '../../exam-doc/DocToolbar'
import { ExamDocContext, type ExamDocContextValue, type SaveState } from '../../exam-doc/exam-doc-context'
import FormulaDialog, { type FormulaValue } from '../../../ui/math/FormulaDialog'
import { useDocEditor } from '../../exam-doc/use-doc-editor'
import { useQuizSheet } from './use-quiz-sheet'
import QuizSheetProblems from './QuizSheetProblems'

const noop = () => undefined

export interface QuizSheetHandle {
  /** Saves what is not saved yet; resolves to the quiz as saved, or null when it could not be. */
  flush: () => Promise<TeacherQuizEditor | null>
  editor: Editor | null
  /** Keeps saves back while the quiz gets questions the sheet does not show yet; `release` ends it and saves. */
  hold: () => void
  release: () => void
  /** The quiz as the server holds it now: questions it has that the sheet lacks are written onto the sheet. */
  adopt: (quiz: TeacherQuizEditor) => void
  /** Writes the answer key again, with the solutions or the answer table alone. */
  writeKey: (guide: boolean) => void
  removeKey: (part: 'guide' | 'all') => void
  /** The solution of a question rewritten on the sheet (by its tag), saved with it. */
  explain: (ref: string, explanation: string) => void
}

/**
 * The quiz written freely on the A4 sheets, with the AI assistant's whole document editor: type anywhere, format it,
 * insert pictures and tables. "Câu n." lines with their options are the quiz's questions; a click on an option's letter
 * marks it right. The sheet saves itself a moment after each change, and its questions with it.
 */
export default function QuizDocSheet({ quizId, saved, label, chrome, menubar, status, onSaved, onReady, onStateChange }: {
  quizId: string
  saved: TeacherQuizEditor
  label: string
  chrome: { toolbar: HTMLElement | null; status: HTMLElement | null; menubar?: HTMLElement | null }
  menubar?: ReactNode
  status?: ReactNode
  onSaved: (editor: TeacherQuizEditor) => void
  /** How the screen saves the sheet before it publishes. */
  onReady?: (handle: QuizSheetHandle | null) => void
  /** Whether the sheet is saved, for the header. */
  onStateChange?: (state: SaveState) => void
}) {
  const sheet = useQuizSheet(quizId, saved, onSaved)
  const [formula, setFormula] = useState<{ pos: number | null; initial: FormulaValue | null } | null>(null)
  const editFormula = useCallback((pos: number, value: FormulaValue) => setFormula({ pos, initial: value }), [])
  const insertFormula = useCallback(() => setFormula({ pos: null, initial: null }), [])
  const [pages, setPages] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [showRuler, setShowRuler] = useState(true)
  const editor = useDocEditor({
    content: sheet.content,
    onChange: sheet.onChange,
    onEditFormula: editFormula,
    onInsertFormula: insertFormula,
    onPages: setPages,
    markAnswers: true,
    label,
  })
  const { attach, flush, state, hold, release, adopt, writeKey, removeKey, explain } = sheet
  useEffect(() => {
    onStateChange?.(state)
  }, [onStateChange, state])
  useEffect(() => {
    attach(editor)
  }, [attach, editor])
  useEffect(() => {
    onReady?.({ flush, editor, hold, release, adopt, writeKey, removeKey, explain })
    return () => onReady?.(null)
  }, [onReady, flush, editor, hold, release, adopt, writeKey, removeKey, explain])

  const context = useMemo<ExamDocContextValue>(() => ({
    editor,
    mode: 'FREE',
    setMode: noop,
    saveState: sheet.state,
    saveError: sheet.saveError,
    loading: !sheet.content,
    zoom,
    setZoom,
    showRuler,
    setShowRuler,
    openFormula: (kind) => setFormula({ pos: null, initial: kind === 'chem' ? { latex: '\\ce{}', display: false } : null }),
    pages,
  }), [editor, sheet.state, sheet.saveError, sheet.content, zoom, showRuler, pages])

  if (sheet.loadError) {
    return (
      <div role="alert" className="m-6 flex flex-col items-start gap-3 rounded-xl border border-card-border bg-card-background p-4">
        <p className="m-0 text-sm text-text-secondary">{sheet.loadError}</p>
        <Button appearance="outline" onClick={sheet.reload}>Thử tải lại</Button>
      </div>
    )
  }

  return (
    <ExamDocContext.Provider value={context}>
      {chrome.toolbar && createPortal(<DocToolbar />, chrome.toolbar)}
      {chrome.status && createPortal(
        <div className="exam-doc-ui flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1 border-t border-card-border px-2 py-1 empty:hidden">
          <QuizSheetProblems editor={editor} problems={sheet.problems} state={sheet.state} error={sheet.saveError} />
          {status}
        </div>,
        chrome.status
      )}
      {chrome.menubar && menubar && createPortal(menubar, chrome.menubar)}
      <div className="exam-mark-answers min-w-0 rounded-xl bg-background-gray-secondary">
        <DocSheet />
      </div>
      {formula && editor && (
        <FormulaDialog
          initial={formula.initial}
          onClose={() => setFormula(null)}
          onSave={(value) => {
            if (formula.pos !== null && editor.state.doc.nodeAt(formula.pos)?.type.name === 'math') {
              editor.chain().focus().updateMath(formula.pos, value).run()
            } else {
              editor.chain().focus().insertMath(value).run()
            }
            setFormula(null)
          }}
          onDelete={formula.pos === null ? undefined : () => {
            const pos = formula.pos as number
            if (editor.state.doc.nodeAt(pos)?.type.name === 'math') editor.chain().focus().deleteRange({ from: pos, to: pos + 1 }).run()
            setFormula(null)
          }}
        />
      )}
    </ExamDocContext.Provider>
  )
}
