import type { FormEvent } from 'react'
import ConsoleDialog from '../../console/dialog'
import Button from '../../console/button'
import DateField from '../../console/date-field'
import Notice from '../../console/notice'
import SelectField from '../../console/select-field'
import type { Course } from '../../../services/courseService'
import { useLiveQuotaForm } from '../../../hooks/useLiveQuotaForm'
import LiveQuotaTeachersField from './LiveQuotaTeachersField'

interface Props {
  courses: Course[]
  weeklyCap: number
  onClose: () => void
  onSaved: (message: string) => void
}

export default function LiveQuotaCreateDialog({ courses, weeklyCap, onClose, onSaved }: Props) {
  const f = useLiveQuotaForm({}, weeklyCap)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void f.create(onSaved)
  }

  return (
    <ConsoleDialog
      open
      onClose={onClose}
      dismissable={!f.busy}
      title="Tạo chỉ tiêu lớp giải đáp"
      maxWidth={560}
      onSubmit={submit}
      footer={
        <>
          <Button type="button" appearance="outline" disabled={f.busy} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={f.busy}>
            {f.busy ? 'Đang lưu…' : 'Tạo chỉ tiêu'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {f.error && <Notice tone="danger">{f.error}</Notice>}

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-text-primary">Khóa học</span>
          <SelectField
            ariaLabel="Khóa học"
            value={f.form.courseId}
            onChange={f.setCourseId}
            disabled={f.busy}
            options={[
              { id: '', label: 'Chọn khóa học' },
              ...courses.map((course) => ({ id: course.id, label: course.title })),
            ]}
          />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-text-primary">Giai đoạn</span>
          <SelectField
            ariaLabel="Giai đoạn"
            value={f.form.phaseId}
            onChange={f.setPhaseId}
            disabled={f.busy || !f.form.courseId}
            options={[
              { id: '', label: 'Chọn giai đoạn' },
              ...f.options.phases.map((phase) => ({ id: phase.id, label: phase.name })),
            ]}
          />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-text-primary">Môn</span>
          <SelectField
            ariaLabel="Môn học"
            value={f.form.subjectId}
            onChange={f.setSubjectId}
            disabled={f.busy || !f.form.courseId}
            options={[
              { id: '', label: 'Chọn môn học' },
              ...f.options.subjects.map((subject) => ({ id: subject.id, label: subject.name })),
            ]}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <DateField
            label="Bắt đầu"
            value={f.form.startsOn}
            onChange={(startsOn) => f.patch({ startsOn })}
            disabled={f.busy}
            required
          />
          <DateField
            label="Kết thúc"
            value={f.form.endsOn}
            onChange={(endsOn) => f.patch({ endsOn })}
            disabled={f.busy}
            min={f.form.startsOn}
          />
        </div>

        <LiveQuotaTeachersField
          teachers={f.teachers}
          loading={f.teachersLoading}
          shares={f.form.shares}
          weeklyCap={weeklyCap}
          disabled={f.busy || !f.form.subjectId}
          onChange={(shares) => f.patch({ shares })}
        />
      </div>
    </ConsoleDialog>
  )
}
