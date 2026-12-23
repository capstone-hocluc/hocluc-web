import { useState, type ReactNode } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import type { TeacherQuizRecord } from '../../../services/teacherQuizService'
import type { ResourceStatus } from '../../../hooks/usePageResource'
import ListCard from '../../console/list-card'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import Status from '../../console/status'
import { formatAbsolute, parseInstant } from '../../console/detail/detail-format'
import { FilterSelect } from '../../console/filter-toolbar'
import { COURSE_QUIZ_TYPES, EXAM_KINDS, examKind, quizTypeLabel } from '../../../lib/quiz-types'
import { useQuizAccess } from '../../../hooks/useQuizAccess'
import { describePublishProblems } from './publish-problems'
import { stoppedLast } from '../../../lib/stopped-last'

const labels = { DRAFT: 'Bản nháp', PUBLISHED: 'Đã xuất bản', ARCHIVED: 'Đã lưu trữ' }

type CatalogFilters = { query: string; status: string; type: string }
function readFilters(key: string): CatalogFilters {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (saved && typeof saved === 'object' && 'query' in saved && typeof saved.query === 'string' &&
      'status' in saved && typeof saved.status === 'string' && 'type' in saved && typeof saved.type === 'string') {
      return { query: saved.query, status: saved.status, type: saved.type }
    }
  } catch { /* Storage may be unavailable; filtering still works in memory. */ }
  return { query: '', status: 'ALL', type: 'ALL' }
}

function deadlineLabel(value: string | null) {
  const date = parseInstant(value)
  return date ? formatAbsolute(date) : 'Chưa đặt lịch'
}

