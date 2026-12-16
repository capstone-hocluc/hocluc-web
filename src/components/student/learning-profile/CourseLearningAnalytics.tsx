import { formatTimeSpent } from '../../../lib/formatTimeSpent'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { usePageResource } from '../../../hooks/usePageResource'
import type { QuizAttemptSummary } from '../../../services/assessmentService'
import { getLearningCourseQuizzes, getLearningCourseQuizCatalog, getLearningQuizHistory, type LearningCourseQuiz, type LearningProfileCourse, type LearningQuizAttempt } from '../../../services/learningProfileService'
import { formatDateTime } from '../../../lib/courseFormat'
import { quizTypeLabel } from '../../../lib/quiz-types'
import { getErrorMessage } from '../../../lib/errors'
import { studentRoutes } from '../../../lib/studentRoutes'
import type { ProfileNavigate } from './LearningCoursePanel'
import Card, { CardTitle } from '../../ui/Card'
import Button from '../../ui/Button'
import DropdownField from '../../ui/DropdownField'
import Notice from '../../ui/Notice'
import surface from './LearningAnalyticsSurface.module.css'

const MODES = [
  { id: 'ALL', label: 'Tất cả chế độ' },
  { id: 'EXAM', label: 'Chính thức' },
  { id: 'PRACTICE', label: 'Luyện tập' },
  { id: 'UNKNOWN', label: 'Chưa xác định chế độ' },
]
const TYPE_COLORS: Record<string, string> = {
  QUICK: '#1e88ff', LESSON: '#16a569', CHAPTER: '#fd8945', EXAM: '#8b5cf6',
}
function modeOf(attempt: QuizAttemptSummary) {
  return attempt.mode === 'EXAM' || attempt.mode === 'PRACTICE' ? attempt.mode : 'UNKNOWN'
}
function attemptTime(attempt: QuizAttemptSummary) {
  const date = Date.parse(attempt.submittedAt || attempt.startedAt)
  return Number.isFinite(date) ? date : 0
}

export default function CourseLearningAnalytics({ courses, onNavigate, onRetry }: {
  courses: LearningProfileCourse[]; onNavigate: ProfileNavigate; onRetry: () => void
}) {
  const [courseId, setCourseId] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get('resultCourse')
    if (courses.some(item => item.enrollment.course.id === requested)) return requested!
    const withResults = getLearningCourseQuizzes(courses).find(quiz => quiz.best != null || (quiz.attemptsUsed ?? 0) > 0)
    return withResults?.courseId ?? courses[0]?.enrollment.course.id ?? ''
  })
  if (!courses.length) return null
  const selectedId = courses.some(item => item.enrollment.course.id === courseId) ? courseId : courses[0].enrollment.course.id
  return <SelectedCourseAnalytics key={selectedId} courses={courses} courseId={selectedId} onCourseChange={setCourseId}
    onNavigate={onNavigate} onRetry={onRetry} />
}

