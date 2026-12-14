import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { cn } from '../../../lib/cn'
import Button from '../../console/button'
import Panel from '../../console/panel'
import Notice from '../../console/notice'
import Status from '../../console/status'
import ConfirmDialog from '../../console/confirm-dialog'
import DetailHeader from '../../console/detail/detail-header'
import {
  ConsoleTabs,
  ConsoleSubTabsList,
  ConsoleSubTabsTrigger,
  ConsoleTabsContent,
  ConsoleTabsList,
  ConsoleTabsTrigger,
} from '../../console/tabs'
import { ArrowLeft, Pencil, Send } from '../../console/icons'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { useCurrentUser } from '../../../hooks/useCurrentUser'
import { ApiError } from '../../../lib/api'
import { formatDuration, formatEntryLevel } from '../../../lib/courseFormat'
import {
  getAdminCourse,
  mutateCourse,
  rejectCourseReview,
  type CourseAdmin,
} from '../../../services/courseAdminService'
import { getContentSections } from '../../../services/contentSectionService'
import type { ChapterAdmin } from '../../../services/chapterAdminService'
import CoursePhasesPanel from './course-phases-panel'
import CourseSectionsPanel from './course-sections-panel'
import { assignSectionPhase } from '../../../services/courseAdminService'
import CourseInstructorsPanel from './course-instructors-panel'
import CourseReviewsPanel from './course-reviews-panel'
import CourseStudentsPanel from '../../course-students/CourseStudentsPanel'
import ClassOutcomeProgressPanel from '../../course-students/outcome-progress/ClassOutcomeProgressPanel'
import CourseContentPanel from './course-content-panel'
import CourseOutcomesPanel from './course-outcomes-panel'
import ContentSectionsPanel from './content-sections-panel'
import CourseCover from './course-cover'
import CourseRejectDialog from './course-reject-dialog'
import CourseStepper from './course-stepper'
import { courseSteps, firstBlocker, type CourseStep, type CourseStepTab } from './course-steps'
import { useCourseLessonReadiness } from './use-course-lesson-readiness'
import {
  COURSE_STATUS_LABELS,
  COURSE_STATUS_TONES,
  courseKindName,
  REVIEW_STATE_LABELS,
  REVIEW_STATE_TONES,
  type CourseMutation,
} from './course-labels'
import { crudError, unknownMutation } from './crud-errors'
import { ACTION_COPY, runReviewAction, type ReviewAction } from './course-review-actions'
import { examSessionLabel, formatExamDate } from './exam-year-labels'

const dateTime = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(
        new Date(value)
      )
    : ''

function courseStatusLine(
  course: CourseAdmin,
  { waiting, readOnly, hint }: { waiting: boolean; readOnly: boolean; hint?: CourseStep }
): { tone: 'info' | 'warning' | 'neutral'; body: ReactNode } | null {
  if (course.status === 'PUBLISHED') {
    return readOnly
      ? null
      : {
          tone: 'neutral',
          body: 'Khóa đang bán. Muốn sửa thông tin khóa, hãy lưu trữ khóa trước rồi gửi duyệt lại.',
        }
  }
  if (waiting) {
    return {
      tone: 'info',
      body: `Chờ duyệt${course.reviewRequestedByName ? ` — gửi bởi ${course.reviewRequestedByName}` : ''}${
        course.reviewRequestedAt ? ` lúc ${dateTime(course.reviewRequestedAt)}` : ''
      }.`,
    }
  }
  if (course.reviewState === 'REJECTED') {
    return {
      tone: 'warning',
      body: (
        <div className="flex flex-col gap-1">
          <strong>
            Khóa bị trả lại
            {course.reviewedByName ? ` bởi ${course.reviewedByName}` : ''}
            {course.reviewedAt ? ` lúc ${dateTime(course.reviewedAt)}` : ''}
          </strong>
          {course.reviewNote && <span className="whitespace-pre-line">{course.reviewNote}</span>}
          <span>Sửa theo góp ý rồi gửi duyệt lại.</span>
        </div>
      ),
    }
  }
  if (hint?.note) {
    return {
      tone: 'neutral',
      body: (
        <>
          <strong className="font-medium text-text-primary">Tiếp theo: {hint.title}.</strong>{' '}
          {hint.note}
        </>
      ),
    }
  }
  return null
}

