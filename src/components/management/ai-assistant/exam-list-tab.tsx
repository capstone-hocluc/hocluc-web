import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { usePageResource } from '../../../hooks/usePageResource'
import { examKind } from '../../../lib/quiz-types'
import { getTeacherQuiz, getTeacherQuizzes, type TeacherQuizRecord } from '../../../services/teacherQuizService'
import Button from '../../console/button'
import { ArrowUpRight } from '../../console/icons'
import { Skeleton } from '../../tailgrids/core/skeleton'
import ScrollArea from '../../ui/ScrollArea'
import { EmptyOutline, TreeRow } from '../exam-doc/doc-tree'
import ExamQuestionRail from '../quiz/ExamQuestionRail'
import { revealRow } from '../quiz/exam-rail-status'
import { quizEditorSections } from '../quiz/quiz-editor-draft'

const GROUPS: Array<{ status: TeacherQuizRecord['status']; label: string }> = [
  { status: 'DRAFT', label: 'Bản nháp' },
  { status: 'PUBLISHED', label: 'Đã xuất bản' },
  { status: 'ARCHIVED', label: 'Đã lưu trữ' },
]

type ListedExam = Pick<TeacherQuizRecord, 'id' | 'title' | 'status'>

/** The questions of an exam that is not open, read when its row unfolds. */
function ExamQuestions({ exam, disabled, onSelect }: {
  exam: ListedExam
  disabled: boolean
  onSelect: (questionId: string) => void
}) {
  const editor = usePageResource(() => getTeacherQuiz(exam.id), [exam.id])
  const sections = useMemo(() => (editor.data ? quizEditorSections(editor.data) : []), [editor.data])

  if (editor.status === 'loading') {
    return (
      <div role="status" aria-label={`Đang tải câu hỏi của ${exam.title}`} className="flex flex-col gap-1.5 py-1 pr-2 pl-12">
        {[0, 1, 2].map((row) => <Skeleton key={row} className="h-5 w-full rounded-full" />)}
      </div>
    )
  }
  if (editor.status !== 'ready') {
    return (
      <div role="alert" className="flex flex-col items-start gap-2 py-1.5 pr-2 pl-12 text-xs text-text-secondary">
        {editor.status === 'forbidden' ? 'Bạn không có quyền xem câu hỏi của đề này.'
          : editor.status === 'not-found' ? 'Không tìm thấy đề hoặc đề đã được xóa.'
            : editor.errorMessage || 'Không tải được câu hỏi.'}
        <Button appearance="outline" size="sm" onClick={editor.reload}>Tải lại</Button>
      </div>
    )
  }
  if (editor.data?.questions.length === 0) return <EmptyOutline depth={2}>Chưa có câu nào</EmptyOutline>
  return (
    <ExamQuestionRail label={`Câu hỏi của ${exam.title}`} sections={sections} selectedId={null} canEditStructure={false}
      busy={disabled} selectDisabled={disabled} onSelect={onSelect} />
  )
}

/**
 * The console's exams (mock exams and placement tests) or, with `course`, the quizzes of lessons and chapters, grouped
 * by status: the "Đề thi" tab of the AI workspace and the left panel of the quiz editors. A row unfolds the exam's
 * questions; its button, or one of the questions, opens the exam in its editor. The exam open in the editor is lit and
 * unfolded from the start, with the editor's own question list under it.
 */
