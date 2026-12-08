import { useMemo, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import Button from '../../../console/button'
import { FileText } from '../../../console/icons'
import type { ExamPaper } from '../../ai-assistant/exam-format'
import DocSheet from '../../exam-doc/DocSheet'
import DocToolbar from '../../exam-doc/DocToolbar'
import StatusBar from '../../exam-doc/StatusBar'
import { draftToDoc } from '../../exam-doc/draft-to-doc'
import { ExamDocContext, type ExamDocContextValue } from '../../exam-doc/exam-doc-context'
import { downloadPdf, usePdfBusy } from '../../exam-doc/export'
import { useReadOnlyEditor } from '../../exam-doc/use-read-only-editor'
import { paperQuestionId, useQuizSheetSelection } from './use-quiz-sheet-selection'
import './quiz-sheet.css'

const noop = () => undefined

/**
 * A quiz on the A4 sheets of the exam workspace, read only: the same paper, fonts and page breaks the AI assistant
 * shows, and the PDF it downloads. Mount it only while it is seen: hidden sheets measure no pages.
 */
export default function QuizSheet({ paper, label, selectedId, onSelectQuestion, toolbarSlot, chrome }: {
  paper: ExamPaper
  label: string
  /** Where the page count and the PDF download go, when the screen has a row of its own for them. */
  toolbarSlot?: HTMLElement | null
  /**
   * The exam document's own toolbar and status bar, placed by the screen around the sheet as the AI exam workspace
   * does, with the ruler over the sheet. The sheet is read only, so zoom and print work and formatting is off.
   */
  chrome?: { toolbar: HTMLElement | null; status: HTMLElement | null }
  selectedId?: string | null
  onSelectQuestion?: (questionId: string) => void
}) {
  const doc = useMemo(() => draftToDoc(paper), [paper])
  const { editor, pages } = useReadOnlyEditor(doc, label)
  const pdfBusy = usePdfBusy()
  const [zoom, setZoom] = useState(1)
  const withChrome = Boolean(chrome)
  useQuizSheetSelection(editor, Boolean(onSelectQuestion), selectedId ?? null)

  function selectQuestion(event: MouseEvent<HTMLDivElement> | KeyboardEvent<HTMLDivElement>) {
    if ('key' in event && event.key !== 'Enter' && event.key !== ' ') return
    const id = paperQuestionId(event.target)
    if (!id) return
    event.preventDefault()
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
      openFormula: noop,
      pages,
    }),
    [editor, pages, zoom, withChrome]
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
      {chrome?.toolbar && createPortal(<DocToolbar />, chrome.toolbar)}
      {chrome?.status && createPortal(<StatusBar />, chrome.status)}
      <div className="min-w-0 rounded-xl bg-background-gray-secondary">
        {toolbarSlot ? createPortal(toolbar, toolbarSlot)
          : toolbarSlot === undefined && !onSelectQuestion && <div className="px-4 pt-3">{toolbar}</div>}
        <div className="min-w-0 overflow-x-auto"
          onClick={onSelectQuestion ? selectQuestion : undefined}
          onKeyDown={onSelectQuestion ? selectQuestion : undefined}>
          <DocSheet />
        </div>
      </div>
    </ExamDocContext.Provider>
  )
}
