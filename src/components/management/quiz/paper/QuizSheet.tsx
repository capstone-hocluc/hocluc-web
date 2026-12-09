import { useCallback, useEffect, useMemo, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Button from '../../../console/button'
import { FileText } from '../../../console/icons'
import FormulaDialog, { type FormulaValue } from '../../../ui/math/FormulaDialog'
import type { ExamPaper } from '../../ai-assistant/exam-format'
import DocSheet from '../../exam-doc/DocSheet'
import DocToolbar from '../../exam-doc/DocToolbar'
import { draftToDoc } from '../../exam-doc/draft-to-doc'
import { ExamDocContext, type ExamDocContextValue } from '../../exam-doc/exam-doc-context'
import { downloadPdf, usePdfBusy } from '../../exam-doc/export'
import type { SheetAccess, SheetEdit, SheetWords } from './sheet-words'
import { paperQuestionId, useQuizSheetSelection } from './use-quiz-sheet-selection'
import { useSheetEditor } from './use-sheet-editor'
import './quiz-sheet.css'

const noop = () => undefined
const never = (): SheetAccess => ({ stem: false, options: false })
/** What an empty stem or option prints on a sheet that is only read; a sheet typed on leaves the place empty. */
const PLACEHOLDER = '…'

function withoutPlaceholders(paper: ExamPaper): ExamPaper {
  const clear = (text: string) => (text === PLACEHOLDER ? '' : text)
  return {
    ...paper,
    questions: paper.questions.map((question) => ({
      ...question,
      prompt: clear(question.prompt),
      options: question.options.map((option) => ({ ...option, text: clear(option.text) })),
    })),
  }
}

/**
 * A quiz on the A4 sheets of the exam workspace: the same paper, fonts and page breaks the AI assistant shows, and
 * the PDF it downloads. Read only unless `editing` is given: then the author types over a question's stem and options
 * on the sheet. Mount it only while it is seen: hidden sheets measure no pages.
 */
export default function QuizSheet({ paper, label, selectedId, onSelectQuestion, toolbarSlot, chrome, menubar, status, editing }: {
  paper: ExamPaper
  label: string
  /** Where the page count and the PDF download go, when the screen has a row of its own for them. */
  toolbarSlot?: HTMLElement | null
  /**
   * The exam document's own toolbar, placed by the screen over the sheet as the AI exam workspace does, with the ruler
   * over the sheet, and the row under it for what the screen and the sheet have to say (`status`). The toolbar holds what works here: the zoom and printing, and on a sheet
   * that takes typing the marks a question can store.
   */
  chrome?: { toolbar: HTMLElement | null; status: HTMLElement | null; menubar?: HTMLElement | null }
  /** The screen's menus, put into `chrome.menubar` from here so they can read this sheet (its zoom, its files). */
  menubar?: ReactNode
  /** What the screen reports under the sheet (a job running on the quiz); the row takes no room while it says nothing. */
  status?: ReactNode
  /** The author may type on the sheet: which questions take it, and where their new words go. */
  editing?: { canEdit: (questionId: string) => SheetAccess; onEdit: (questionId: string, change: SheetEdit) => void; paused: boolean }
  selectedId?: string | null
  onSelectQuestion?: (questionId: string) => void
}) {
  const typing = Boolean(editing)
  const shown = useMemo(() => (typing ? withoutPlaceholders(paper) : paper), [paper, typing])
  const doc = useMemo(() => draftToDoc(shown), [shown])
  const stored = useMemo(() => new Map<string, SheetWords>(shown.questions.map((question) => [question.id, {
    prompt: question.prompt,
    options: question.options.length > 0 ? question.options.map((option) => option.text) : null,
  }])), [shown])
  // The formula being written: `pos` is set when a formula of the sheet is edited.
  const [formula, setFormula] = useState<{ pos: number | null; initial: FormulaValue | null } | null>(null)
  const editFormula = useCallback((pos: number, value: FormulaValue) => setFormula({ pos, initial: value }), [])
  const insertFormula = useCallback(() => setFormula({ pos: null, initial: null }), [])
  // Typing was refused on a part of the sheet that takes none; said in the status bar for a few seconds.
  const [refused, setRefused] = useState(0)
  const onRefused = useCallback(() => setRefused((count) => count + 1), [])
  useEffect(() => {
    if (!refused) return
    const timer = window.setTimeout(() => setRefused(0), 5000)
    return () => window.clearTimeout(timer)
  }, [refused])
  const { editor, pages } = useSheetEditor(doc, label, {
    enabled: typing,
    paused: editing?.paused ?? false,
    canEdit: editing?.canEdit ?? never,
    stored,
    onEdit: editing?.onEdit ?? noop,
    onRefused,
    onEditFormula: editFormula,
    onInsertFormula: insertFormula,
  })
  const pdfBusy = usePdfBusy()
  const [zoom, setZoom] = useState(1)
  const withChrome = Boolean(chrome)
  useQuizSheetSelection(editor, Boolean(onSelectQuestion), selectedId ?? null, typing)

  function selectQuestion(event: MouseEvent<HTMLDivElement> | KeyboardEvent<HTMLDivElement>) {
    if ('key' in event && event.key !== 'Enter' && event.key !== ' ') return
    const id = paperQuestionId(event.target)
    if (!id) return
    // On a sheet that takes typing the click also puts the caret in the question, so it is left to do that.
    if (!typing) event.preventDefault()
    onSelectQuestion?.(id)
  }

  const context = useMemo<ExamDocContextValue>(
    () => ({
      editor,
      mode: 'FREE',
      setMode: noop,
      saveState: 'saved',
      saveError: null,
      loading: false,
      zoom,
      setZoom,
      showRuler: withChrome,
      setShowRuler: noop,
      openFormula: typing ? (kind) => setFormula({ pos: null, initial: kind === 'chem' ? { latex: '\\ce{}', display: false } : null }) : noop,
      pages,
    }),
    [editor, pages, zoom, withChrome, typing]
  )

  const toolbar = (
    <div className="flex items-center justify-end gap-3">
      <span className="text-xs text-text-tertiary tabular-nums">{pages.toLocaleString('vi-VN')} trang A4</span>
      <Button appearance="outline" disabled={!editor || pdfBusy} onClick={() => editor && void downloadPdf(editor)}>
        <FileText size={16} />
        {pdfBusy ? 'Đang tạo PDF…' : 'Tải PDF'}
      </Button>
    </div>
  )

  return (
    <ExamDocContext.Provider value={context}>
      {chrome?.toolbar && createPortal(<DocToolbar tools={typing ? 'text' : 'view'} />, chrome.toolbar)}
      {chrome?.status && createPortal(
        <div className="exam-doc-ui flex h-9 items-center gap-3 border-t border-card-border px-2 empty:hidden">
          {refused > 0 && (
            <span role="status" className="truncate px-2 text-xs text-text-tertiary">
              Trên trang giấy chỉ gõ được vào nội dung câu hỏi và các lựa chọn. Phần khác sửa ở bảng bên cạnh.
            </span>
          )}
          {status}
        </div>,
        chrome.status
      )}
      {chrome?.menubar && menubar && createPortal(menubar, chrome.menubar)}
      <div className="min-w-0 rounded-xl bg-background-gray-secondary">
        {toolbarSlot ? createPortal(toolbar, toolbarSlot)
          : toolbarSlot === undefined && !onSelectQuestion && <div className="px-4 pt-3">{toolbar}</div>}
        <div className="min-w-0 overflow-x-auto"
          onClick={onSelectQuestion ? selectQuestion : undefined}
          // Enter and Space open a question only on a sheet that is read: typed on, they are letters of the question.
          onKeyDown={onSelectQuestion && !typing ? selectQuestion : undefined}>
          <DocSheet />
        </div>
      </div>
      {formula && editor && (
        <FormulaDialog
          initial={formula.initial}
          onClose={() => setFormula(null)}
          onSave={(value) => {
            // The sheet may have changed under the dialog: edit in place only if a formula is still there.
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
