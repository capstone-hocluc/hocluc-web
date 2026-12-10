import { useState } from 'react'
import { formatDdMmYyyy } from '../../../lib/liveScheduleFormat'
import type { QuotaColumn, SlotCell } from '../../../services/liveWeekService'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Notice from '../../console/notice'
import SelectField from '../../console/select-field'

interface Props {
  quota: QuotaColumn
  cell: SlotCell
  busy: boolean
  error: string
  onClose: () => void
  onAssign: (teacherId: string) => void
}

export default function AssignSlotDialog({ quota, cell, busy, error, onClose, onAssign }: Props) {
  const [teacherId, setTeacherId] = useState(
    () =>
      quota.teachers.find((teacher) => teacher.claimed < teacher.weeklySessions)?.teacherId ?? ''
  )
  const available = quota.teachers.filter((teacher) => teacher.claimed < teacher.weeklySessions)
  return (
    <ConsoleDialog
      open
      title={`Giao ca ${cell.startTime.slice(0, 5)} · ${formatDdMmYyyy(cell.date)}`}
      onClose={onClose}
      dismissable={!busy}
      footer={
        <>
          <Button appearance="outline" disabled={busy} onClick={onClose}>
            Hủy
          </Button>
          <Button disabled={busy || !teacherId} onClick={() => onAssign(teacherId)}>
            {busy ? 'Đang giao…' : 'Giao ca'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {error && (
          <Notice className="border-card-border bg-card-background" tone="danger">
            {error}
          </Notice>
        )}
        <SelectField
          id="week-assignee"
          ariaLabel="Giảng viên"
          value={teacherId}
          onChange={setTeacherId}
          disabled={busy}
          options={available.map((teacher) => ({
            id: teacher.teacherId,
            label: `${teacher.name} (${teacher.claimed}/${teacher.weeklySessions})`,
          }))}
        />
      </div>
    </ConsoleDialog>
  )
}
