import { useState, type FormEvent, type ReactNode } from 'react'
import ConsoleDialog from '../../console/dialog'
import Button from '../../console/button'
import Field, { fieldControlClass, textareaControlClass } from '../../console/form-field'
import SelectField from '../../console/select-field'
import Notice from '../../console/notice'
import DetailSection from '../../console/detail/detail-section'
import {
  LESSON_CONTENT_TYPES,
  saveAdminLesson,
  type LessonAdmin,
  type LessonContentType,
} from '../../../services/lessonAdminService'
import { getFieldErrors } from '../../../lib/errors'
import { crudError, unknownMutation } from './crud-errors'
import LessonSkillsField from './lesson-skills-field'
import LessonVideosField from './lesson-videos-field'

interface Props {
  chapterId: string
  lesson: LessonAdmin | null
  /** The course's subject, whose skills label the lesson. */
  categoryId: string | null
  /** Whether the viewer may label the videos. */
  canLabel: boolean
  onClose: () => void
  onSaved: () => void
}

/** A field made of several buttons: a <label> around them would name each after the whole field and pass clicks on. */
function FieldGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-2">
      <span className="text-sm font-semibold text-text-primary">{label}</span>
      {children}
    </div>
  )
}

export default function LessonEditorDialog({ chapterId, lesson, categoryId, canLabel, onClose, onSaved }: Props) {
  const [contentType, setContentType] = useState<LessonContentType>(lesson?.contentType ?? 'TEXT')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [uncertain, setUncertain] = useState(false)
  // Labelling a video may give the lesson its skills, so they are read again after it.
  const [skillsRead, setSkillsRead] = useState(0)
  // Optional blocks stay folded unless the lesson already uses them.
  const hasOptional = Boolean(
    lesson &&
    (lesson.description ||
      lesson.instructorContent ||
      lesson.instructorNotes ||
      lesson.durationSeconds)
  )

  async function submit(event: FormEvent<HTMLFormElement>) {
    if (busy || uncertain) return
    const data = new FormData(event.currentTarget)
    const duration = String(data.get('durationSeconds') ?? '').trim()
    setBusy(true)
    setError('')
    setFieldErrors({})
    try {
      await saveAdminLesson(chapterId, lesson, {
        title: String(data.get('title') ?? '').trim(),
        description: String(data.get('description') ?? '').trim() || null,
        contentType,
        content: String(data.get('content') ?? '').trim() || null,
        videoUrl: lesson?.videoUrl ?? null,
        durationSeconds: duration ? Number(duration) : null,
        instructorContent: String(data.get('instructorContent') ?? '').trim() || null,
        instructorNotes: String(data.get('instructorNotes') ?? '').trim() || null,
      })
      onSaved()
    } catch (err) {
      setError(crudError(err))
      setFieldErrors(getFieldErrors(err))
      setUncertain(unknownMutation(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ConsoleDialog
      open
      title={lesson ? 'Sửa bài học' : 'Thêm bài học'}
      onClose={onClose}
      onSubmit={(e) => void submit(e)}
      dismissable={!busy}
      footer={
        <>
          <Button appearance="outline" onClick={onClose} disabled={busy}>
            {uncertain ? 'Đóng và kiểm tra' : 'Hủy'}
          </Button>
          <Button type="submit" disabled={busy || uncertain}>
            {busy ? 'Đang lưu...' : 'Lưu bài học'}
          </Button>
        </>
      }
    >
      <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
        {error && (
          <Notice tone="danger">
            <span role="alert">{error}</span>
          </Notice>
        )}
        {uncertain && (
          <Notice tone="warning">
            Chưa rõ kết quả lưu. Đóng form và tải lại danh sách trước khi thử tiếp.
          </Notice>
        )}
        <Field label="Tên bài học">
          <input
            name="title"
            required
            maxLength={500}
            defaultValue={lesson?.title}
            className={fieldControlClass}
            aria-invalid={!!fieldErrors.title}
            placeholder="Nhập tên bài học"
          />
        </Field>
        <Field label="Loại nội dung">
          <SelectField
            ariaLabel="Loại nội dung"
            value={contentType}
            onChange={(value) => setContentType(value as LessonContentType)}
            options={LESSON_CONTENT_TYPES.map((item) => ({ id: item.id, label: item.label }))}
            disabled={busy}
          />
        </Field>
        {lesson && canLabel && (
          <FieldGroup label="Kỹ năng của bài">
            <LessonSkillsField key={skillsRead} lessonId={lesson.id} categoryId={categoryId} />
          </FieldGroup>
        )}
        {(contentType === 'VIDEO' || Boolean(lesson?.labels?.videos.length)) &&
          (lesson ? (
            <FieldGroup label="Video của bài">
              <LessonVideosField
                lessonId={lesson.id}
                categoryId={categoryId}
                canLabel={canLabel}
                onLabelled={() => setSkillsRead((old) => old + 1)}
              />
            </FieldGroup>
          ) : (
            <Notice tone="info">Lưu bài học trước, rồi mở lại để thêm video cho bài.</Notice>
          ))}
        <Field label="Nội dung bài học" hint="Hỗ trợ văn bản/markdown tùy loại nội dung.">
          <textarea
            name="content"
            maxLength={200000}
            defaultValue={lesson?.content ?? ''}
            className={`${textareaControlClass} min-h-40`}
            aria-invalid={!!fieldErrors.content}
            placeholder="Nhập nội dung bài học"
          />
        </Field>
        <DetailSection title="Tùy chọn thêm" collapsible defaultOpen={hasOptional}>
          <Field label="Mô tả">
            <textarea
              name="description"
              maxLength={10000}
              defaultValue={lesson?.description ?? ''}
              className={textareaControlClass}
              placeholder="Nhập mô tả ngắn"
            />
          </Field>
          {contentType === 'VIDEO' && (
            <Field label="Thời lượng (giây)">
              <input
                name="durationSeconds"
                type="number"
                min={0}
                step={1}
                defaultValue={lesson?.durationSeconds ?? ''}
                className={fieldControlClass}
                placeholder="Ví dụ: 600"
              />
            </Field>
          )}
          <Field
            label="Nội dung dành cho giảng viên"
            hint="Chỉ hiển thị cho người dạy, không cho học sinh."
          >
            <textarea
              name="instructorContent"
              maxLength={200000}
              defaultValue={lesson?.instructorContent ?? ''}
              className={textareaControlClass}
              placeholder="Nhập nội dung cho giảng viên"
            />
          </Field>
          <Field label="Ghi chú giảng viên">
            <textarea
              name="instructorNotes"
              maxLength={100000}
              defaultValue={lesson?.instructorNotes ?? ''}
              className={textareaControlClass}
              placeholder="Nhập ghi chú"
            />
          </Field>
        </DetailSection>
        {Object.entries(fieldErrors).map(([field, message]) => (
          <p key={field} role="alert" className="text-sm text-danger">
            {field}: {message}
          </p>
        ))}
      </fieldset>
    </ConsoleDialog>
  )
}
