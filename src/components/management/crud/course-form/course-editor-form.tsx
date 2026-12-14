import { useRef, useState, type FormEvent } from 'react'
import Button from '../../../console/button'
import Card from '../../../console/card'
import DateRangeField from '../../../console/date-range-field'
import Field, { fieldControlClass, textareaControlClass } from '../../../console/form-field'
import Notice from '../../../console/notice'
import SelectField from '../../../console/select-field'
import { useScheduleResource } from '../../../../hooks/useScheduleResource'
import { cn } from '../../../../lib/cn'
import { getFieldErrors } from '../../../../lib/errors'
import type { Category } from '../../../../services/categoryService'
import type { CourseLabel } from '../../../../services/courseLabelService'
import { trackRoundLabel, type CourseTrack } from '../../../../services/courseTrackService'
import { type CourseAdmin, type CourseType } from '../../../../services/courseAdminService'
import type { CourseContentDraft } from '../../../../services/courseContentImportService'
import { getAdminExamYears } from '../../../../services/examYearService'
import { crudError, unknownMutation } from '../crud-errors'
import CourseCardPreview from '../course-card-preview'
import CourseContentField from '../course-content-field'
import {
  saveCourseAndExtras,
  videoUploadLabel,
  type SaveStep,
  type VideoUploadProgress,
} from '../course-save-steps'
import type { VideoFiles } from '../course-content-draft'
import CourseImageField from '../course-image-field'
import CourseTeachersField, { type PickedTeacher } from '../course-teachers-field'
import CourseVideoField from '../course-video-field'
import CourseExamSessionPicker from '../course-exam-session-picker'
import { formatExamDate } from '../exam-year-labels'
import { COURSE_ENTRY_LEVEL_LABELS } from '../../../../lib/courseFormat'
import type { CourseEntryLevel } from '../../../../services/courseService'

import {
  FIELD_SECTION,
  MIXED,
  NO_TRACK,
  SECTION_STAGE,
  STAGES,
  sectionAnchor,
  type SectionId,
  type StageId,
} from './course-form-sections'
import CourseContentSection from './course-content-section'
import CourseStageBadge from './course-stage-badge'
import {
  ConsoleTabs,
  ConsoleTabsContent,
  ConsoleTabsList,
  ConsoleTabsTrigger,
} from '../../../console/tabs'
import { ChevronDown } from '../../../console/icons'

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
  entryLevel: 'Trình độ đầu vào',
  targetScore: 'Điểm đầu ra hướng tới',
}

const NO_ENTRY_LEVEL = 'NONE'
const ENTRY_LEVEL_OPTIONS = [
  { id: NO_ENTRY_LEVEL, label: 'Chưa đặt' },
  ...Object.entries(COURSE_ENTRY_LEVEL_LABELS).map(([id, label]) => ({ id, label })),
]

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

