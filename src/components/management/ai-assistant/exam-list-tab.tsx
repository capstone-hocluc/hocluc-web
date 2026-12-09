import { useState } from 'react'
import { usePageResource } from '../../../hooks/usePageResource'
import { getTeacherQuizzes, type TeacherQuizRecord } from '../../../services/teacherQuizService'
import Button from '../../console/button'
import { Skeleton } from '../../tailgrids/core/skeleton'
import ScrollArea from '../../ui/ScrollArea'
import { TreeRow } from '../exam-doc/doc-tree'

const GROUPS: Array<{ status: TeacherQuizRecord['status']; label: string }> = [
  { status: 'DRAFT', label: 'Bản nháp' },
  { status: 'PUBLISHED', label: 'Đã xuất bản' },
  { status: 'ARCHIVED', label: 'Đã lưu trữ' },
]

/**
 * The "Đề thi" tab of the workspace's left panel: the mock exams and placement tests of the console, grouped by
 * status as the drafts beside them are. A row opens that exam in its editor, which is laid out as this workspace is.
 */
export default function ExamListTab({ onOpen }: { onOpen: (id: string) => void }) {
  const quizzes = usePageResource(() => getTeacherQuizzes(), [])
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set())
  const exams = (quizzes.data ?? []).filter((quiz) => quiz.type === 'EXAM' || quiz.type === 'PLACEMENT')

  function toggle(status: string) {
    setFolded((current) => {
      const next = new Set(current)
      if (next.has(status)) next.delete(status)
      else next.add(status)
      return next
    })
  }

  if (quizzes.status === 'loading') {
    return (
      <ul role="status" aria-label="Đang tải đề thi" className="flex flex-col gap-0.5 px-2 pt-1 pb-3">
        {Array.from({ length: 5 }, (_, index) => (
          <li key={index} className="px-1 py-1"><Skeleton className="h-7 w-full rounded-full" /></li>
        ))}
      </ul>
    )
  }
  if (quizzes.status !== 'ready') {
    return (
      <div className="flex flex-col items-start gap-2 px-3 py-2 text-sm text-text-secondary">
        {quizzes.errorMessage || 'Không tải được danh sách đề thi.'}
        <Button appearance="outline" size="sm" onClick={quizzes.reload}>Tải lại</Button>
      </div>
    )
  }
  if (exams.length === 0) return <p className="m-0 px-3 py-1.5 text-xs text-text-tertiary">Chưa có đề thi nào</p>

  return (
    <ScrollArea className="h-full">
      <ul aria-label="Đề thi" className="flex flex-col gap-0.5 px-2 pt-1 pb-3">
        {GROUPS.map(({ status, label }) => {
          const members = exams.filter((exam) => exam.status === status)
          if (members.length === 0) return null
          const expanded = !folded.has(status)
          return (
            <li key={status}>
              <TreeRow depth={0} label={label} icon={null} expanded={expanded} onToggle={() => toggle(status)} onClick={() => toggle(status)}
                trailing={<span aria-hidden className="shrink-0 pr-2 text-xs text-text-tertiary tabular-nums">{members.length}</span>} />
              {expanded && (
                <ul aria-label={label} className="flex flex-col gap-0.5">
                  {members.map((exam) => (
                    <li key={exam.id}>
                      <TreeRow depth={1} label={exam.title} ariaLabel={`Mở đề thi ${exam.title}`} onClick={() => onOpen(exam.id)} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </ScrollArea>
  )
}
