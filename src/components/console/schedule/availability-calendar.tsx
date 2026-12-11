import { useState, type ReactNode } from 'react'
import LiveWeekGrid from './live-week-grid'
import Button from '../button'
import { ChevronLeft, ChevronRight } from '../icons'
import type { ConsoleLiveClass } from '../../../services/liveClassService'
import type { RegisteredSlot } from '../../../services/availabilityRegistrationService'
import { addLocalDays, localDateTimeToInstant, startOfLocalWeek } from '../../../lib/scheduling'
import { formatTimeRangeFromInstants, formatWeekRangeLabel } from '../../../lib/liveScheduleFormat'

export default function AvailabilityCalendar({ startDate, endDate, slots, busy = [], heading }: {
  startDate: string; endDate: string; slots: RegisteredSlot[]; busy?: ConsoleLiveClass[]; heading?: ReactNode
}) {
  const [offset, setOffset] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const firstWeek = startOfLocalWeek(startDate)
  const lastWeek = startOfLocalWeek(endDate)
  const week = [addLocalDays(firstWeek, offset * 7), lastWeek].sort()[0]
  const free: ConsoleLiveClass[] = slots.map((slot, index) => {
    const [sh, sm] = slot.startTime.split(':').map(Number)
    const [eh, em] = slot.endTime.split(':').map(Number)
    return { id: `free-${index}`, title: 'Giờ rảnh đã đăng ký', status: 'SCHEDULED',
      startTime: localDateTimeToInstant(slot.date, sh, sm), endTime: localDateTimeToInstant(slot.date, eh, em) }
  })
  const classes = [...free, ...busy.map((item) => ({ ...item, needsAttention: true }))]
  const selected = classes.find((item) => item.id === selectedId)
  return (
    <section aria-label="Lịch rảnh đã đăng ký" className="min-w-0 overflow-hidden rounded-xl border border-card-border bg-card-background">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-card-border px-3 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          {heading}
          <span className="text-xs text-text-secondary">Xanh: giờ rảnh · Cam: đã có lịch dạy</span>
        </div>
        <div className="flex items-center gap-2">
          <Button size="icon" appearance="outline" aria-label="Tuần trước của lịch rảnh" disabled={week <= firstWeek} onClick={() => setOffset(offset - 1)}><ChevronLeft size={16} /></Button>
          <span className="text-sm text-text-primary">{formatWeekRangeLabel(week)}</span>
          <Button size="icon" appearance="outline" aria-label="Tuần sau của lịch rảnh" disabled={week >= lastWeek} onClick={() => setOffset(offset + 1)}><ChevronRight size={16} /></Button>
        </div>
      </header>
      <LiveWeekGrid bare showLegend={false} mode="management" weekStart={week} classes={classes}
        selectedId={selectedId} onSelect={(item) => setSelectedId(item.id)} secondaryText={(item) => item.id.startsWith('free-') ? 'Có thể xếp live' : 'Đã có lịch dạy'} />
      {selected && <p className="border-t border-card-border px-3 py-2 text-sm text-text-secondary">{selected.title} · {formatTimeRangeFromInstants(selected.startTime, selected.endTime)}</p>}
    </section>
  )
}
