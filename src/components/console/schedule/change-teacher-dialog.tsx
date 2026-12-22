import { useState, type FormEvent } from 'react'
import ConsoleDialog from '../dialog'
import SelectField from '../select-field'
import Notice from '../notice'
import Button from '../button'
import { fieldControlClass } from '../form-field'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import type { ConsoleLiveClass } from '../../../services/liveClassService'
import { getEligibleTeachers } from '../../../services/liveProgramService'
import type { UserSummary } from '../../../services/userService'

interface Props {
  liveClass: ConsoleLiveClass
  /** Every active teacher: offered only for a class that has no subject to filter by. */
  teachers: UserSummary[]
  busy: boolean
  errorMessage: string
  onClose: () => void
  onSubmit: (teacherId: string) => void
}

function teacherLabel(t: UserSummary) {
  return t.displayName || [t.firstName, t.lastName].filter(Boolean).join(' ') || t.email
}

export default function ChangeTeacherDialog({
  liveClass,
  teachers: allTeachers,
  busy,
  errorMessage,
  onClose,
  onSubmit,
}: Props) {
  // the current teacher is not a substitute, so nothing is chosen until the manager picks one
  const [teacherId, setTeacherId] = useState('')
  const [localError, setLocalError] = useState('')
  // a class of a subject is given only to a teacher who may teach it (the list the weekly live program offers)
  const subjectId = liveClass.subjectId ?? ''
  const eligible = useScheduleResource(subjectId ? `substitute-teachers:${subjectId}` : null, () => getEligibleTeachers(subjectId))
  const candidates = subjectId
    ? (eligible.data ?? []).map((t) => ({ id: t.teacherId, label: t.name }))
    : allTeachers.map((t) => ({ id: t.id, label: teacherLabel(t) }))
  const teachers = candidates.filter((t) => t.id !== liveClass.teacherId)
  const loading = Boolean(subjectId) && (eligible.status === 'idle' || eligible.status === 'loading')
  const loadError =
    eligible.status === 'error' ? eligible.errorMessage
      : eligible.status === 'forbidden' ? 'Bạn không có quyền xem giảng viên của môn này.'
        : ''
  const placeholder = loading
    ? 'Đang tải giảng viên…'
    : teachers.length === 0
      ? 'Không có giảng viên khác dạy được môn này'
      : 'Chọn giảng viên'

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!teacherId) {
      setLocalError('Vui lòng chọn giảng viên.')
      return
    }
    setLocalError('')
    onSubmit(teacherId)
  }

  return (
    <ConsoleDialog
      open
      onClose={onClose}
      dismissable={!busy}
      title="Đổi giảng viên"
      maxWidth={480}
      onSubmit={handleSubmit}
      footer={
        <>
          <Button type="button" appearance="outline" disabled={busy} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={busy || !teacherId}>
            {busy ? 'Đang lưu…' : 'Xác nhận đổi'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {(localError || errorMessage || loadError) && <Notice tone="danger">{localError || errorMessage || loadError}</Notice>}
        <p className="m-0 text-sm font-medium text-text-primary">{liveClass.title}</p>
        {liveClass.subjectName && <p className="m-0 text-sm text-text-secondary">Môn {liveClass.subjectName}</p>}
        <label className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
          Giảng viên dạy thay
          <SelectField
            ariaLabel="Giảng viên dạy thay"
            value={teacherId}
            onChange={setTeacherId}
            disabled={busy || !teachers.length}
            placeholder={placeholder}
            triggerClassName={fieldControlClass}
            options={teachers}
          />
        </label>
      </div>
    </ConsoleDialog>
  )
}