function SelectedCourseAnalytics({ courses, courseId, onCourseChange, onNavigate, onRetry }: {
  courses: LearningProfileCourse[]; courseId: string; onCourseChange: (id: string) => void
  onNavigate: ProfileNavigate; onRetry: () => void
}) {
  const generation = useRef(0)
  useEffect(() => () => { generation.current++ }, [])
  const [partial, setPartial] = useState<{
    quizzes: LearningCourseQuiz[]
    failures: { title: string; message: string }[]
    history: { attempts: LearningQuizAttempt[]; failures: { quizId: string; title: string; message: string }[]; loaded: number }
  } | null>(null)
  const results = usePageResource(async () => {
    const current = ++generation.current
    const cancelled = () => current !== generation.current
    setPartial(null)
    const selected = courses.filter(item => item.enrollment.course.id === courseId)
    const seen = new Set<string>()
    const histories = new Map<number, { attempts: LearningQuizAttempt[]; failures: { quizId: string; title: string; message: string }[]; loaded: number }>()
    const pending: Promise<void>[] = []
    let catalog = { quizzes: [] as LearningCourseQuiz[], failures: [] as { title: string; message: string }[] }
    const snapshot = () => ({
      ...catalog,
      history: {
        attempts: [...histories.values()].flatMap(item => item.attempts),
        failures: [...histories.values()].flatMap(item => item.failures),
        loaded: [...histories.values()].reduce((sum, item) => sum + item.loaded, 0),
      },
    })
    const receiveCatalog = (next: typeof catalog) => {
      if (cancelled()) return
      catalog = next
      const newQuizzes = next.quizzes.filter(quiz => !seen.has(quiz.id))
      newQuizzes.forEach(quiz => seen.add(quiz.id))
      if (newQuizzes.length) {
        const batchId = pending.length
        const publish = (history: Awaited<ReturnType<typeof getLearningQuizHistory>>) => {
          if (!cancelled()) {
            histories.set(batchId, history)
            setPartial(snapshot())
          }
        }
        pending.push(getLearningQuizHistory(newQuizzes, publish, cancelled).then(publish).catch(error => {
          publish({ attempts: [], loaded: 0, failures: newQuizzes.map(quiz => ({ quizId: quiz.id, title: quiz.title, message: getErrorMessage(error) })) })
        }))
      }
      setPartial(snapshot())
    }
    await getLearningCourseQuizCatalog(selected, courses, receiveCatalog, cancelled)
    await Promise.all(pending)
    return snapshot()
  }, [courseId, courses])
  const data = results.status === 'ready' ? results.data : partial
  const graded = (data?.history.attempts ?? []).filter(attempt => attempt.status === 'GRADED' && typeof attempt.percentage === 'number' && Number.isFinite(attempt.percentage))
  return <AnalyticsContent courses={courses} courseId={courseId} onCourseChange={onCourseChange}
    quizzes={data?.quizzes ?? []} attempts={graded} loading={results.status === 'loading'} onNavigate={onNavigate}
    warning={results.status !== 'loading' && (!data || !!(data.failures.length || data.history.failures.length))}
    onRetry={() => { results.reload(); if (!courses.find(item => item.enrollment.course.id === courseId)?.study) onRetry() }} />
}

