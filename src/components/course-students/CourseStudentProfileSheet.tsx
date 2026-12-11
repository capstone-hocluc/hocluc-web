import { useScheduleResource } from '../../hooks/useScheduleResource'
import { quizTypeLabel } from '../../lib/quiz-types'
import {
  getCourseStudentProfile,
  type CourseStudent,
  type CourseStudentChapterProgress,
  type CourseStudentProfile,
  type CourseStudentScope,
} from '../../services/courseStudentService'
import ConsoleSheet from '../console/sheet'
import Status from '../console/status'
import KeyFacts from '../console/detail/key-facts'
import DetailSection from '../console/detail/detail-section'
import ScheduleResourceState from '../console/schedule/schedule-resource-state'
import { Progress } from '../tailgrids/core/progress'
import { EMPTY, formatDate, formatDateTime } from '../management/crud/crud-format'
import {
  ENROLLMENT_STATUS_LABELS,
  ENROLLMENT_STATUS_TONES,
  ENROLLMENT_TYPE_LABELS,
} from '../management/crud/enrollment-labels'
import { StudentName } from './CourseStudentsPanel'

const LEVELS: Record<string, string> = { BEGINNER: 'Cơ bản', INTERMEDIATE: 'Trung bình', ADVANCED: 'Nâng cao' }

const percent = (value: number | null | undefined) => (value == null ? EMPTY : `${Math.round(value)}%`)

function clampPercent(done: number, total: number) {
  return total > 0 ? Math.round((done / total) * 100) : 0
}

/** Chapters grouped by the course they come from: the course itself first, then the courses it gives. */
function groupByCourse(chapters: CourseStudentChapterProgress[]) {
  const groups: { courseId: string; courseTitle: string; chapters: CourseStudentChapterProgress[] }[] = []
  for (const chapter of chapters) {
    const last = groups[groups.length - 1]
    if (last && last.courseId === chapter.courseId) last.chapters.push(chapter)
    else groups.push({ courseId: chapter.courseId, courseTitle: chapter.courseTitle, chapters: [chapter] })
  }
  return groups
}

