import { useMemo, useState, type ReactNode } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { CheckCircle2, Clock3, Eye, GraduationCap, ListChecks } from '../console/icons'
import { IconAction, RowActions } from '../console/icon-action'
import DataTable from '../console/data-table'
import { FilterGroup, FilterSelect, FilterToolbar, SearchInput } from '../console/filter-toolbar'
import ScheduleResourceState from '../console/schedule/schedule-resource-state'
import ConsoleDialog from '../console/dialog'
import StatCard from '../ui/StatCard'
import Status from '../console/status'
import { usePageResource } from '../../hooks/usePageResource'
import { formatTimeSpent } from '../../lib/formatTimeSpent'
import { pickedOptionIds } from '../../lib/quiz-answers'
import { matchesSearch } from '../../lib/search'
import {
  getTeacherAttemptReview,
  getTeacherQuizAttempts,
  getTeacherQuizStats,
  getTeacherQuizzes,
  type TeacherAttemptRecord,
  type TeacherAttemptReview,
} from '../../services/teacherQuizService'
import Page from './screen-page'
import { text } from './screen-columns'
import MathText from '../ui/MathText'
import { Skeleton } from '../tailgrids/core/skeleton'

// Màn hình dùng API giáo viên (/api/v1/teacher/...): Teacher, Staff, Manager, Admin đều gọi được.

const formatDateTime = (value: string | null) =>
  value ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—'

/* ---------- Bài làm học viên ---------- */

const ATTEMPT_STATUS_LABELS: Record<string, string> = {
  IN_PROGRESS: 'Đang làm',
  PAUSED: 'Tạm dừng',
  SUBMITTED: 'Đã nộp',
  GRADED: 'Đã chấm',
  EXPIRED: 'Hết giờ',
}

interface AttemptRow {
  id: string
  student: string
  email: string
  attempt: string
  status: string
  score: string
  correct: string
  duration: string
  submittedAt: string
  passed: boolean | null
}

const toAttemptRow = (item: TeacherAttemptRecord): AttemptRow => ({
  id: item.attemptId,
  student: item.studentName || item.studentEmail || '—',
  email: item.studentEmail ?? '—',
  attempt: `Lần ${item.attemptNumber}${item.previousVersion ? ' · Đề trước khi sửa' : ''}`,
  status: ATTEMPT_STATUS_LABELS[item.status] ?? item.status,
  score: item.percentage === null ? '—' : `${Math.round(item.percentage)}%`,
  correct: item.totalQuestions === null ? '—' : `${item.correctCount ?? 0}/${item.totalQuestions}`,
  duration: formatTimeSpent(item.timeSpentSeconds),
  submittedAt: formatDateTime(item.submittedAt),
  passed: item.passed ?? null,
})

function AttemptReviewSheet({ row, onClose }: { row: AttemptRow | null; onClose: () => void }) {
  const attemptId = row?.id ?? ''
  const { data, status, errorMessage, reload } = usePageResource<TeacherAttemptReview | null>(
    async () => (attemptId ? getTeacherAttemptReview(attemptId) : null),
    [attemptId]
  )
  return (
    <ConsoleDialog open={row !== null} onClose={onClose} title={row ? `Bài làm của ${row.student}` : 'Bài làm'} maxWidth={640}>
      <ScheduleResourceState status={status} errorMessage={errorMessage} onRetry={reload} empty={status === 'ready' && !data} emptyMessage="Chưa có kết quả chấm cho bài làm này.">
        {data && (
          <div className="space-y-4">
            <p className="text-sm text-text-secondary">
              {data.quizTitle} · Đúng {data.correctCount}/{data.totalQuestions} ({Math.round(data.overallPercentage)}%)
            </p>
            <ol className="space-y-3">
              {data.questions.map((question) => (
                <li key={question.questionId} className="rounded-xl border border-card-border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-text-primary">
                      Câu {question.sequence}. <MathText>{question.questionText}</MathText>
                    </p>
                    <Status tone={!question.answered ? 'neutral' : question.correct ? 'success' : 'danger'}>
                      {!question.answered ? 'Bỏ trống' : question.correct ? 'Đúng' : 'Sai'}
                    </Status>
                  </div>
                  {question.imageUrl && <img src={question.imageUrl} alt="" className="mt-2 max-h-48 rounded-lg" />}
                  <ul className="mt-2 space-y-1">
                    {question.options.map((option) => {
                      const picked = pickedOptionIds(question).includes(option.optionId)
                      return (
                        <li
                          key={option.optionId}
                          className={`flex items-center justify-between gap-2 rounded-md px-2 py-1 text-sm ${
                            option.correct ? 'bg-badge-green-background text-badge-green-text' : picked ? 'bg-badge-error-background text-badge-error-text' : 'text-text-secondary'
                          }`}
                        >
                          <span><MathText>{option.optionText}</MathText></span>
                          <span className="shrink-0 text-xs">{picked ? 'Học viên chọn' : option.correct ? 'Đáp án đúng' : ''}</span>
                        </li>
                      )
                    })}
                  </ul>
                  {question.explanation && <p className="mt-2 text-xs text-text-tertiary">Giải thích: <MathText>{question.explanation}</MathText></p>}
                </li>
              ))}
            </ol>
          </div>
        )}
      </ScheduleResourceState>
    </ConsoleDialog>
  )
}

