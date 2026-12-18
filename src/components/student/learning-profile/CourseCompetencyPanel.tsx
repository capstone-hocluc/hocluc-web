import { ArrowRight } from '../../console/icons'
import { useLayoutEffect, useRef, useState } from 'react'
import Button from '../../ui/Button'
import DropdownField from '../../ui/DropdownField'
import Card from '../../ui/Card'
import Skeleton from '../../ui/Skeleton'
import ResourceState from '../common/ResourceState'
import type { useCourseCompetency } from '../../../hooks/useCourseCompetency'
import { studentRoutes } from '../../../lib/studentRoutes'
import { formatDateTime } from '../../../lib/courseFormat'
import type { ProfileNavigate } from './LearningCoursePanel'
import CompetencyCharts from './CompetencyCharts'
import type { CourseCompetency } from '../../../services/freeExamService'

const levels: Record<string, string> = { BEGINNER: 'Cơ bản', INTERMEDIATE: 'Trung bình', ADVANCED: 'Nâng cao' }

export default function CourseCompetencyPanel({ competency, onNavigate, compact = false, embedded = false }: {
  competency: ReturnType<typeof useCourseCompetency>; onNavigate: ProfileNavigate; compact?: boolean; embedded?: boolean
}) {
  const { courses, courseId, data, status, errorMessage, reload, changeCourse } = competency
  const options = courses.data ?? []
  const empty = status === 'ready' && data?.examCount === 0
  const picker = <div className="grid max-w-xl gap-2 text-sm font-semibold"><span>Phạm vi đánh giá</span>
    <DropdownField ariaLabel="Phạm vi đánh giá" value={courseId || 'general'} onChange={value => { if (value) changeCourse(value) }} isSearchable options={[
      { id: 'general', label: 'Đánh giá chung · Tất cả đề miễn phí' },
      ...(courseId && !options.some(course => course.id === courseId) ? [{ id: courseId, label: data?.courseTitle ?? 'Khóa đang chọn' }] : []),
      ...options.map(course => ({ id: course.id, label: course.title })),
    ]} />
  </div>
  if (compact && empty) return <Card as="section" aria-label="Đánh giá năng lực" variant="default" padding={embedded ? 'none' : 'lg'} className={embedded ? 'min-w-0 border-0 bg-transparent' : 'min-w-0 rounded-3xl max-[640px]:p-4'}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-bold">Đánh giá năng lực{courseId ? ' theo khóa' : ' chung'}</h2>
        <p className="mt-1 text-sm text-text-secondary">{courseId ? 'Chưa có kết quả đánh giá cho khóa này.' : 'Chưa có kết quả đánh giá chung.'}</p></div>
      <Button size="sm" appearance="outline" className="border-primary-text text-primary-text" onClick={() => onNavigate(studentRoutes.assessments('free', courseId || undefined))}>Làm đề đánh giá<ArrowRight size={16} /></Button>
    </div>
    <div className="mt-3">{picker}</div>
  </Card>
  return <Card as="section" aria-label="Đánh giá năng lực" padding={embedded ? 'none' : 'lg'} className={embedded ? 'min-w-0 space-y-4 border-0 bg-transparent' : 'min-w-0 space-y-4 rounded-3xl p-5 max-[640px]:p-4'}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-lg font-bold">Đánh giá năng lực{courseId ? ' theo khóa' : ' chung'}</h2><p className="mt-1 max-w-3xl text-sm text-text-secondary">Tổng hợp lần thi chính thức đầu tiên đã chấm của mỗi đề đánh giá miễn phí{courseId ? ' thuộc khóa' : ''}.</p></div>
      <Button size="sm" appearance="outline" className="border-primary-text text-primary-text" onClick={() => onNavigate(studentRoutes.assessments('free', courseId || undefined))}>Làm đề miễn phí<ArrowRight size={16} /></Button>
    </div>
    <ResourceState status={courses.status} errorMessage={courses.errorMessage} onRetry={courses.reload} imageSrc="/mascot/03.png" loading={<Skeleton className="h-12" />} error={{ title: 'Không thể tải danh sách khóa để đánh giá' }} />
    {picker}
    <ResourceState status={status} errorMessage={errorMessage} onRetry={reload} imageSrc="/mascot/03.png" loading={<Skeleton className="h-48" />} forbidden={{ title: 'Bạn chưa có quyền xem đánh giá này' }} notFound={{ title: 'Không tìm thấy đánh giá' }} error={{ title: 'Không thể tải đánh giá năng lực' }} />
    {status === 'ready' && data && <>
      {!data.examCount ? <p className="rounded-xl bg-surface-brand px-4 py-3 text-sm text-text-secondary">Chưa có kết quả đánh giá{courseId ? ' cho khóa này' : ' chung'}. Hoàn thành một đề đánh giá chính thức để xem phân tích.</p> : <>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          <Metric label="Đề được tính" value={`${data.examCount} đề`} />
          <Metric label="Tỷ lệ điểm tổng hợp" value={data.overallPercentage == null ? 'Chưa có dữ liệu' : `${data.overallPercentage}%`} />
          <Metric label="Mức năng lực" value={data.level ? levels[data.level] ?? 'Chưa phân loại' : 'Chưa có dữ liệu'} />
        </div>
        <CompetencyCharts data={data} />
        {!compact && <>
          <details><summary className="cursor-pointer font-semibold text-primary-text">Các lượt thi được dùng để đánh giá</summary>
          <CountedExamList exams={data.exams} onNavigate={onNavigate} />
          </details>
        </>}
      </>}
      {!compact && data.pendingExams.length > 0 && <><h3 className="font-semibold">Đề chưa có kết quả thi chính thức</h3><ul className="grid max-h-72 gap-2 overflow-y-auto">{data.pendingExams.map(exam => <li key={exam.quizId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-brand p-3"><div><h4 className="text-sm font-semibold">{exam.quizTitle}</h4>{exam.durationMinutes != null && <p className="text-xs text-text-secondary">{exam.durationMinutes} phút</p>}</div><Button size="sm" appearance="outline" onClick={() => onNavigate(studentRoutes.quiz(exam.quizId))}>Xem đề thi</Button></li>)}</ul></>}
    </>}
  </Card>
}

function CountedExamList({ exams, onNavigate }: { exams: CourseCompetency['exams']; onNavigate: ProfileNavigate }) {
  const listRef = useRef<HTMLUListElement>(null)
  const [maxHeight, setMaxHeight] = useState<number>()
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list || exams.length <= 3) return
    const third = list.children[2]
    if (!third) return
    const measure = () => setMaxHeight(Math.ceil(
      third.getBoundingClientRect().bottom - list.getBoundingClientRect().top + list.scrollTop
    ))
    measure()
    const observer = new ResizeObserver(measure)
    Array.from(list.children).slice(0, 3).forEach(item => observer.observe(item))
    return () => observer.disconnect()
  }, [exams])
  return <ul ref={listRef} aria-label="Đề được tính vào đánh giá" tabIndex={exams.length > 3 ? 0 : undefined}
    style={exams.length > 3 ? { maxHeight } : undefined}
    className="grid gap-2 overflow-y-auto overscroll-y-contain focus-visible:outline-2 focus-visible:outline-focus-ring">
    {exams.map(exam => <li key={exam.attemptId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-card p-3">
      <div><h4 className="text-sm font-semibold">{exam.quizTitle}</h4><p className="mt-1 text-xs text-text-secondary">
        {exam.submittedAt ? formatDateTime(exam.submittedAt) : 'Đã chấm'} · {exam.score}/{exam.maxScore} điểm · {exam.percentage}%
      </p></div>
      <Button size="sm" appearance="outline" onClick={() => onNavigate(studentRoutes.attemptReview(exam.attemptId))}>Xem kết quả</Button>
    </li>)}
  </ul>
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="flex min-w-0 items-center justify-between gap-3 rounded-2xl bg-surface-brand px-4 py-2.5">
    <p className="text-sm text-text-secondary">{label}</p><strong className="shrink-0 text-base text-text-heading">{value}</strong>
  </div>
}
