import { useState } from 'react'
import { dayOfWeekFromDateKey } from '../../../lib/liveScheduleFormat'
import { addLocalDays, localToday, startOfLocalWeek } from '../../../lib/scheduling'
import Button from '../../console/button'
import DateField from '../../console/date-field'
import ConsoleDialog from '../../console/dialog'
import Notice from '../../console/notice'

interface Props {
  busy: boolean
  error: string
  onClose: () => void
  onOpen: (weekStart: string) => void
}

export default function OpenWeekDialog({ busy, error, onClose, onOpen }: Props) {
  const [today] = useState(localToday)
  const [date, setDate] = useState(() => addLocalDays(startOfLocalWeek(today), 7))
  const valid = date > today && dayOfWeekFromDateKey(date) === 'MONDAY'

  return (
    <ConsoleDialog
      open
      title="Mở tuần"
      onClose={onClose}
      dismissable={!busy}
      footer={
        <>
          <Button appearance="outline" onClick={onClose} disabled={busy}>
            Hủy
          </Button>
          <Button onClick={() => onOpen(date)} disabled={busy || !valid}>
            {busy ? 'Đang mở…' : 'Mở tuần'}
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
        <DateField
          label="Ngày thứ Hai"
          value={date}
          onChange={setDate}
          min={addLocalDays(today, 1)}
          isDateUnavailable={(day) => dayOfWeekFromDateKey(day) !== 'MONDAY'}
          disabled={busy}
          invalid={Boolean(date) && !valid}
          required
        />
      </div>
    </ConsoleDialog>
  )
}