export default function CourseDetailScreen({
  id,
  readOnly,
  onBack,
  onEdit,
  initialTab = 'overview',
  initialNotice = '',
}: {
  id: string
  readOnly: boolean
  onBack: () => void
  /** Opens the course form for this course. */
  onEdit: () => void
  initialTab?: CourseStepTab
  /** Result of what was done just before arriving, e.g. the form that saved this course. */
  initialNotice?: string
}) {
  const { profile } = useCurrentUser()
  const resource = useScheduleResource(`course-detail:${id}`, () => getAdminCourse(id))
  const sectionsResource = useScheduleResource(`content-sections:${id}`, () =>
    getContentSections(id)
  )
  const [tab, setTab] = useState<CourseStepTab | 'instructors' | 'students' | 'progress' | 'reviews'>(initialTab)
  const [overviewTab, setOverviewTab] = useState('info')
  // Teachers teach; moderating what students wrote is for staff, managers and administrators.
  const canModerateReviews = profile?.role !== undefined && profile.role !== 'TEACHER'
  // Staff, managers and administrators see who studies every course; teachers read their own classes elsewhere.
  const canSeeStudents = canModerateReviews
  const [chapters, setChapters] = useState<ChapterAdmin[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(initialNotice)
  const [removing, setRemoving] = useState<{ resource: string; label: string } | null>(null)
  const [action, setAction] = useState<ReviewAction | null>(null)
  const [rejecting, setRejecting] = useState(false)

  const course = resource.data
  const reloadContent = useCallback(() => sectionsResource.reload(), [sectionsResource])
  function refreshImportedContent() {
    setChapters(null)
    reloadContent()
    resource.reload()
  }
  // Backend field when present (it knows per-subject reviewers); otherwise the roles that always review.
  const canReview =
    course?.canReview ?? (profile?.role === 'ADMINISTRATOR' || profile?.role === 'MANAGER')
  const hasRoadmapCourses = course?.courseType === 'MAIN' && course.sections.length > 0
  const hasLessons = useCourseLessonReadiness(
    course && course.status !== 'PUBLISHED' && (!readOnly || canReview) && !hasRoadmapCourses
      ? chapters
      : null
  )

  const steps = useMemo(
    () => (course ? courseSteps(course, hasLessons, canReview) : []),
    [course, hasLessons, canReview]
  )
  const blocker = firstBlocker(steps)

  // Runs one request; a stale copy (409) or an unknown outcome reloads so the next click is on fresh data.
  async function run<T>(request: () => Promise<T>, success: string) {
    if (busy) return false
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await request()
      setNotice(success)
      resource.reload()
      return true
    } catch (err) {
      setError(crudError(err))
      if (unknownMutation(err) || (err instanceof ApiError && err.status === 409)) {
        setNotice(
          unknownMutation(err)
            ? 'Chưa rõ kết quả thao tác. Đã yêu cầu tải lại để kiểm tra.'
            : 'Khóa vừa được người khác thay đổi. Đã tải lại, hãy kiểm tra rồi thử lại.'
        )
        resource.reload()
      }
      return false
    } finally {
      setBusy(false)
    }
  }

  const mutate: CourseMutation = (target, method, body) =>
    run(() => mutateCourse(id, target, method, body), 'Đã lưu thay đổi.')
  const remove = (target: string, label: string) => {
    setError('')
    setRemoving({ resource: target, label })
  }

  // Content edits move the course's version, so a review step always starts from the latest copy.
  async function confirmAction(current: ReviewAction) {
    if (await run(() => runReviewAction(current, id), ACTION_COPY[current].done)) setAction(null)
  }

  const canAct = !readOnly || canReview
  const goTo = (target: CourseStepTab) => setTab(target)
  const isMain = course?.courseType === 'MAIN'
  const waiting = course?.reviewState === 'PENDING'

  const hint = canAct && !waiting ? steps.find((step) => step.state === 'current') : undefined
  // One line under the steps: what is happening now, or what to do next.
  const statusLine = course
    ? courseStatusLine(course, { waiting: !!waiting, readOnly, hint })
    : null

  function primaryActions(current: CourseAdmin) {
    if (!canAct) return null
    // Reviewers act on review state even where the console is view-only for course content.
    if (current.status === 'PUBLISHED') {
      return (
        <>
          <Button appearance="outline" disabled={busy} onClick={() => setAction('archive')}>
            Lưu trữ
          </Button>
        </>
      )
    }
    // Staff waiting on a review has nothing to do; the status chip says so.
    if (waiting && !canReview) return null
    if (waiting) {
      return (
        <>
          <Button
            appearance="outline"
            variant="danger"
            disabled={busy}
            onClick={() => setRejecting(true)}
          >
            Trả lại
          </Button>
          <Button
            disabled={busy || !!blocker}
            aria-describedby="course-action-reason"
            onClick={() => setAction('approve')}
          >
            Duyệt và bán
          </Button>
        </>
      )
    }
    return (
      <>
        {canReview ? (
          <Button
            disabled={busy || !!blocker}
            aria-describedby="course-action-reason"
            onClick={() => setAction('sell')}
          >
            Bán khóa
          </Button>
        ) : (
          <Button
            disabled={busy || !!blocker}
            aria-describedby="course-action-reason"
            onClick={() => setAction('submit')}
          >
            <Send size={16} />
            Gửi duyệt
          </Button>
        )}
      </>
    )
  }

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button appearance="ghost" onClick={onBack} disabled={busy}>
          <ArrowLeft size={16} />
          Danh sách khóa
        </Button>
      </div>
      {notice && (
        <Notice tone="info">
          <span role="status">{notice}</span>
        </Notice>
      )}
      {error && !action && !rejecting && !removing && (
        <Notice tone="danger">
          <span role="alert">{error}</span>
        </Notice>
      )}
      <ScheduleResourceState
        skeleton="detail"
        status={resource.status}
        errorMessage={resource.errorMessage}
        onRetry={resource.reload}
      >
        {course && (
          <>
            <Panel className="overflow-hidden">
              <div className="flex min-w-0 items-start gap-4">
                <CourseCover
                  imageUrl={course.imageUrl}
                  title={course.title}
                  categoryName={course.categoryName}
                  className="w-24 shrink-0 text-2xl sm:w-28 sm:text-3xl"
                />
                <DetailHeader
                  className="min-w-0 flex-1"
                  title={course.title}
                  subtitle={[
                    courseKindName(course),
                    course.categoryName ?? 'Chưa phân loại',
                    course.paid
                      ? `${new Intl.NumberFormat('vi-VN').format(course.price ?? 0)} đ`
                      : 'Miễn phí',
                  ].join(' · ')}
                  chips={
                    course.status !== 'PUBLISHED' && course.reviewState !== 'NONE' ? (
                      <Status tone={REVIEW_STATE_TONES[course.reviewState]}>
                        {REVIEW_STATE_LABELS[course.reviewState]}
                      </Status>
                    ) : (
                      <Status tone={COURSE_STATUS_TONES[course.status]}>
                        {COURSE_STATUS_LABELS[course.status]}
                      </Status>
                    )
                  }
                  actions={
                    <>
                      {!readOnly && (
                        <Button appearance="outline" onClick={onEdit} disabled={busy}>
                          <Pencil size={16} />
                          Sửa thông tin
                        </Button>
                      )}
                      {primaryActions(course)}
                    </>
                  }
                />
              </div>
              {/* A live course has finished the route; keep the steps only while something is left. */}
              {canAct && course.status !== 'PUBLISHED' && (
                <div className="mt-5 border-t border-card-border pt-3">
                  <CourseStepper steps={steps} onGo={goTo} />
                </div>
              )}
              {course.status !== 'PUBLISHED' && statusLine && (
                <div
                  id={hint ? 'course-action-reason' : undefined}
                  className={cn(
                    '-mx-5 -mb-5 mt-4 border-t px-5 py-3 text-sm',
                    statusLine.tone === 'warning'
                      ? 'border-transparent bg-badge-warning-background text-badge-warning-text'
                      : statusLine.tone === 'info'
                        ? 'border-transparent bg-badge-blue-background text-badge-blue-text'
                        : 'border-card-border bg-background-gray-secondary/50 text-text-secondary'
                  )}
                >
                  {statusLine.body}
                </div>
              )}
            </Panel>
            {course.status === 'PUBLISHED' && statusLine && (
              <Notice tone="info">{statusLine.body}</Notice>
            )}

            <ConsoleTabs value={tab} onValueChange={(value) => setTab(value as typeof tab)}>
              <ConsoleTabsList aria-label="Nội dung khóa học">
                <ConsoleTabsTrigger value="overview">Tổng quan</ConsoleTabsTrigger>
                <ConsoleTabsTrigger value="content">Nội dung</ConsoleTabsTrigger>
                {isMain && (
                  <ConsoleTabsTrigger value="gifts">Khóa trong lộ trình</ConsoleTabsTrigger>
                )}
                <ConsoleTabsTrigger value="instructors">Giảng viên</ConsoleTabsTrigger>
                {canSeeStudents && <ConsoleTabsTrigger value="students">Học viên</ConsoleTabsTrigger>}
                {canSeeStudents && <ConsoleTabsTrigger value="progress">Tiến bộ lớp</ConsoleTabsTrigger>}
                {canModerateReviews && (
                  <ConsoleTabsTrigger value="reviews">Đánh giá</ConsoleTabsTrigger>
                )}
              </ConsoleTabsList>

              <ConsoleTabsContent value="overview">
                <ConsoleTabs value={overviewTab} onValueChange={setOverviewTab} className="flex flex-col">
                  <ConsoleSubTabsList aria-label="Tổng quan khóa học">
                    <ConsoleSubTabsTrigger value="info">Thông tin khóa</ConsoleSubTabsTrigger>
                    <ConsoleSubTabsTrigger value="outcomes">
                      Chuẩn đầu ra (CLO)
                    </ConsoleSubTabsTrigger>
                  </ConsoleSubTabsList>
                  <ConsoleTabsContent value="info">
                    <Panel>
                      <dl className="grid gap-4 text-sm sm:grid-cols-2 xl:grid-cols-3">
                        <div>
                          <dt className="text-text-tertiary">Thời lượng dự kiến</dt>
                          <dd className="mt-1 font-medium text-text-primary">
                            {course.estimatedDurationMinutes
                              ? formatDuration(course.estimatedDurationMinutes * 60)
                              : 'Chưa nhập'}
                          </dd>
                        </div>
                        {isMain && (
                          <>
                            <div>
                              <dt className="text-text-tertiary">Trình độ đầu vào</dt>
                              <dd className="mt-1 font-medium text-text-primary">
                                {formatEntryLevel(course.entryLevel) || 'Chưa nhập'}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-text-tertiary">Điểm đầu ra hướng tới</dt>
                              <dd className="mt-1 font-medium text-text-primary">
                                {course.targetScore != null ? `${course.targetScore}/1200` : 'Chưa nhập'}
                              </dd>
                            </div>
                          </>
                        )}
                        {(course.examSession || course.examSessionDate) && (
                          <div>
                            <dt className="text-text-tertiary">Đợt thi</dt>
                            <dd className="mt-1 font-medium text-text-primary">
                              {course.examSession
                                ? (course.examSessions?.length
                                    ? course.examSessions
                                    : [course.examSession]
                                  ).map((session) => (
                                    <span key={session.id} className="block">
                                      {examSessionLabel(session)}
                                    </span>
                                  ))
                                : formatExamDate(course.examSessionDate)}
                            </dd>
                          </div>
                        )}
                      </dl>
                      {course.shortIntroduction && (
                        <p className="mt-4 max-w-prose text-sm text-text-secondary">
                          {course.shortIntroduction}
                        </p>
                      )}
                      {course.description && course.description !== course.shortIntroduction && (
                        <p className="mt-3 max-w-prose whitespace-pre-line text-sm text-text-secondary">
                          {course.description}
                        </p>
                      )}
                    </Panel>
                  </ConsoleTabsContent>
                  <ConsoleTabsContent value="outcomes">
                    <CourseOutcomesPanel
                      courseId={course.id}
                      readOnly={readOnly}
                      onImported={refreshImportedContent}
                    />
                  </ConsoleTabsContent>
                </ConsoleTabs>
              </ConsoleTabsContent>

              <ConsoleTabsContent value="content">
                {isMain && (
                  <>
                    <CoursePhasesPanel
                      course={course}
                      readOnly={readOnly}
                      busy={busy}
                      mutate={mutate}
                      remove={remove}
                      error={error}
                    />
                    <ScheduleResourceState
                      status={sectionsResource.status}
                      errorMessage={sectionsResource.errorMessage}
                      onRetry={sectionsResource.reload}
                    >
                      <ContentSectionsPanel
                        courseId={course.id}
                        sections={sectionsResource.data ?? []}
                        phases={course.phases}
                        readOnly={readOnly}
                        onChanged={() => {
                          reloadContent()
                          resource.reload()
                        }}
                      />
                    </ScheduleResourceState>
                  </>
                )}
                <CourseContentPanel
                  courseId={course.id}
                  categoryId={course.categoryId}
                  readOnly={readOnly}
                  title="Chương và bài học"
                  isOnSale={course.status === 'PUBLISHED'}
                  sections={sectionsResource.data ?? []}
                  onChapters={setChapters}
                  onChange={reloadContent}
                  onImported={refreshImportedContent}
                />
              </ConsoleTabsContent>

              {isMain && (
                <ConsoleTabsContent value="gifts">
                  <CourseSectionsPanel
                    assignPhase={(linkId, phaseId) =>
                      run(() => assignSectionPhase(id, linkId, phaseId), 'Đã lưu thay đổi.')
                    }
                    course={course}
                    readOnly={readOnly}
                    busy={busy}
                    mutate={mutate}
                    remove={remove}
                  />
                </ConsoleTabsContent>
              )}

              <ConsoleTabsContent value="instructors">
                <CourseInstructorsPanel
                  course={course}
                  readOnly={readOnly}
                  busy={busy}
                  mutate={mutate}
                  remove={remove}
                />
              </ConsoleTabsContent>

              {canSeeStudents && (
                <ConsoleTabsContent value="students">
                  {/* Loaded only once opened, like the reviews. */}
                  {tab === 'students' && <CourseStudentsPanel scope="admin" courseId={course.id} />}
                </ConsoleTabsContent>
              )}

              {canSeeStudents && (
                <ConsoleTabsContent value="progress">
                  {tab === 'progress' && <ClassOutcomeProgressPanel courseId={course.id} />}
                </ConsoleTabsContent>
              )}

              {canModerateReviews && (
                <ConsoleTabsContent value="reviews">
                  {/* Loaded only once opened: most visits to a course never look at its reviews. */}
                  {tab === 'reviews' && <CourseReviewsPanel courseId={course.id} />}
                </ConsoleTabsContent>
              )}
            </ConsoleTabs>
          </>
        )}
      </ScheduleResourceState>

      {action && course && (
        <ConfirmDialog
          title={ACTION_COPY[action].title}
          description={
            <>
              {course.title}. {ACTION_COPY[action].body}
              {error && (
                <span role="alert" className="mt-2 block text-danger">
                  {error}
                </span>
              )}
            </>
          }
          cancelLabel="Hủy"
          confirmLabel={ACTION_COPY[action].confirm}
          busy={busy}
          onCancel={() => setAction(null)}
          onConfirm={() => void confirmAction(action)}
        />
      )}
      {rejecting && course && (
        <CourseRejectDialog
          courseTitle={course.title}
          busy={busy}
          error={error}
          onCancel={() => setRejecting(false)}
          onSubmit={async (note) => {
            if (
              await run(
                async () => rejectCourseReview(await getAdminCourse(id), note),
                'Đã trả lại khóa kèm lý do.'
              )
            )
              setRejecting(false)
          }}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="Gỡ khỏi khóa học?"
          description={
            <>
              {removing.label}. Backend sẽ kiểm tra quyền và dữ liệu liên quan.
              {error && (
                <span role="alert" className="mt-2 block text-danger">
                  {error}
                </span>
              )}
            </>
          }
          cancelLabel="Hủy"
          confirmLabel="Xác nhận gỡ"
          variant="danger"
          busy={busy}
          onCancel={() => setRemoving(null)}
          onConfirm={async () => {
            if (await mutate(removing.resource, 'DELETE')) setRemoving(null)
          }}
        />
      )}
    </section>
  )
}