/** One quiz's figures and its attempts table. `quizPicker` chooses the quiz and sits in the table's toolbar, beside the search. */
function QuizAttempts({ quizId, quizPicker }: { quizId: string; quizPicker: ReactNode }) {
  const { data, status, errorMessage, reload } = usePageResource(
    async () => {
      const [attempts, stats] = await Promise.all([getTeacherQuizAttempts(quizId), getTeacherQuizStats(quizId)])
      return { rows: attempts.map(toAttemptRow), stats }
    },
    [quizId]
  )

  const [reviewing, setReviewing] = useState<AttemptRow | null>(null)
  const [query, setQuery] = useState('')
  const rows = useMemo(
    () => (data?.rows ?? []).filter((row) => matchesSearch(query, `${row.student} ${row.email}`)),
    [data, query]
  )
  const columns = useMemo<ColumnDef<AttemptRow>[]>(
    () => [
      {
        id: 'student',
        header: 'Học viên',
        accessorKey: 'student',
        cell: ({ row }) => (
          <span className="block">
            <span className="block font-medium text-text-primary">{row.original.student}</span>
            <span className="block text-xs text-text-tertiary">{row.original.email}</span>
          </span>
        ),
      },
      text<AttemptRow>('attempt', 'Lượt'),
      {
        id: 'status',
        header: 'Trạng thái',
        accessorKey: 'status',
        cell: ({ row }) => <Status tone={row.original.status === 'Đã chấm' ? 'success' : 'neutral'}>{row.original.status}</Status>,
      },
      text<AttemptRow>('score', 'Điểm'),
      text<AttemptRow>('correct', 'Đúng'),
      text<AttemptRow>('duration', 'Thời gian'),
      text<AttemptRow>('submittedAt', 'Nộp lúc'),
      {
        id: 'passed',
        header: 'Kết quả',
        accessorFn: (row) => row.passed == null ? undefined : Number(row.passed),
        cell: ({ row: { original: { passed } } }) => passed == null
          ? '—'
          : <Status tone={passed ? 'success' : 'neutral'}>{passed ? 'Đạt' : 'Chưa đạt'}</Status>,
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        meta: { className: 'w-14' },
        cell: ({ row }) => (
          <RowActions>
            <IconAction
              label="Xem bài làm"
              icon={Eye}
              disabled={row.original.status !== 'Đã chấm'}
              onClick={() => setReviewing(row.original)}
            />
          </RowActions>
        ),
      },
    ],
    []
  )

  const stats = data?.stats
  // Until the figures arrive each tile holds a bar in the number's place, so the tiles keep their size.
  const figure = (value: ReactNode) => (status === 'ready' ? value : <Skeleton className="my-1 h-6 w-12" />)
  const percent = (value: number | null | undefined) => (value == null ? '—' : `${Math.round(value)}%`)
  return (
    <div className="space-y-5">
      {status !== 'error' && status !== 'forbidden' && status !== 'not-found' && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Lượt đã chấm" value={figure(stats?.gradedAttempts)} icon={ListChecks} />
          <StatCard label="Đang làm" value={figure(stats?.inProgressAttempts)} icon={Clock3} />
          <StatCard label="Điểm trung bình" value={figure(percent(stats?.averagePercentage))} icon={GraduationCap} />
          <StatCard label="Tỉ lệ đạt" value={figure(percent(stats?.passRate))} icon={CheckCircle2} />
        </div>
      )}
      <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
        <FilterToolbar>
          <SearchInput value={query} onChange={setQuery} placeholder="Tìm học viên..." />
          <FilterGroup>{quizPicker}</FilterGroup>
        </FilterToolbar>
        <ScheduleResourceState skeleton="table" inset status={status} errorMessage={errorMessage} onRetry={reload}>
          <DataTable
            columns={columns}
            data={rows}
            getRowKey={(row) => row.id}
            emptyMessage={data?.rows.length ? 'Không có dữ liệu phù hợp.' : 'Chưa có học viên làm bài kiểm tra này.'}
          />
          <div className="border-t border-card-border px-4 py-3 text-sm text-text-tertiary">{rows.length} mục</div>
        </ScheduleResourceState>
      </section>
      <AttemptReviewSheet row={reviewing} onClose={() => setReviewing(null)} />
    </div>
  )
}

/** Attempts at the teacher's quizzes; under the quiz tabs it carries the quiz pages' heading. */
export function TeacherAttempts({ navigation }: { navigation?: ReactNode } = {}) {
  const { data, status, errorMessage, reload } = usePageResource(async () => (await getTeacherQuizzes()).filter((quiz) => quiz.attemptCount + (quiz.previousAttemptCount ?? 0) > 0), [])
  const [selected, setSelected] = useState('')
  const quizzes = data ?? []
  const quizId = selected || quizzes[0]?.id || ''

  return (
    <Page title={navigation ? 'Bài kiểm tra' : 'Bài làm học viên'} navigation={navigation}>
      <ScheduleResourceState status={status} errorMessage={errorMessage} onRetry={reload} empty={status === 'ready' && quizzes.length === 0} emptyMessage="Chưa có bài kiểm tra nào có lượt làm.">
        {quizId && (
          <QuizAttempts
            key={quizId}
            quizId={quizId}
            quizPicker={
              <FilterSelect
                ariaLabel="Chọn bài kiểm tra"
                value={quizId}
                onChange={setSelected}
                options={quizzes.map((quiz) => ({ id: quiz.id, label: quiz.title }))}
                className="sm:w-96"
              />
            }
          />
        )}
      </ScheduleResourceState>
    </Page>
  )
}