/** Shared presentation only; each screen retains its existing permission/state handlers. */
export default function QuizCatalog({ items, status, errorMessage, onRetry, readOnly, exam = false, onOpen, renderActions }: {
  items: TeacherQuizRecord[]
  status: ResourceStatus
  errorMessage: string
  onRetry: () => void
  readOnly: boolean
  /** Mock exams and placement tests, listed together. */
  exam?: boolean
  /** Makes each title a button that opens its quiz. */
  onOpen?: (quiz: TeacherQuizRecord) => void
  renderActions: (quiz: TeacherQuizRecord) => ReactNode
}) {
  const { identity } = useQuizAccess()
  const storageKey = `hocluc.quiz-filters:${identity}:${exam ? 'exam' : 'course'}:`
  const [filters, setFilters] = useState(() => readFilters(storageKey))
  const updateFilter = (key: keyof CatalogFilters, value: string) => {
    const next = { ...filters, [key]: value }
    setFilters(next)
    try { sessionStorage.setItem(storageKey, JSON.stringify(next)) } catch { /* Optional persistence. */ }
  }
  const typeFilter = filters.type
  // archived ones sink to the bottom
  const filteredItems = stoppedLast(typeFilter === 'ALL' ? items : items.filter(quiz => (exam ? examKind(quiz) : quiz.type) === typeFilter),
    quiz => quiz.status === 'ARCHIVED')
  const kindLabel = (quiz: TeacherQuizRecord) => {
    const label = exam ? EXAM_KINDS.find(kind => kind.id === examKind(quiz))?.label ?? quizTypeLabel(quiz.type) : quizTypeLabel(quiz.type)
    return quiz.type === 'EXAM' && quiz.freeForAll ? `${label} · Miễn phí` : label
  }
  const columns: ColumnDef<TeacherQuizRecord>[] = [
    {
      accessorKey: 'title', header: exam ? 'Đề thi' : 'Bài kiểm tra',
      cell: ({ row: { original: quiz } }) => <div className="min-w-48 max-w-80 space-y-1">
        <h2 className="text-sm font-medium break-words text-text-primary">
          {onOpen
            ? <button type="button" onClick={() => onOpen(quiz)}
                className="cursor-pointer text-left hover:underline focus-visible:outline-2 focus-visible:outline-brand-500">{quiz.title}</button>
            : quiz.title}
        </h2>
        {quiz.status === 'DRAFT' && Boolean(quiz.publishProblems?.length) &&
          <p className="text-xs leading-5 text-text-tertiary">Cần hoàn thiện: {describePublishProblems(quiz.publishProblems)}</p>}
      </div>,
    },
    { id: 'type', header: 'Loại', accessorFn: quiz => kindLabel(quiz),
      cell: ({ row: { original: quiz } }) => <Status tone="info">{kindLabel(quiz)}</Status> },
    { accessorKey: 'courseTitle', header: 'Vị trí',
      cell: ({ row: { original: quiz } }) => <div className="min-w-28 max-w-48 space-y-1 whitespace-normal">
        <p>{quiz.courseTitle || '—'}</p>
        <p className="text-xs leading-5 text-text-tertiary">{[quiz.chapterTitle, quiz.lessonTitle].filter(Boolean).join(' → ')}</p>
      </div> },
    { id: 'settings', header: 'Nội dung', accessorFn: quiz => quiz.questionCount,
      cell: ({ row: { original: quiz } }) => <div className="space-y-1 whitespace-nowrap">
        <p>{quiz.questionCount} câu hỏi</p>
        <p className="text-xs text-text-tertiary">{quiz.durationMinutes ? `${quiz.durationMinutes} phút` : 'Không giới hạn thời gian'}</p>
        {exam && <p className="text-xs text-text-tertiary">Tối đa {quiz.maxAttempts} lượt</p>}
        {examKind(quiz) === 'EXAM' && exam && quiz.passingPercentage != null && <p className="text-xs text-text-tertiary">Điểm đạt: {quiz.passingPercentage}%</p>}
        {examKind(quiz) === 'EXAM' && exam && <p className="text-xs text-text-tertiary">Hạn: {deadlineLabel(quiz.availableUntil)}</p>}
      </div> },
    { id: 'attemptCount', accessorFn: (quiz) => quiz.attemptCount + (quiz.previousAttemptCount ?? 0), header: 'Lượt làm', meta: { className: 'text-center' } },
    { accessorKey: 'status', header: 'Trạng thái',
      cell: ({ row: { original: quiz } }) => <div className="whitespace-nowrap">
        <Status tone={quiz.status === 'PUBLISHED' ? 'success' : quiz.status === 'DRAFT' ? 'warning' : 'neutral'}>{labels[quiz.status]}</Status>
      </div> },
    { id: 'actions', header: 'Thao tác', enableSorting: false,
      meta: { className: 'text-right' }, cell: ({ row }) => renderActions(row.original) },
  ]
  return <>
    <ScheduleResourceState status={status} errorMessage={errorMessage} onRetry={onRetry} skeleton="table">
      <p className="-mb-3 text-xs text-text-tertiary sm:hidden">Vuốt ngang bảng để xem đầy đủ thông tin và thao tác.</p>
      <ListCard data={filteredItems} columns={columns} getRowKey={quiz => quiz.id}
        searchState={{ value: filters.query, onChange: value => updateFilter('query', value) }}
        filterState={{ value: filters.status, onChange: value => updateFilter('status', value) }}
        searchPlaceholder={exam ? 'Tìm đề thi hoặc khóa học...' : 'Tìm bài kiểm tra, khóa học hoặc bài học...'}
        searchText={quiz => [quiz.title, quiz.courseTitle, quiz.chapterTitle, quiz.lessonTitle, quizTypeLabel(quiz.type)].filter(Boolean).join(' ')}
        extraFilters={<FilterSelect ariaLabel={exam ? 'Lọc loại đề' : 'Lọc loại bài kiểm tra'} value={typeFilter} onChange={value => updateFilter('type', value)}
          options={[{ id: 'ALL', label: exam ? 'Tất cả loại đề' : 'Tất cả loại bài' }, ...(exam ? EXAM_KINDS : COURSE_QUIZ_TYPES)]} />}
        filter={{ ariaLabel: 'Lọc trạng thái', allLabel: 'Tất cả trạng thái', options: Object.values(labels), get: quiz => labels[quiz.status] }}
        emptyMessage={items.length === 0
          ? readOnly ? 'Chưa có bài kiểm tra trong các khóa được phân công.' : exam ? 'Chưa có đề thi. Chọn “Tạo đề” để bắt đầu.' : 'Chưa có bài kiểm tra. Chọn “Tạo bài kiểm tra” để bắt đầu.'
          : 'Không có kết quả phù hợp. Thử từ khóa hoặc bộ lọc khác.'} />
    </ScheduleResourceState>
  </>
}