function AnalyticsContent({ courses, courseId, onCourseChange, quizzes: catalog, attempts, loading, warning, onNavigate, onRetry }: {
  courses: LearningProfileCourse[]; quizzes: LearningCourseQuiz[]; attempts: LearningQuizAttempt[];
  courseId: string; onCourseChange: (id: string) => void; loading: boolean; warning: boolean; onNavigate: ProfileNavigate; onRetry: () => void
}) {
  const [filters, setFilters] = useState(() => {
    const query = new URLSearchParams(window.location.search)
    return { course: query.get('resultCourse') ?? '', type: query.get('resultType') ?? 'ALL',
      quiz: query.get('resultQuiz') ?? 'ALL' }
  })
  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    if (query.has('resultMode')) {
      query.delete('resultMode')
      window.history.replaceState(window.history.state, '', `${window.location.pathname}?${query}${window.location.hash}`)
    }
  }, [])
  const availableCourses = courses
  const course = availableCourses.find(item => item.enrollment.course.id === courseId)
  const quizzes = catalog.filter(quiz => quiz.courseId === courseId)
  const types = [...new Set(quizzes.map(quiz => quiz.type).filter(Boolean))]
  const type = types.includes(filters.type) ? filters.type : 'ALL'
  const filteredQuizzes = quizzes.filter(quiz => type === 'ALL' || quiz.type === type)
  const quiz = filteredQuizzes.find(item => item.id === filters.quiz)
  const quizId = quiz?.id ?? 'ALL'
  const selectedQuizzes = quiz ? [quiz] : filteredQuizzes
  const update = (changes: Partial<typeof filters>) => {
    const next = { course: courseId, type, quiz: quizId, ...changes }
    setFilters(next)
    const query = new URLSearchParams(window.location.search)
    query.delete('resultMode')
    for (const [key, value] of Object.entries(next)) {
      const name = `result${key[0].toUpperCase()}${key.slice(1)}`
      if (value) query.set(name, value)
      else query.delete(name)
    }
    window.history.replaceState(window.history.state, '', `${window.location.pathname}?${query}${window.location.hash}`)
    if (changes.course) onCourseChange(changes.course)
  }
  return <Card as="section" aria-label="Theo dõi kết quả khóa học" className={`${surface.panel} min-w-0 space-y-3 rounded-3xl p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2"><div><CardTitle className="mb-1 text-lg">Tiến bộ học tập</CardTitle><p className="text-xs text-text-body">Theo dõi tiến độ học tập của bạn qua các bài kiểm tra.</p></div>
        {quiz && <Button size="sm" appearance="outline" shape="pill" className="border-primary-text text-primary-text not-disabled:hover:bg-primary/6" onClick={() => onNavigate(studentRoutes.quiz(quiz.id), courseId)}>Xem bài kiểm tra</Button>}
      </div>
      <div className="grid gap-2 min-[640px]:grid-cols-3">
        <Filter label="Khóa học"><DropdownField triggerClassName={surface.outline} ariaLabel="Lọc kết quả theo khóa học" value={courseId} options={availableCourses.map(item => ({ id: item.enrollment.course.id, label: item.enrollment.course.title }))} onChange={value => update({ course: value ?? '', type: 'ALL', quiz: 'ALL' })} isSearchable isDisabled={!availableCourses.length} /></Filter>
        <Filter label="Loại bài kiểm tra"><DropdownField triggerClassName={surface.outline} ariaLabel="Lọc loại bài kiểm tra" value={type} options={[{ id: 'ALL', label: 'Tất cả loại bài' }, ...types.map(id => ({ id, label: quizTypeLabel(id) }))]} onChange={value => update({ type: value ?? 'ALL', quiz: 'ALL' })} isDisabled={!quizzes.length} /></Filter>
        <Filter label="Bài kiểm tra"><DropdownField triggerClassName={surface.outline} ariaLabel="Chọn bài kiểm tra xem biểu đồ" value={filteredQuizzes.length ? quizId : null} options={[...(filteredQuizzes.length ? [{ id: 'ALL', label: type === 'ALL' ? 'Tất cả bài trong khóa' : 'Tất cả bài trong loại đã chọn' }] : []), ...filteredQuizzes.map(item => ({ id: item.id, label: item.title }))]} onChange={value => update({ quiz: value ?? 'ALL' })} isSearchable isDisabled={!filteredQuizzes.length} placeholder="Chưa có bài kiểm tra" /></Filter>
      </div>
      {warning && <Notice tone="warning">Một số nội dung hoặc lịch sử chưa tải được. Kết quả có thể chưa đầy đủ.<Button appearance="ghost" size="sm" onClick={onRetry}>Thử lại</Button></Notice>}
      {loading && attempts.length > 0 && <p role="status" className="text-xs text-text-secondary">Đang cập nhật thêm kết quả…</p>}
      {loading && !attempts.length ? <p role="status" className="rounded-xl bg-surface-brand px-4 py-3 text-sm text-text-secondary">Đang tải kết quả học tập…</p>
        : selectedQuizzes.length ? <QuizAttemptHistory attempts={attempts.filter(attempt => selectedQuizzes.some(item => item.id === attempt.quizId))} aggregate={!quiz} courseId={courseId} onNavigate={onNavigate} />
        : <p className="rounded-xl bg-surface-brand px-4 py-3 text-sm text-text-secondary">{course && !course.study ? 'Chưa tải được nội dung khóa học.' : 'Chưa có bài kiểm tra phù hợp để theo dõi điểm.'}</p>}
  </Card>
}

function Filter({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0 space-y-1.5"><p className="text-xs font-semibold text-text-body">{label}</p>{children}</div>
}

function QuizAttemptHistory({ attempts, aggregate, courseId, onNavigate }: {
  attempts: LearningQuizAttempt[]; aggregate: boolean; courseId: string; onNavigate: ProfileNavigate
}) {
  const graded = [...attempts]
    .sort((a, b) => attemptTime(a) - attemptTime(b) || a.attemptNumber - b.attemptNumber || a.attemptId.localeCompare(b.attemptId))
  const visible = graded.slice(-30)
  return <div className="space-y-3">
    {<>
      {visible.length ? <>
        <dl className={`grid gap-2 grid-cols-1 sm:grid-cols-2 ${aggregate ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
          {[
            ...(aggregate ? [['Bài có kết quả', String(new Set(graded.map(item => item.quizId)).size)]] : []),
            ['Lượt đã chấm', String(graded.length)], ['Gần nhất', `${graded.at(-1)!.percentage}%`],
            ['Cao nhất', `${Math.max(...graded.map(attempt => attempt.percentage))}%`],
          ].map(([label, value]) => <div key={label} className="flex min-w-0 items-center justify-between gap-3 rounded-2xl bg-surface-brand px-4 py-2.5"><dt className="text-sm text-text-secondary">{label}</dt><dd className="shrink-0 text-base font-bold text-text-heading">{value}</dd></div>)}
        </dl>
        <div className="grid min-w-0 items-start gap-3 min-[1200px]:grid-cols-2">
        <div className="min-w-0"><AttemptChart attempts={visible} aggregate={aggregate} /></div>
        <div className="min-w-0 space-y-2">
          <h3 className="flex h-8 items-center text-sm font-semibold">Lịch sử làm bài</h3>
        <div role="region" aria-label="Cuộn lịch sử làm bài" tabIndex={graded.length > 3 ? 0 : undefined} className="h-[272px] overflow-auto rounded-2xl border border-line-card bg-surface [scrollbar-gutter:stable] focus-visible:outline-2 focus-visible:outline-focus-ring">
          <table className="w-full min-w-[480px] text-left text-xs">
            <caption className="sr-only">Lịch sử điểm các bài trong bộ lọc đang chọn</caption>
            <thead className="sticky top-0 z-10 bg-surface-brand text-text-body"><tr className="h-8">{['Lượt làm', 'Điểm', 'Thời gian', 'Kết quả'].map(label => <th key={label} scope="col" className="px-3 py-2 font-semibold">{label}</th>)}</tr></thead>
            <tbody>{[...graded].reverse().map(attempt => <tr key={`${attempt.quizId}:${attempt.attemptId}`} className="h-20 border-t border-line-card">
              <td className="max-w-52 px-3 py-2">{aggregate && <p className="mb-1 font-semibold break-words text-text-heading">{attempt.quizTitle}</p>}<strong>Lần {attempt.attemptNumber}{attempt.previousVersion ? ' · Đề trước khi sửa' : ''}</strong><p className="mt-1 text-text-body">{MODES.find(item => item.id === modeOf(attempt))!.label}</p><p className="mt-1 text-text-muted">{attempt.submittedAt ? formatDateTime(attempt.submittedAt) : 'Chưa có ngày nộp'}</p></td>
              <td className="px-3 py-2"><strong className="text-primary-text">{attempt.percentage}%</strong>{attempt.score != null && attempt.maxScore != null && <p className="mt-1 text-text-body">{attempt.score}/{attempt.maxScore} điểm</p>}</td>
              <td className="px-3 py-2 text-text-body">{formatTimeSpent(attempt.timeSpentSeconds)}</td>
              <td className="px-3 py-2"><Button size="sm" appearance="ghost" onClick={() => onNavigate(studentRoutes.attemptReview(attempt.attemptId), courseId)}>Xem kết quả</Button></td>
            </tr>)}</tbody>
          </table>
        </div>
        </div>
        </div>
      </> : <p className="rounded-xl bg-surface-brand px-4 py-3 text-sm text-text-secondary">Chưa có kết quả đã chấm theo bộ lọc này.</p>}
    </>}
  </div>
}

