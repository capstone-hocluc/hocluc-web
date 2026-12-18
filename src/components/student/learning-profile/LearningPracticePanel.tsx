import { useState } from 'react'
import { usePageResource } from '../../../hooks/usePageResource'
import type { useCourseCompetency } from '../../../hooks/useCourseCompetency'
import { getFreeExams } from '../../../services/freeExamService'
import { getQuizAttemptHistory } from '../../../services/assessmentService'
import { studentRoutes } from '../../../lib/studentRoutes'
import { formatDateTime } from '../../../lib/courseFormat'
import ResourceState from '../common/ResourceState'
import MascotState from '../../common/MascotState'
import Card from '../../ui/Card'
import Button from '../../ui/Button'
import DropdownField from '../../ui/DropdownField'
import Skeleton from '../../ui/Skeleton'
import Notice from '../../ui/Notice'
import type { ProfileNavigate } from './LearningCoursePanel'

export default function LearningPracticePanel({ onNavigate, competency }: {
  onNavigate: ProfileNavigate
  competency: ReturnType<typeof useCourseCompetency>
}) {
  const { courseId, courses, changeCourse } = competency
  const options = courses.data ?? []
  return <Card as="section" aria-label="Lịch sử thi thử miễn phí" className="min-w-0 space-y-3 rounded-3xl p-5 max-[640px]:p-4">
    <h2 className="text-lg font-bold">Lịch sử thi thử miễn phí</h2>
    <p className="text-sm text-text-secondary">Xem lại mọi lượt làm đề miễn phí, kể cả các lần thi lại.</p>
    <div className="grid max-w-xl gap-2 text-sm font-semibold"><span>Phạm vi đánh giá</span>
      <DropdownField ariaLabel="Phạm vi lịch sử thi thử miễn phí" value={courseId || 'general'} isSearchable
        onChange={value => { if (value) changeCourse(value) }} options={[
          { id: 'general', label: 'Đánh giá chung · Tất cả đề miễn phí' },
          ...(courseId && !options.some(course => course.id === courseId) ? [{ id: courseId, label: 'Khóa đang chọn' }] : []),
          ...options.map(course => ({ id: course.id, label: course.title })),
        ]} />
    </div>
    <ExamHistory key={courseId} courseId={courseId} onNavigate={onNavigate} />
  </Card>
}

function ExamHistory({ courseId, onNavigate }: { courseId: string; onNavigate: ProfileNavigate }) {
  const history = usePageResource(async () => {
    const exams = await getFreeExams(courseId || undefined)
    const rows: { exam: typeof exams[number]; attempt: Awaited<ReturnType<typeof getQuizAttemptHistory>>[number] }[] = []
    let failed = 0
    for (let offset = 0; offset < exams.length; offset += 6) {
      await Promise.all(exams.slice(offset, offset + 6).map(async exam => {
        try {
          const attempts = await getQuizAttemptHistory(exam.id)
          rows.push(...attempts.map(attempt => ({ exam, attempt })))
        } catch {
          failed++
        }
      }))
    }
    rows.sort((a, b) => Date.parse(b.attempt.submittedAt || b.attempt.startedAt) - Date.parse(a.attempt.submittedAt || a.attempt.startedAt))
    return { rows, failed }
  }, [courseId])
  return <>
    <ResourceState status={history.status} errorMessage={history.errorMessage} onRetry={history.reload}
      imageSrc="/mascot/03.png" loading={<Skeleton className="h-32" />} error={{ title: 'Không thể tải lịch sử thi thử miễn phí' }} />
    {history.status === 'ready' && history.data && <>
      {history.data.failed > 0 && <Notice tone="warning">Chưa tải được lịch sử của {history.data.failed} đề.
        <Button size="sm" appearance="outline" onClick={history.reload}>Thử lại</Button></Notice>}
      {history.data.rows.length ? <ul aria-label="Tất cả lượt thi thử miễn phí" tabIndex={0}
        className="grid max-h-96 gap-2 overflow-y-auto overscroll-y-contain pr-2">
        {history.data.rows.map(({ exam, attempt }) => <li key={attempt.attemptId}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line-card px-4 py-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold">{exam.title}</h3>
            <p className="mt-1 text-xs text-text-secondary">Lần {attempt.attemptNumber}
              {attempt.mode === 'PRACTICE' ? ' · Luyện tập' : attempt.mode === 'EXAM' ? ' · Thi chính thức' : ''}
              {attempt.previousVersion ? ' · Đề trước khi sửa' : ''} · {formatDateTime(attempt.submittedAt || attempt.startedAt)}
              {' · '}{attempt.status === 'GRADED' ? 'Đã chấm' : attempt.status === 'IN_PROGRESS' ? 'Đang làm' : 'Đã kết thúc'}</p>
            {attempt.status === 'GRADED' && <p className="mt-1 text-sm font-semibold text-primary-text">{attempt.percentage}%
              {attempt.maxScore != null ? ` · ${attempt.score}/${attempt.maxScore} điểm` : ''}</p>}
          </div>
          {attempt.status === 'GRADED' ? <Button size="sm" appearance="outline" onClick={() => onNavigate(studentRoutes.attemptReview(attempt.attemptId))}>Xem kết quả</Button>
            : attempt.status === 'IN_PROGRESS' ? <Button size="sm" appearance="outline" onClick={() => onNavigate(attempt.previousVersion
              ? studentRoutes.placementAttempt(attempt.attemptId) : studentRoutes.quizAttempt(exam.id, attempt.attemptId))}>Tiếp tục làm bài</Button> : null}
        </li>)}
      </ul> : history.data.failed === 0 && <MascotState imageSrc="/mascot/03.png" title="Bạn chưa có lịch sử thi thử miễn phí trong phạm vi này" />}
    </>}
  </>
}