export default function CourseEditorForm({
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
  const firstKind = labels.find((label) => label.active)
  const [courseType, setCourseType] = useState<CourseType | null>(
    initial?.courseType ?? firstKind?.courseType ?? null
  )
  const [subject, setSubject] = useState(
    initial ? (initial.categoryId ?? MIXED) : (initialCategoryId ?? '')
  )
  const [labelId, setLabelId] = useState(initial ? (initial.labelId ?? '') : (firstKind?.id ?? ''))
  const [title, setTitle] = useState(initial?.title ?? '')
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? '')
  const [shortIntroduction, setShortIntroduction] = useState(initial?.shortIntroduction ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  // One amount: empty or 0 is a free course, anything above is its price.
  const [price, setPrice] = useState(
    initial?.paid && initial.price ? String(Math.round(initial.price)) : ''
  )
  const [trackId, setTrackId] = useState(initial?.trackId ?? NO_TRACK)
  const [entryLevel, setEntryLevel] = useState<string>(initial?.entryLevel ?? NO_ENTRY_LEVEL)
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
  const [readingWorkbook, setReadingWorkbook] = useState(false)
  const [videoFiles, setVideoFiles] = useState<VideoFiles>(() => new Map())
  const uploaded = useRef(new Map<File, string>())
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
  const additional = useRef<HTMLDetailsElement>(null)

  // A kind brings its selling way, which a saved course keeps.
  function pickKind(id: string) {
    const kind = labels.find((label) => label.id === id)
    setLabelId(id)
    setFields(({ labelId: _gone, ...rest }) => rest)
    if (kind && !course) setCourseType(kind.courseType)
  }

  if (!courseType) {
    return (
      <Notice tone="warning">
        Chưa có loại khóa nào đang dùng. Quản trị viên thêm ở trang Loại khóa.
      </Notice>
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
    setStage(isMain ? 'course' : id)
  }

  function scrollTo(id: SectionId) {
    openStage(SECTION_STAGE[id])
    if (id === 'additional' && additional.current) additional.current.open = true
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
  const teachersMissing = teachers.length === 0 ? 1 : 0
  // A saved course may have lessons already; a new one has only what is imported here.
  const contentMissing =
    !course && !draft?.chapters.some((chapter) => chapter.lessons.length > 0) ? 1 : 0
  const stages: StageId[] = isMain ? ['course'] : STAGES
  const activeStage = isMain ? 'course' : stage
  const stageIndex = stages.indexOf(activeStage)
  const lastStage = stageIndex === stages.length - 1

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
    if (busy || uncertain || uploading || readingWorkbook || !courseType) return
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
      if (additional.current?.contains(invalid)) additional.current.open = true
      window.requestAnimationFrame(() => invalid.reportValidity())
      return
    }
    if (!isMain && draft && draft.errors.length > 0) {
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
          ...(isMain ? {
            entryLevel: entryLevel === NO_ENTRY_LEVEL ? null : (entryLevel as CourseEntryLevel),
            targetScore: text('targetScore') ? Number(text('targetScore')) : null,
          } : {}),
          expectedUpdatedAt: course?.updatedAt,
        },
        teachers,
        draft: isMain ? null : draft,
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
      className="flex w-full flex-col gap-5"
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

        <ConsoleTabs value={activeStage} onValueChange={(id) => openStage(id as StageId)}>
          <ConsoleTabsList className="px-0">
            <ConsoleTabsTrigger value="course">
              Thông tin khóa
              <CourseStageBadge missing={courseMissing} />
            </ConsoleTabsTrigger>
            {!isMain && (
              <ConsoleTabsTrigger value="teachers">
                Giáo viên
                <CourseStageBadge missing={teachersMissing} />
              </ConsoleTabsTrigger>
            )}
            {!isMain && (
              <ConsoleTabsTrigger value="content">
                Nội dung
                <CourseStageBadge missing={contentMissing} />
              </ConsoleTabsTrigger>
            )}
          </ConsoleTabsList>
          <Card padding="none" className="rounded-t-none border-t-0">
            <fieldset disabled={busy} className="@container min-w-0 border-0 p-5">
              <ConsoleTabsContent value="course" className="pt-0">
                <div
                  id={sectionAnchor('info')}
                  className="grid scroll-mt-4 items-start gap-5 @2xl:grid-cols-[17rem_minmax(0,1fr)]"
                >
                  <div id={sectionAnchor('sale')} className="scroll-mt-4">
                    <CourseImageField
                      name="imageUrl"
                      defaultValue={course?.imageUrl ?? ''}
                      disabled={busy}
                      required
                      onChange={setImageUrl}
                      onUploadingChange={setUploading}
                    >
                      <CourseCardPreview
                        course={{
                          courseType,
                          title,
                          shortIntroduction,
                          description,
                          price: amount,
                          categoryName: categories.find((c) => c.id === categoryId)?.name ?? null,
                          labelName: labels.find((label) => label.id === labelId)?.name ?? null,
                          startDate: dates.from,
                          endDate: dates.to,
                        }}
                      />
                    </CourseImageField>
                  </div>
                  <div className="grid items-start gap-4 @md:grid-cols-2">
                    <div className="@md:col-span-2">
                      <Field label="Tên khóa học" required>
                        <input
                          name="title"
                          required
                          maxLength={500}
                          value={title}
                          onChange={(event) => setTitle(event.target.value)}
                          className={fieldControlClass}
                          aria-invalid={!!fields.title}
                          placeholder="Nhập tên khóa học"
                        />
                      </Field>
                    </div>
                    <Field
                      label="Loại khóa"
                      required
                      hint={
                        course ? (
                          <span className="text-sm">Chỉ đổi sang loại cùng cách bán.</span>
                        ) : undefined
                      }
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
                    <Field label="Học phí (VND)">
                      <input
                        name="price"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={19}
                        placeholder="Để trống nếu miễn phí"
                        value={price ? Number(price).toLocaleString('vi-VN') : ''}
                        onChange={(event) =>
                          setPrice(event.target.value.replace(/\D/g, '').replace(/^0+/, ''))
                        }
                        className={fieldControlClass}
                        aria-invalid={!!fields.price}
                      />
                    </Field>
                    <div className="@md:col-span-2">
                      <Field label="Giới thiệu ngắn" required>
                        <textarea
                          name="shortIntroduction"
                          maxLength={10000}
                          rows={2}
                          value={shortIntroduction}
                          onChange={(event) => setShortIntroduction(event.target.value)}
                          className={cn(textareaControlClass, 'min-h-12')}
                          aria-invalid={!!fields.shortIntroduction}
                          placeholder="Nhập giới thiệu ngắn"
                        />
                      </Field>
                    </div>
                  </div>
                </div>

                <div
                  id={sectionAnchor('schedule')}
                  className="grid scroll-mt-4 items-start gap-4 border-t border-card-border pt-5 @md:grid-cols-2"
                >
                  {isMain ? (
                    <>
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
                            course?.examSessions ??
                            (course?.examSession ? [course.examSession] : [])
                          }
                          legacyDate={legacyDate}
                          disabled={busy}
                          invalid={!!fields.examSessionId}
                        />
                      </Field>
                      <DateRangeField
                        label="Thời gian khóa học"
                        names={['startDate', 'endDate']}
                        value={dates}
                        onChange={setDates}
                        disabled={busy}
                        invalid={!!fields.startDate || !!fields.endDate}
                        max={chosenSession?.examStartDate}
                        markRequired
                        className="[&>span]:text-sm"
                        hint={
                          chosenSession
                            ? `Kết thúc trước ngày thi ${formatExamDate(chosenSession.examStartDate)}.`
                            : undefined
                        }
                      />
                      <Field label="Trình độ đầu vào">
                        <SelectField
                          ariaLabel="Trình độ đầu vào"
                          value={entryLevel}
                          onChange={(value) => {
                            setEntryLevel(value)
                            setFields(({ entryLevel: _gone, ...rest }) => rest)
                          }}
                          disabled={busy}
                          invalid={!!fields.entryLevel}
                          options={ENTRY_LEVEL_OPTIONS}
                        />
                      </Field>
                      <Field label="Điểm đầu ra hướng tới">
                        <input
                          name="targetScore"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={1200}
                          step={1}
                          placeholder="Ví dụ: 900"
                          defaultValue={course?.targetScore ?? ''}
                          className={fieldControlClass}
                          aria-invalid={!!fields.targetScore}
                        />
                      </Field>
                    </>
                  ) : (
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
                  <Field label="Thời lượng học (giờ)">
                    <input
                      name="estimatedDurationHours"
                      type="number"
                      inputMode="decimal"
                      placeholder="Ví dụ: 40"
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

                <details
                  ref={additional}
                  id={sectionAnchor('additional')}
                  className="group scroll-mt-4 border-t border-card-border pt-3"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg py-1 text-sm font-semibold text-text-primary focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                    Mô tả và video giới thiệu
                    <ChevronDown aria-hidden="true" size={18} className="group-open:rotate-180" />
                  </summary>
                  <div className="mt-4 flex flex-col gap-4">
                    <Field label="Mô tả" required>
                      <textarea
                        name="description"
                        maxLength={50000}
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        rows={4}
                        className={cn(textareaControlClass, 'min-h-24')}
                        aria-invalid={!!fields.description}
                        placeholder="Nhập mô tả khóa học"
                      />
                    </Field>
                    <CourseVideoField
                      name="videoUrl"
                      defaultValue={course?.videoUrl ?? ''}
                      disabled={busy}
                      onUploadingChange={setUploading}
                    />
                  </div>
                </details>
              </ConsoleTabsContent>

              {!isMain && (
                <ConsoleTabsContent value="teachers" className="pt-0">
                  <CourseContentSection id="teachers">
                    <CourseTeachersField
                      subjectId={categoryId}
                      subjectName={categories.find((c) => c.id === categoryId)?.name ?? null}
                      value={teachers}
                      onChange={setTeachers}
                      disabled={busy}
                    />
                  </CourseContentSection>
                </ConsoleTabsContent>
              )}

              {!isMain && (
                <ConsoleTabsContent value="content" className="pt-0">
                  <CourseContentSection id="content">
                    <CourseContentField
                      draft={draft}
                      files={videoFiles}
                      onDraftChange={setDraft}
                      onFilesChange={setVideoFiles}
                      reading={readingWorkbook}
                      onReadingChange={setReadingWorkbook}
                      disabled={busy}
                      appending={!!course}
                      course={{ categoryId, title, shortIntroduction, description }}
                      uploading={
                        step?.step === 'videos' && step.video
                          ? { fileName: step.detail ?? '', progress: step.video }
                          : null
                      }
                    />
                  </CourseContentSection>
                </ConsoleTabsContent>
              )}
            </fieldset>

            <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-3 rounded-b-xl border-t border-card-border bg-card-background px-5 py-3">
              <Button appearance="ghost" onClick={onClose} disabled={busy}>
                {uncertain ? 'Quay lại và kiểm tra' : 'Hủy'}
              </Button>
              {stageIndex > 0 && (
                <Button
                  appearance="outline"
                  onClick={() => openStage(stages[stageIndex - 1])}
                  disabled={busy}
                >
                  Quay lại
                </Button>
              )}
              <Button
                type="submit"
                appearance={lastStage ? 'fill' : 'outline'}
                disabled={busy || uncertain || uploading || readingWorkbook}
              >
                {saveLabel}
              </Button>
              {!lastStage && (
                <Button onClick={() => openStage(stages[stageIndex + 1])} disabled={busy}>
                  Tiếp tục
                </Button>
              )}
            </div>
          </Card>
        </ConsoleTabs>
      </div>
    </form>
  )
}
