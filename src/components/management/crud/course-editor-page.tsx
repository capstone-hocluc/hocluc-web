import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import Button from '../../console/button'
import Card from '../../console/card'
import DateRangeField from '../../console/date-range-field'
import Field, { fieldControlClass, textareaControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import SelectField from '../../console/select-field'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { cn } from '../../../lib/cn'
import { getFieldErrors } from '../../../lib/errors'
import { getCategories, type Category } from '../../../services/categoryService'
import { getCourseLabels, type CourseLabel } from '../../../services/courseLabelService'
import {
  getCourseTracks,
  trackRoundLabel,
  type CourseTrack,
} from '../../../services/courseTrackService'
import {
  getAdminCourse,
  type CourseAdmin,
  type CourseType,
} from '../../../services/courseAdminService'
import type { CourseContentDraft } from '../../../services/courseContentImportService'
import { getAdminExamYears } from '../../../services/examYearService'
import { crudError, unknownMutation } from './crud-errors'
import CourseCardPreview from './course-card-preview'
import CourseContentField from './course-content-field'
import {
  saveCourseAndExtras,
  videoUploadLabel,
  type SaveStep,
  type VideoUploadProgress,
} from './course-save-steps'
import type { VideoFiles } from './course-content-draft'
import CourseImageField from './course-image-field'
import CourseKindPicker from './course-kind-picker'
import CourseTeachersField, { type PickedTeacher } from './course-teachers-field'
import CourseVideoField from './course-video-field'
import CourseExamSessionPicker from './course-exam-session-picker'
import CourseFormSteps from './course-form-steps'
import { formatExamDate } from './exam-year-labels'

type SectionId = 'info' | 'schedule' | 'sale' | 'teachers' | 'content'
type StageId = 'course' | 'people'

// Two steps by priority: what the course needs to exist first, then who teaches it and what it holds.
const SECTION_STAGE: Record<SectionId, StageId> = {
  info: 'course',
  schedule: 'course',
  sale: 'course',
  teachers: 'people',
  content: 'people',
}

// A section course on several subjects (mock exams, strategy) has no subject of its own.
const MIXED = 'MIXED'
const NO_TRACK = 'NONE'

// Which section holds a field, so a rejected save scrolls to the field the server named.
const FIELD_SECTION: Record<string, SectionId> = {
  courseType: 'info',
  title: 'info',
  description: 'info',
  shortIntroduction: 'info',
  categoryId: 'info',
  labelId: 'info',
  trackId: 'schedule',
  startDate: 'schedule',
  endDate: 'schedule',
  examSessionDate: 'schedule',
  examSessionId: 'schedule',
  imageUrl: 'sale',
  videoUrl: 'sale',
  paid: 'sale',
  price: 'sale',
  estimatedDurationMinutes: 'sale',
}

const FIELD_LABELS: Record<string, string> = {
  courseType: 'Cách bán',
  title: 'Tên khóa học',
  description: 'Mô tả',
  shortIntroduction: 'Giới thiệu ngắn',
  imageUrl: 'Ảnh khóa học',
  videoUrl: 'Video giới thiệu',
  categoryId: 'Môn học',
  labelId: 'Loại khóa',
  price: 'Học phí',
  estimatedDurationMinutes: 'Thời lượng',
  trackId: 'Hướng lộ trình',
  startDate: 'Ngày bắt đầu',
  endDate: 'Ngày kết thúc',
  examSessionDate: 'Ngày thi',
  examSessionId: 'Đợt thi',
}

const STEP_TEXT: Record<SaveStep, string> = {
  course: 'Đang lưu khóa học...',
  teachers: 'Đang lưu giáo viên...',
  videos: 'Đang tải video',
  content: 'Đang lưu nội dung...',
}

const STEP_NAME: Record<SaveStep, string> = {
  course: 'khóa học',
  teachers: 'giáo viên',
  videos: 'video bài học',
  content: 'nội dung',
}

const sectionAnchor = (id: SectionId) => `course-section-${id}`

// Hidden, not unmounted: every step's inputs stay in the form so FormData reads them all on save.
function Stage({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <div hidden={!active} className="flex min-w-0 flex-col gap-4">
      {children}
    </div>
  )
}

function Section({ id, title, children }: { id: SectionId; title: string; children: ReactNode }) {
  return (
    <Card id={sectionAnchor(id)} className="flex scroll-mt-4 flex-col gap-4">
      <h2 className="text-base font-semibold text-text-primary">{title}</h2>
      {children}
    </Card>
  )
}

interface Props {
  /** The course to edit, or null to create one. */
  courseId: string | null
  /** Subject of the rail selection, used when a new course is created from that subject. */
  initialCategoryId?: string
  onClose: () => void
  onSaved: (course: CourseAdmin) => void
}

// The course form as its own page: a new course first picks its kind, then fills two steps (the
// course itself, then its teachers and content) while a card beside it shows it as students will.
export default function CourseEditorPage({ courseId, initialCategoryId, onClose, onSaved }: Props) {
  const course = useScheduleResource(courseId ? `course-detail:${courseId}` : null, () =>
    getAdminCourse(courseId ?? '')
  )
  const categories = useScheduleResource('course-categories', getCategories)
  const labels = useScheduleResource('course-labels', getCourseLabels)
  const tracks = useScheduleResource('course-tracks', getCourseTracks)
  const lists = [categories, labels, tracks]
  const listsReady = lists.every((list) => list.status === 'ready')
  const ready = listsReady && (!courseId || course.status === 'ready')
  const failing = lists.find((list) => list.status === 'error') ?? (courseId ? course : categories)

  return (
    <section className="flex flex-col gap-5">
      <PageHeading
        title={courseId ? 'Sửa khóa học' : 'Tạo khóa học'}
        parent="Khóa học"
        onBack={onClose}
        backLabel={courseId ? 'Quay lại khóa học' : 'Quay lại danh sách khóa'}
      />
      <ScheduleResourceState
        skeleton="detail"
        status={ready ? 'ready' : failing.status}
        errorMessage={failing.errorMessage}
        onRetry={() => {
          lists.forEach((list) => list.reload())
          if (courseId) course.reload()
        }}
      >
        {ready && (
          <CourseEditorForm
            key={course.data?.updatedAt ?? 'new'}
            initial={courseId ? (course.data ?? null) : null}
            categories={categories.data ?? []}
            labels={labels.data ?? []}
            tracks={tracks.data ?? []}
            initialCategoryId={initialCategoryId}
            onClose={onClose}
            onSaved={onSaved}
          />
        )}
      </ScheduleResourceState>
    </section>
  )
}

function CourseEditorForm({
  initial,
  categories,
  labels,
  tracks,
  initialCategoryId,
  onClose,
  onSaved,
}: {
  initial: CourseAdmin | null
  categories: Category[]
  labels: CourseLabel[]
  tracks: CourseTrack[]
  initialCategoryId?: string
  onClose: () => void
  onSaved: (course: CourseAdmin) => void
}) {
  // The saved course: a new one is created by the first save, so a failed later step retries as an edit.
  const [course, setCourse] = useState<CourseAdmin | null>(initial)
  // A new course has no kind until one is picked; the kind cannot change once saved.
  const [courseType, setCourseType] = useState<CourseType | null>(initial?.courseType ?? null)
  const [subject, setSubject] = useState(
    initial ? (initial.categoryId ?? MIXED) : (initialCategoryId ?? '')
  )
  const [labelId, setLabelId] = useState(initial?.labelId ?? '')
  const [title, setTitle] = useState(initial?.title ?? '')
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? '')
  const [shortIntroduction, setShortIntroduction] = useState(initial?.shortIntroduction ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  // One amount: empty or 0 is a free course, anything above is its price.
  const [price, setPrice] = useState(
    initial?.paid && initial.price ? String(Math.round(initial.price)) : ''
  )
  const [trackId, setTrackId] = useState(initial?.trackId ?? NO_TRACK)
  const [dates, setDates] = useState({ from: initial?.startDate ?? '', to: initial?.endDate ?? '' })
  const [sessionIds, setSessionIds] = useState<string[]>(() =>
    (initial?.examSessions?.length
      ? initial.examSessions
      : initial?.examSession
        ? [initial.examSession]
        : []
    ).map((session) => session.id)
  )
  const [teachers, setTeachers] = useState<PickedTeacher[]>(() =>
    [...(initial?.instructors ?? [])]
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((teacher) => ({ id: teacher.instructorId, primary: teacher.primaryInstructor }))
  )
  const [draft, setDraft] = useState<CourseContentDraft | null>(null)
  const [videoFiles, setVideoFiles] = useState<VideoFiles>(() => new Map())
  const uploaded = useRef(new Map<string, string>())
  const examYears = useScheduleResource(
    courseType === 'MAIN' ? 'course-editor-exam-years' : null,
    getAdminExamYears
  )
  const [step, setStep] = useState<{
    step: SaveStep
    detail?: string
    video?: VideoUploadProgress
  } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [uncertain, setUncertain] = useState(false)
  const busy = step !== null
  const [stage, setStage] = useState<StageId>('course')
  const [seen, setSeen] = useState<Set<StageId>>(() => new Set(['course']))

  // A kind brings its selling way, which a saved course keeps.
  function pickKind(id: string) {
    const kind = labels.find((label) => label.id === id)
    setLabelId(id)
    setFields(({ labelId: _gone, ...rest }) => rest)
    if (kind && !course) setCourseType(kind.courseType)
  }

  if (!courseType) {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-text-primary">Chọn loại khóa</h2>
        <CourseKindPicker
          labels={labels.filter((label) => label.active)}
          onPick={(label) => pickKind(label.id)}
        />
      </div>
    )
  }

  const isMain = courseType === 'MAIN'
  const sessions = (examYears.data ?? []).flatMap((year) => year.sessions)
  // The course must end by the earliest chosen sitting.
  const chosenSession = sessions
    .filter((session) => sessionIds.includes(session.id))
    .sort((a, b) => a.examStartDate.localeCompare(b.examStartDate))[0]
  const legacyDate = course?.examSessionDate && !course.examSession ? course.examSessionDate : null
  const track = tracks.find((t) => t.id === trackId) ?? null
  const categoryId = isMain || subject === MIXED || subject === '' ? null : subject
  const amount = Number(price || 0)
  const subjects = categories.filter((c) => c.active || c.id === course?.categoryId)
  // A saved course keeps its selling way, so it may only move to another kind sold the same way.
  const kinds = labels.filter(
    (label) =>
      (label.active || label.id === course?.labelId) &&
      (!course || label.courseType === course.courseType)
  )
  const trackChoices = tracks.filter((t) => t.active || t.id === course?.trackId)

  function openStage(id: StageId) {
    setStage(id)
    setSeen((old) => new Set(old).add(id))
  }

  function scrollTo(id: SectionId) {
    openStage(SECTION_STAGE[id])
    window.requestAnimationFrame(() =>
      document
        .getElementById(sectionAnchor(id))
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    )
  }

  // What a course still lacks before it can be sent for review, counted per step.
  const courseMissing = [
    !title.trim(),
    !shortIntroduction.trim(),
    !description.trim(),
    !imageUrl.trim(),
    !isMain && subject === '',
    isMain && sessionIds.length === 0,
    isMain && (!dates.from || !dates.to),
  ].filter(Boolean).length
  const peopleMissing = teachers.length === 0 ? 1 : 0

  function pickTrack(id: string) {
    setTrackId(id)
    setFields(({ trackId: _gone, ...rest }) => rest)
    // A sitting of another round no longer fits the roadmap.
    const round = tracks.find((t) => t.id === id)?.roundNo ?? null
    if (round != null)
      setSessionIds((ids) =>
        ids.filter((sid) => (sessions.find((s) => s.id === sid)?.roundNo ?? round) === round)
      )
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || uncertain || uploading || !courseType) return
    const form = event.currentTarget
    if (!isMain && subject === '') {
      setFields({ categoryId: 'Chọn một môn, hoặc “Tổng hợp nhiều môn”.' })
      scrollTo('info')
      return
    }
    const invalid = form.querySelector<HTMLInputElement | HTMLTextAreaElement>(
      'input:invalid, textarea:invalid'
    )
    if (invalid) {
      // Only the first step has required inputs; open it so the browser can point at the field.
      openStage('course')
      window.requestAnimationFrame(() => invalid.reportValidity())
      return
    }
    if (draft && draft.errors.length > 0) {
      setError('File nội dung còn lỗi. Sửa trong Excel và chọn lại file, hoặc bỏ nội dung đã nhập.')
      scrollTo('content')
      return
    }
    const data = new FormData(form)
    const text = (name: string) => String(data.get(name) ?? '').trim() || null
    const hours = text('estimatedDurationHours')
    let reached: SaveStep = 'course'
    setError('')
    setFields({})
    try {
      const { course: saved } = await saveCourseAndExtras({
        course,
        request: {
          courseType,
          title: title.trim(),
          description: description.trim() || null,
          shortIntroduction: shortIntroduction.trim() || null,
          imageUrl: imageUrl.trim() || null,
          videoUrl: text('videoUrl'),
          categoryId,
          labelId: labelId || null,
          paid: amount > 0,
          price: amount,
          estimatedDurationMinutes: hours ? Math.round(Number(hours) * 60) : null,
          trackId: isMain && trackId !== NO_TRACK ? trackId : null,
          startDate: isMain ? dates.from || null : (course?.startDate ?? null),
          endDate: isMain ? dates.to || null : (course?.endDate ?? null),
          // Only one exam is taught today, so the field is not shown; a course keeps the one it has.
          targetExam: course?.targetExam ?? 'VNUHCM_DGNL',
          examSessionIds: isMain ? sessionIds : [],
          // A course saved before sittings existed keeps its typed date until a sitting is picked.
          examSessionDate: isMain
            ? sessionIds.length
              ? null
              : legacyDate
            : (course?.examSessionDate ?? null),
          expectedUpdatedAt: course?.updatedAt,
        },
        teachers,
        draft,
        files: videoFiles,
        uploaded: uploaded.current,
        onCourse: setCourse,
        onStep: (next, detail, video) => {
          reached = next
          setStep({ step: next, detail, video })
        },
      })
      onSaved(saved)
    } catch (err) {
      const message = crudError(err)
      if (reached === 'course') {
        setError(message)
        const fieldErrors = getFieldErrors(err)
        setFields(fieldErrors)
        setUncertain(unknownMutation(err))
        const failed = Object.keys(fieldErrors)
          .map((name) => FIELD_SECTION[name])
          .find(Boolean)
        if (failed) scrollTo(failed)
      } else {
        // The course itself is saved; saving again repeats only what did not go through.
        setError(
          `Đã lưu khóa học, nhưng chưa lưu được ${STEP_NAME[reached]}: ${message} Bấm Lưu khóa học để thử lại.`
        )
        if (reached === 'content' || reached === 'videos') scrollTo('content')
        else scrollTo('teachers')
      }
    } finally {
      setStep(null)
    }
  }

  const saveLabel = step
    ? step.video
      ? videoUploadLabel(step.video)
      : `${STEP_TEXT[step.step]}${step.detail ? ` ${step.detail}...` : ''}`
    : course
      ? 'Lưu khóa học'
      : 'Tạo khóa học'

  return (
    <form
      noValidate
      onSubmit={(event) => void submit(event)}
      className="grid w-full items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]"
    >
      <div className="flex min-w-0 flex-col gap-5">
        {error && (
          <Notice tone="danger">
            <span role="alert">
              {error}
              {Object.keys(fields).length > 0 && (
                <span className="mt-1 block">
                  {Object.entries(fields)
                    .map(([field, message]) => `${FIELD_LABELS[field] ?? field}: ${message}`)
                    .join(' · ')}
                </span>
              )}
            </span>
          </Notice>
        )}
        {uncertain && (
          <Notice tone="warning">
            Chưa rõ kết quả lưu. Quay lại và tải lại trang trước khi thử tiếp.
          </Notice>
        )}

        <Card padding="none" className="overflow-hidden">
          <CourseFormSteps
            current={stage}
            onOpen={(id) => openStage(id as StageId)}
            steps={[
              {
                id: 'course',
                label: 'Thông tin khóa',
                missing: courseMissing,
                seen: seen.has('course'),
              },
              {
                id: 'people',
                label: 'Giáo viên & nội dung',
                missing: peopleMissing,
                seen: seen.has('people'),
              },
            ]}
          />
        </Card>

        <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4 border-0 p-0">
          <Stage active={stage === 'course'}>
            <Section id="info" title="Thông tin">
              <div
                className={cn(
                  'grid gap-4',
                  isMain
                    ? 'md:grid-cols-[13rem_minmax(0,1fr)]'
                    : 'md:grid-cols-2 xl:grid-cols-[13rem_13rem_minmax(0,1fr)]'
                )}
              >
                <Field
                  label="Loại khóa"
                  required
                  hint={course ? 'Chỉ đổi sang loại cùng cách bán.' : undefined}
                >
                  <SelectField
                    ariaLabel="Loại khóa"
                    value={labelId}
                    onChange={pickKind}
                    disabled={busy}
                    invalid={!!fields.labelId || !!fields.courseType}
                    placeholder="Chọn loại khóa"
                    options={kinds.map((label) => ({
                      id: label.id,
                      label: `${label.name}${label.active ? '' : ' · Đã ẩn'}`,
                    }))}
                  />
                </Field>
                {!isMain && (
                  <Field label="Môn học" required>
                    <SelectField
                      ariaLabel="Môn học khóa học"
                      value={subject}
                      onChange={(value) => {
                        setSubject(value)
                        setFields(({ categoryId: _gone, ...rest }) => rest)
                      }}
                      disabled={busy}
                      invalid={!!fields.categoryId}
                      placeholder="Chọn môn"
                      options={[
                        ...subjects.map((c) => ({
                          id: c.id,
                          label: `${c.name}${c.active ? '' : ' · Ngừng dùng'}`,
                        })),
                        { id: MIXED, label: 'Tổng hợp nhiều môn' },
                      ]}
                    />
                  </Field>
                )}
                <div className={isMain ? undefined : 'md:col-span-2 xl:col-span-1'}>
                  <Field label="Tên khóa học" required>
                    <input
                      name="title"
                      required
                      maxLength={500}
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      className={fieldControlClass}
                      aria-invalid={!!fields.title}
                    />
                  </Field>
                </div>
              </div>
              <Field label="Giới thiệu ngắn" required>
                <textarea
                  name="shortIntroduction"
                  maxLength={10000}
                  rows={2}
                  value={shortIntroduction}
                  onChange={(event) => setShortIntroduction(event.target.value)}
                  className={cn(textareaControlClass, 'min-h-12')}
                  aria-invalid={!!fields.shortIntroduction}
                />
              </Field>
              <Field label="Mô tả" required>
                <textarea
                  name="description"
                  maxLength={50000}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={4}
                  className={cn(textareaControlClass, 'min-h-24')}
                  aria-invalid={!!fields.description}
                />
              </Field>
            </Section>

            {isMain && (
              <Section id="schedule" title="Thời gian">
                <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-[13rem_16rem_minmax(0,1fr)]">
                  <Field label="Hướng lộ trình">
                    <SelectField
                      ariaLabel="Hướng lộ trình"
                      value={trackId}
                      onChange={pickTrack}
                      disabled={busy}
                      invalid={!!fields.trackId}
                      options={[
                        { id: NO_TRACK, label: 'Chưa đặt' },
                        ...trackChoices.map((t) => ({
                          id: t.id,
                          label: `${t.name} · ${trackRoundLabel(t.roundNo)}${t.active ? '' : ' · Đã ẩn'}`,
                        })),
                      ]}
                    />
                  </Field>
                  <Field label="Đợt thi" required>
                    <CourseExamSessionPicker
                      years={examYears.data}
                      loading={examYears.status === 'loading' || examYears.status === 'idle'}
                      value={sessionIds}
                      onChange={(ids) => {
                        setSessionIds(ids)
                        setFields(({ examSessionId: _gone, ...rest }) => rest)
                      }}
                      roundNo={track?.roundNo ?? null}
                      current={
                        course?.examSessions ?? (course?.examSession ? [course.examSession] : [])
                      }
                      legacyDate={legacyDate}
                      disabled={busy}
                      invalid={!!fields.examSessionId}
                    />
                  </Field>
                  <div className="md:col-span-2 xl:col-span-1">
                    <DateRangeField
                      label="Thời gian khóa học"
                      names={['startDate', 'endDate']}
                      value={dates}
                      onChange={setDates}
                      disabled={busy}
                      invalid={!!fields.startDate || !!fields.endDate}
                      max={chosenSession?.examStartDate}
                      markRequired
                      showSummary
                      hint={
                        chosenSession
                          ? `Kết thúc trước ngày thi ${formatExamDate(chosenSession.examStartDate)}.`
                          : undefined
                      }
                    />
                  </div>
                </div>
              </Section>
            )}

            <Section id="sale" title="Ảnh & giá">
              <div className="grid items-start gap-4 xl:grid-cols-2">
                <CourseImageField
                  name="imageUrl"
                  defaultValue={course?.imageUrl ?? ''}
                  disabled={busy}
                  required
                  onChange={setImageUrl}
                  onUploadingChange={setUploading}
                />
                <CourseVideoField
                  name="videoUrl"
                  defaultValue={course?.videoUrl ?? ''}
                  disabled={busy}
                  onUploadingChange={setUploading}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Học phí (VND)"
                  hint={amount > 0 ? undefined : 'Để trống là khóa miễn phí.'}
                >
                  <input
                    name="price"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={19}
                    placeholder="Miễn phí"
                    value={price ? Number(price).toLocaleString('vi-VN') : ''}
                    onChange={(event) =>
                      setPrice(event.target.value.replace(/\D/g, '').replace(/^0+/, ''))
                    }
                    className={fieldControlClass}
                    aria-invalid={!!fields.price}
                  />
                </Field>
                <Field
                  label="Thời lượng học (giờ)"
                  hint="Ước tính, hiện ở mục “Thời lượng” của khóa."
                >
                  <input
                    name="estimatedDurationHours"
                    type="number"
                    inputMode="decimal"
                    min={0.5}
                    max={1600}
                    step={0.5}
                    defaultValue={
                      course?.estimatedDurationMinutes ? course.estimatedDurationMinutes / 60 : ''
                    }
                    className={fieldControlClass}
                    aria-invalid={!!fields.estimatedDurationMinutes}
                  />
                </Field>
              </div>
            </Section>
          </Stage>

          <Stage active={stage === 'people'}>
            <Section id="teachers" title="Giáo viên">
              <CourseTeachersField
                subjectId={categoryId}
                subjectName={categories.find((c) => c.id === categoryId)?.name ?? null}
                value={teachers}
                onChange={setTeachers}
                disabled={busy}
              />
            </Section>

            <Section id="content" title="Nội dung">
              <CourseContentField
                draft={draft}
                files={videoFiles}
                onDraftChange={setDraft}
                onFilesChange={setVideoFiles}
                disabled={busy}
                appending={!!course}
                uploading={
                  step?.step === 'videos' && step.video
                    ? { fileName: step.detail ?? '', progress: step.video }
                    : null
                }
              />
            </Section>
          </Stage>
        </fieldset>

        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-3 rounded-xl border border-card-border bg-card px-5 py-3 shadow-sm">
          <Button appearance="ghost" onClick={onClose} disabled={busy}>
            {uncertain ? 'Quay lại và kiểm tra' : 'Hủy'}
          </Button>
          {stage === 'people' && (
            <Button appearance="outline" onClick={() => openStage('course')} disabled={busy}>
              Quay lại
            </Button>
          )}
          <Button
            type="submit"
            appearance={stage === 'people' ? 'fill' : 'outline'}
            disabled={busy || uncertain || uploading}
          >
            {saveLabel}
          </Button>
          {stage === 'course' && (
            <Button onClick={() => openStage('people')} disabled={busy}>
              Tiếp tục
            </Button>
          )}
        </div>
      </div>

      <aside className="lg:sticky lg:top-4">
        <CourseCardPreview
          course={{
            courseType,
            title,
            shortIntroduction,
            description,
            imageUrl,
            price: amount,
            categoryName: categories.find((c) => c.id === categoryId)?.name ?? null,
            labelName: labels.find((label) => label.id === labelId)?.name ?? null,
            startDate: dates.from,
            endDate: dates.to,
          }}
        />
      </aside>
    </form>
  )
}