function ProfileBody({ profile }: { profile: CourseStudentProfile }) {
  const { enrollment, progress } = profile
  const groups = groupByCourse(profile.chapters)
  const competency = profile.competency

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <StudentName fullName={profile.fullName} avatarUrl={profile.avatarUrl} />
          <Status tone={ENROLLMENT_STATUS_TONES[enrollment.status]}>
            {ENROLLMENT_STATUS_LABELS[enrollment.status]}
          </Status>
        </div>
        {profile.email && <p className="text-sm text-text-secondary">{profile.email}</p>}
      </div>

      <KeyFacts
        facts={[
          { label: 'Ngày ghi danh', value: formatDate(enrollment.enrolledAt), required: true },
          { label: 'Hoạt động gần nhất', value: progress.lastActivityAt ? formatDateTime(progress.lastActivityAt) : 'Chưa học bài nào', required: true },
          { label: 'Hình thức', value: enrollment.type ? ENROLLMENT_TYPE_LABELS[enrollment.type] : null },
          { label: 'Hết hạn', value: enrollment.expiresAt ? formatDate(enrollment.expiresAt) : null },
          { label: 'Hoàn thành lúc', value: enrollment.completedAt ? formatDateTime(enrollment.completedAt) : null },
        ]}
      />

      <DetailSection title="Tiến độ học">
        <div className="flex flex-col gap-1.5">
          <Progress progress={Math.round(progress.percentage)} withLabel className="max-w-none" />
          <p className="text-sm text-text-secondary">
            Đã hoàn thành {progress.completedLessonCount}/{progress.lessonCount} bài học
          </p>
        </div>
        {groups.length === 0 ? (
          <p className="text-sm text-text-subtle">Khóa chưa có bài học nào được mở.</p>
        ) : (
          groups.map((group) => (
            <div key={group.courseId} className="flex flex-col gap-2">
              {groups.length > 1 && (
                <p className="text-xs font-medium tracking-wide text-text-tertiary uppercase">{group.courseTitle}</p>
              )}
              <ul className="flex flex-col gap-2">
                {group.chapters.map((chapter) => (
                  <li key={chapter.chapterId} className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate text-text-primary" title={chapter.title}>
                        {chapter.title}
                      </span>
                      <span className="shrink-0 text-text-secondary tabular-nums">
                        {chapter.completedLessonCount}/{chapter.lessonCount}
                      </span>
                    </div>
                    <Progress
                      progress={clampPercent(chapter.completedLessonCount, chapter.lessonCount)}
                      className="max-w-none"
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </DetailSection>

      <DetailSection title="Bài kiểm tra">
        {profile.quizzes.length === 0 ? (
          <p className="text-sm text-text-subtle">Học viên chưa làm bài kiểm tra nào của khóa.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-card-border">
            {profile.quizzes.map((quiz) => (
              <li key={quiz.quizId} className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-text-primary" title={quiz.title}>
                    {quiz.title}
                  </p>
                  <p className="text-xs text-text-tertiary">
                    {quizTypeLabel(quiz.type)} · {quiz.attemptCount} lần làm · {formatDate(quiz.lastSubmittedAt)}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 text-sm tabular-nums">
                  <span className="font-medium text-text-primary" title="Điểm cao nhất">
                    {percent(quiz.bestPercentage)}
                  </span>
                  {quiz.passed && <Status tone="success">Đạt</Status>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </DetailSection>

      {competency && (
        <DetailSection title="Năng lực qua đề thi thử">
          {competency.examCount === 0 ? (
            <p className="text-sm text-text-subtle">
              Chưa làm đề thi thử nào
              {competency.pendingExams.length > 0 && ` (còn ${competency.pendingExams.length} đề chưa làm)`}.
            </p>
          ) : (
            <>
              <KeyFacts
                facts={[
                  { label: 'Điểm chung', value: percent(competency.overallPercentage), required: true },
                  { label: 'Trình độ', value: competency.level ? (LEVELS[competency.level] ?? competency.level) : null },
                  { label: 'Mạnh nhất', value: competency.strongCategoryName },
                  { label: 'Cần cải thiện', value: competency.weakCategoryName },
                  { label: 'Số đề đã làm', value: String(competency.examCount) },
                ]}
              />
              <ul className="flex flex-col gap-2">
                {competency.categories.map((subject) => (
                  <li key={subject.categoryId} className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate">{subject.categoryName}</span>
                      <span className="shrink-0 text-text-secondary tabular-nums">
                        {subject.correctCount}/{subject.totalCount} câu đúng
                      </span>
                    </div>
                    <Progress progress={Math.round(subject.percentage ?? 0)} className="max-w-none" />
                  </li>
                ))}
              </ul>
            </>
          )}
        </DetailSection>
      )}
    </div>
  )
}

/** One student's learning profile in a course, beside the course's student list. */
export default function CourseStudentProfileSheet({
  scope,
  courseId,
  student,
  onClose,
}: {
  scope: CourseStudentScope
  courseId: string
  student: CourseStudent | null
  onClose: () => void
}) {
  const resource = useScheduleResource(
    student ? `${scope}:course-student:${courseId}:${student.studentId}` : null,
    () => getCourseStudentProfile(scope, courseId, student?.studentId ?? '')
  )
  // Rows of a student closed and reopened stay until the new response arrives; never show another student's.
  const profile = resource.data?.studentId === student?.studentId ? resource.data : null

  return (
    <ConsoleSheet open={!!student} onClose={onClose} title="Hồ sơ học tập">
      <ScheduleResourceState
        skeleton="detail"
        status={profile ? 'ready' : resource.status === 'ready' ? 'loading' : resource.status}
        errorMessage={resource.errorMessage}
        onRetry={resource.reload}
      >
        {profile && <ProfileBody profile={profile} />}
      </ScheduleResourceState>
    </ConsoleSheet>
  )
}