export default function ExamListTab({ course = false, current, disabled = false, onOpen }: {
  course?: boolean
  /** The exam open in the editor; listed even while the others are read, or when they cannot be. */
  current?: ListedExam & { questions: ReactNode }
  /** Another exam cannot be opened now (the open one is being saved). */
  disabled?: boolean
  onOpen: (id: string, questionId?: string) => void
}) {
  const quizzes = usePageResource(() => getTeacherQuizzes(), [])
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set())
  // Rows turned from how they start: the open exam starts unfolded, the others folded.
  const [turned, setTurned] = useState<ReadonlySet<string>>(() => new Set())
  const list = useRef<HTMLUListElement>(null)
  const noun = course ? 'bài kiểm tra' : 'đề thi'

  const exams: ListedExam[] = (quizzes.data ?? [])
    .filter((quiz) => (examKind(quiz) === null) === course)
    .map((quiz) => (quiz.id === current?.id ? current : quiz))
  if (current && !exams.some((exam) => exam.id === current.id)) exams.unshift(current)

  // The open exam may stand far down a long list.
  const currentId = current?.id
  const ready = quizzes.status === 'ready'
  useEffect(() => {
    if (ready && currentId) revealRow(list.current?.querySelector('[aria-current="location"]')?.parentElement)
  }, [ready, currentId])

  const flip = (set: typeof setFolded, key: string) => set((before) => {
    const next = new Set(before)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    return next
  })

  const loading = quizzes.status === 'loading' && (
    <ul role="status" aria-label={`Đang tải ${noun}`} className="flex flex-col gap-0.5 px-2 pt-1 pb-3">
      {Array.from({ length: 5 }, (_, index) => (
        <li key={index} className="px-1 py-1"><Skeleton className="h-7 w-full rounded-full" /></li>
      ))}
    </ul>
  )
  const problem = quizzes.status !== 'loading' && !ready && (
    <div className="flex flex-col items-start gap-2 px-3 py-2 text-sm text-text-secondary">
      {quizzes.errorMessage || `Không tải được danh sách ${noun}.`}
      <Button appearance="outline" size="sm" onClick={quizzes.reload}>Tải lại</Button>
    </div>
  )
  if (exams.length === 0) {
    return loading || problem || <p className="m-0 px-3 py-1.5 text-xs text-text-tertiary">Chưa có {noun} nào</p>
  }

  function renderExam(exam: ListedExam) {
    const open = exam.id === currentId
    const expanded = turned.has(exam.id) !== open
    const toggle = () => flip(setTurned, exam.id)
    return (
      <li key={exam.id}>
        <TreeRow depth={1} label={exam.title} current={open} expanded={expanded} onToggle={toggle} onClick={toggle}
          trailing={!open && (
            <button type="button" disabled={disabled} onClick={() => onOpen(exam.id)}
              aria-label={`Mở trình soạn ${exam.title}`} title="Mở trong trình soạn"
              className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-icon-tertiary transition-colors outline-none hover:bg-card-background hover:text-text-primary focus-visible:ring-2 focus-visible:ring-input-primary-focus-border disabled:pointer-events-none disabled:opacity-40">
              <ArrowUpRight size={15} />
            </button>
          )} />
        {expanded && (open ? current?.questions
          : <ExamQuestions exam={exam} disabled={disabled} onSelect={(questionId) => onOpen(exam.id, questionId)} />)}
      </li>
    )
  }

  return (
    <ScrollArea className="h-full">
      <ul ref={list} aria-label={course ? 'Bài kiểm tra' : 'Đề thi'} className="flex flex-col gap-0.5 px-2 pt-1 pb-3">
        {GROUPS.map(({ status, label }) => {
          const members = exams.filter((exam) => exam.status === status)
          if (members.length === 0) return null
          const expanded = !folded.has(status)
          const toggle = () => flip(setFolded, status)
          return (
            <li key={status}>
              <TreeRow depth={0} label={label} icon={null} expanded={expanded} onToggle={toggle} onClick={toggle}
                // The count waits for the whole list.
                trailing={ready && <span aria-hidden className="shrink-0 pr-2 text-xs text-text-tertiary tabular-nums">{members.length}</span>} />
              {expanded && <ul aria-label={label} className="flex flex-col gap-0.5">{members.map(renderExam)}</ul>}
            </li>
          )
        })}
      </ul>
      {loading || problem}
    </ScrollArea>
  )
}