function AttemptChart({ attempts, aggregate }: { attempts: LearningQuizAttempt[]; aggregate: boolean }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const x = (index: number) => attempts.length === 1 ? 350 : 50 + index / (attempts.length - 1) * 600
  const y = (percentage: number) => 200 - Math.max(0, Math.min(100, percentage)) * 1.7
  const active = activeIndex == null ? undefined : attempts[activeIndex]
  const types = [...new Set(attempts.map(attempt => attempt.quizType || 'UNKNOWN'))]
  const series = types.map(type => ({ id: type, type, label: quizTypeLabel(type), color: TYPE_COLORS[type] ?? 'var(--color-text-muted)' }))
  return <div className="space-y-2">
    <div className="flex h-8 min-w-0 items-center justify-between gap-3">
      <h3 className="shrink-0 text-sm font-semibold">Biểu đồ kết quả học tập</h3>
      <ul aria-label="Chú giải biểu đồ điểm" tabIndex={series.length > 1 ? 0 : undefined} className="flex min-w-0 items-center gap-2 overflow-x-auto text-xs text-text-body">{series.map(item => <li key={item.id} className="inline-flex shrink-0 items-center gap-1.5"><span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />{item.label}</li>)}</ul>
    </div>
    <div className="h-[272px] overflow-x-auto rounded-2xl border border-line-card bg-surface p-2">
      <div className="relative mx-auto h-full min-w-[480px] max-w-[760px]">
      <svg viewBox="0 0 700 240" className="block h-full w-full rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        role="group" tabIndex={0} aria-label="Biểu đồ điểm. Dùng phím mũi tên để xem từng lượt."
        onPointerMove={event => {
          const svg = event.currentTarget
          const matrix = svg.getScreenCTM()
          if (!matrix) return
          const point = svg.createSVGPoint()
          point.x = event.clientX
          point.y = event.clientY
          const position = point.matrixTransform(matrix.inverse())
          let nearest = 0
          let distance = Infinity
          attempts.forEach((attempt, index) => {
            const d = Math.hypot(x(index) - position.x, y(attempt.percentage) - position.y)
            if (d < distance) { nearest = index; distance = d }
          })
          setActiveIndex(nearest)
        }}
        onPointerLeave={() => setActiveIndex(null)} onFocus={() => setActiveIndex(0)} onBlur={() => setActiveIndex(null)}
        onKeyDown={event => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault()
            setActiveIndex(current => Math.max(0, Math.min(attempts.length - 1, (current ?? 0) + (event.key === 'ArrowRight' ? 1 : -1))))
          }
        }}>
        {[0, 25, 50, 75, 100].map(tick => <g key={tick}><line x1="50" x2="650" y1={y(tick)} y2={y(tick)} stroke="var(--color-line)" strokeDasharray="4 5" /><text x="40" y={y(tick) + 4} textAnchor="end" fontSize="11" fill="currentColor">{tick}%</text></g>)}
        {series.map(item => {
          const points = attempts.flatMap((attempt, index) => (attempt.quizType || 'UNKNOWN') === item.type ? [{ attempt, index }] : [])
          return <g key={item.id}>
            {points.length > 1 && <polyline points={points.map(({ attempt, index }) => `${x(index)},${y(attempt.percentage)}`).join(' ')} fill="none" stroke={item.color} strokeWidth="3" strokeLinejoin="round" />}
            {points.map(({ attempt, index }) => <circle key={`${attempt.quizId}:${attempt.attemptId}`} cx={x(index)} cy={y(attempt.percentage)} r={index === activeIndex ? 7 : 5} fill={item.color} stroke="var(--color-surface)" strokeWidth="2" />)}
          </g>
        })}
        {active && activeIndex != null && <g pointerEvents="none" stroke="var(--color-primary)" strokeDasharray="4 4">
          <line x1={x(activeIndex)} x2={x(activeIndex)} y1="30" y2="200" opacity=".65" />
          <line x1="50" x2="650" y1={y(active.percentage)} y2={y(active.percentage)} opacity=".4" />
        </g>}
        {attempts.map((attempt, index) => {
          if (index % Math.max(1, Math.ceil(attempts.length / 8)) !== 0 && index !== attempts.length - 1) return null
          const timestamp = Date.parse(attempt.submittedAt ?? '')
          const date = new Date(timestamp)
          const label = aggregate ? Number.isFinite(timestamp) ? `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}` : `#${index + 1}` : `Lần ${attempt.attemptNumber}${attempt.previousVersion ? ' (đề cũ)' : ''}`
          return <text key={`${attempt.quizId}:${attempt.attemptId}`} x={x(index)} y="232" textAnchor="middle" fontSize="11" fill="currentColor">{label}</text>
        })}
      </svg>
      {active && activeIndex != null && <div role="status" className="pointer-events-none absolute top-2 z-10 w-max max-w-[65%] -translate-x-1/2 rounded-xl border border-line-card bg-surface px-3 py-2 text-xs shadow-card"
        style={{ left: `${Math.max(22, Math.min(78, x(activeIndex) / 7))}%` }}>
        <strong className="block text-text-heading">{active.quizTitle}</strong>
        <span className="text-text-secondary">Lần {active.attemptNumber} · {MODES.find(mode => mode.id === modeOf(active))!.label}{active.submittedAt ? ` · ${formatDateTime(active.submittedAt)}` : ''}</span>
        <div className="mt-1 font-semibold text-primary-text">{active.percentage}%{active.score != null && active.maxScore != null ? ` · ${active.score}/${active.maxScore} điểm` : ''}</div>
      </div>}
      </div>
    </div>
  </div>
}
