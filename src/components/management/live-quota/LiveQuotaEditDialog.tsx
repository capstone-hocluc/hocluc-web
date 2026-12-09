import type { FormEvent } from 'react'
import ConsoleDialog from '../../console/dialog'
import Button from '../../console/button'
import DateField from '../../console/date-field'
import Notice from '../../console/notice'
import type { LiveQuota } from '../../../services/liveQuotaService'
import { useLiveQuotaForm } from '../../../hooks/useLiveQuotaForm'
import LiveQuotaTeachersField from './LiveQuotaTeachersField'

interface Props {
  quota: LiveQuota
  weeklyCap: number
  onClose: () => void
  onSaved: (message: string) => void
}

export default function LiveQuotaEditDialog({ quota, weeklyCap, onClose, onSaved }: Props) {
  const f = useLiveQuotaForm(
    {
      courseId: quota.courseId,
      phaseId: quota.phaseId,
      subjectId: quota.subjectId,
      startsOn: quota.startsOn,
      endsOn: quota.endsOn ?? '',
      shares: Object.fromEntries(quota.teachers.map((t) => [t.teacherId, t.weeklySessions])),
    },
    weeklyCap,
    Object.fromEntries(quota.teachers.map((t) => [t.teacherId, t.name]))
  )

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void f.update(quota.id, onSaved)
  }

  return (
    <ConsoleDialog
      open
      onClose={onClose}
      dismissable={!f.busy}
      title="Sửa chỉ tiêu lớp giải đáp"
      maxWidth={560}
      onSubmit={submit}
      footer={
        <>
          <Button type="button" appearance="outline" disabled={f.busy} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={f.busy}>
            {f.busy ? 'Đang lưu…' : 'Lưu'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {f.error && <Notice tone="danger">{f.error}</Notice>}

        <p className="m-0 text-sm text-text-primary">
          <span className="font-medium">{quota.courseTitle}</span>
          <span className="text-text-tertiary">
            {' '}
            · {quota.phaseName} · {quota.subjectName}
          </span>
        </p>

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
          disabled={f.busy}
          onChange={(shares) => f.patch({ shares })}
        />
      </div>
    </ConsoleDialog>
  )
}
