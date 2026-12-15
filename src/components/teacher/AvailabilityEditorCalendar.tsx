import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import Button from '../console/button'
import SelectField from '../console/select-field'
import { ChevronLeft, ChevronRight, Plus } from '../console/icons'
import { addLocalDays, startOfLocalWeek } from '../../lib/scheduling'
import { formatDdMmYyyy, formatWeekRangeLabel, WEEKDAYS_ORDERED } from '../../lib/liveScheduleFormat'
import { cn } from '../../lib/cn'
import type { RegisteredSlot } from '../../services/availabilityRegistrationService'
import { clockMinutes, minuteClock } from './availability-slots'

const STEP = 15
const ROW_HEIGHT = 16
const COLUMNS = 'grid grid-cols-[52px_repeat(7,minmax(0,1fr))]'
type Selection = { date: string; anchor: number; minute: number; pointerId: number }

interface Props {
  startDate: string
  endDate: string
  slots: RegisteredSlot[]
  disabled: boolean
  onAdd: (slot: RegisteredSlot) => void
  onEdit: (slot: RegisteredSlot, index: number | null) => void
  onRepeat: (week: string) => void
}

/** Dated free time: drag within a day, or use a cell's arrow keys and Enter. */
export default function AvailabilityEditorCalendar({ startDate, endDate, slots, disabled, onAdd, onEdit, onRepeat }: Props) {
  const firstWeek = startOfLocalWeek(startDate)
  const lastWeek = startOfLocalWeek(endDate)
  const [week, setWeek] = useState(firstWeek)
  const [range, setRange] = useState('evening')
  const [painting, setPainting] = useState<Selection | null>(null)
  const drag = useRef<Selection | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const [focus, setFocus] = useState<{ date: string; minute: number } | null>(null)
  const dates = Array.from({ length: 7 }, (_, index) => addLocalDays(week, index))
  const inWeek = slots.filter(slot => slot.date >= week && slot.date <= dates[6])
  const startHour = range === 'all' ? 0 : Math.min(17, ...inWeek.map(slot => Math.floor(clockMinutes(slot.startTime) / 60)))
  const endHour = range === 'all' ? 24 : Math.max(23, ...inWeek.map(slot => Math.ceil(clockMinutes(slot.endTime) / 60)))
  const startMinute = startHour * 60
  const endMinute = endHour * 60
  const rows = (endMinute - startMinute) / STEP
  const minutes = Array.from({ length: rows }, (_, index) => startMinute + index * STEP)
  const activeFocus = focus && dates.includes(focus.date) && focus.minute >= startMinute && focus.minute < endMinute
    ? focus : { date: dates.find(date => date >= startDate && date <= endDate) ?? dates[0], minute: Math.max(startMinute, Math.min(19 * 60, endMinute - STEP)) }
  const slotAt = (date: string, start: number, end: number): RegisteredSlot => ({ date, startTime: minuteClock(start), endTime: minuteClock(Math.min(end, 1439)) })
  const pointerMinute = (event: PointerEvent<HTMLDivElement>) => Math.max(startMinute, Math.min(endMinute - STEP,
    startMinute + Math.floor((event.clientY - event.currentTarget.getBoundingClientRect().top) / ROW_HEIGHT) * STEP))

  function begin(event: PointerEvent<HTMLDivElement>, date: string) {
    if (disabled || event.button !== 0 || !event.isPrimary || date < startDate || date > endDate) return
    if (event.target instanceof Element && event.target.closest('[data-free-slot]')) return
    event.preventDefault()
    const minute = pointerMinute(event)
    drag.current = { date, anchor: minute, minute, pointerId: event.pointerId }
    setPainting(drag.current)
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return
    drag.current = { ...drag.current, minute: pointerMinute(event) }
    setPainting(drag.current)
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    const selection = drag.current
    if (!selection || selection.pointerId !== event.pointerId) return
    drag.current = null
    setPainting(null)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    const start = Math.min(selection.anchor, selection.minute)
    const end = Math.max(selection.anchor, selection.minute) + STEP
    if (selection.anchor === selection.minute) onEdit(slotAt(selection.date, start, Math.min(start + 120, endMinute)), null)
    else onAdd(slotAt(selection.date, start, end))
  }

  function keyboard(event: KeyboardEvent<HTMLButtonElement>, date: string, minute: number) {
    let nextDate = date
    let nextMinute = minute
    if (event.key === 'ArrowUp') nextMinute -= STEP
    else if (event.key === 'ArrowDown') nextMinute += STEP
    else if (event.key === 'ArrowLeft') nextDate = addLocalDays(date, -1)
    else if (event.key === 'ArrowRight') nextDate = addLocalDays(date, 1)
    else return
    event.preventDefault()
    const target = root.current?.querySelector<HTMLButtonElement>(`[data-date="${nextDate}"][data-minute="${nextMinute}"]`)
    if (target && !target.disabled) target.focus()
  }

  return <section aria-label="Calendar đăng ký lịch rảnh" className="overflow-hidden rounded-xl border border-card-border bg-card-background">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-card-border px-3 py-2.5">
      <div className="flex items-center gap-2">
        <Button size="icon" appearance="outline" aria-label="Tuần trước của đăng ký" disabled={week <= firstWeek} onClick={() => setWeek(addLocalDays(week, -7))}><ChevronLeft size={16} /></Button>
        <span className="min-w-40 text-center text-sm font-medium text-text-primary">{formatWeekRangeLabel(week)}</span>
        <Button size="icon" appearance="outline" aria-label="Tuần sau của đăng ký" disabled={week >= lastWeek} onClick={() => setWeek(addLocalDays(week, 7))}><ChevronRight size={16} /></Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <SelectField ariaLabel="Giờ hiển thị lịch rảnh" value={range} onChange={setRange} className="w-32" options={[{ id: 'evening', label: 'Buổi tối' }, { id: 'all', label: 'Cả ngày' }]} />
        <Button size="sm" appearance="outline" disabled={disabled || !inWeek.length || week >= lastWeek} onClick={() => onRepeat(week)}>Lặp các tuần sau</Button>
        <Button size="sm" appearance="outline" disabled={disabled} onClick={() => onEdit(slotAt(dates.find(date => date >= startDate && date <= endDate) ?? startDate, 19 * 60, 21 * 60), null)}><Plus size={14} />Thêm khung giờ</Button>
      </div>
    </header>
    <div ref={root} className="max-h-[520px] overflow-auto app-scroll">
      <div className="min-w-[700px]">
        <div className={cn(COLUMNS, 'sticky top-0 z-20 border-b border-card-border bg-card-background')}>
          <span className="self-end pb-2 text-center text-xs text-text-tertiary">Giờ VN</span>
          {dates.map((date, index) => <div key={date} className={cn('py-2 text-center text-xs text-text-tertiary', (date < startDate || date > endDate) && 'opacity-40')}>
            {WEEKDAYS_ORDERED[index].short}<strong className="mt-0.5 block text-sm font-semibold text-text-primary">{date.slice(8)}</strong>
          </div>)}
        </div>
        <div className={COLUMNS}>
          <div className="relative" style={{ height: rows * ROW_HEIGHT }}>
            {Array.from({ length: endHour - startHour }, (_, index) => startHour + index).map(hour => <span key={hour} className="absolute right-2 text-xs text-text-tertiary" style={{ top: (hour * 60 - startMinute) / STEP * ROW_HEIGHT }}>{minuteClock(hour * 60)}</span>)}
          </div>
          {dates.map(date => {
            const outside = date < startDate || date > endDate
            const selected = painting?.date === date ? slotAt(date, Math.min(painting.anchor, painting.minute), Math.max(painting.anchor, painting.minute) + STEP) : null
            const blockStyle = (slot: RegisteredSlot) => ({ top: (clockMinutes(slot.startTime) - startMinute) / STEP * ROW_HEIGHT,
              height: Math.max(ROW_HEIGHT, (clockMinutes(slot.endTime) - clockMinutes(slot.startTime)) / STEP * ROW_HEIGHT) })
            return <div key={date} className={cn('relative border-l border-card-border', outside && 'bg-background-gray-secondary', !disabled && !outside && 'touch-none')}
              role="group" aria-label={formatDdMmYyyy(date)} onPointerDown={event => begin(event, date)} onPointerMove={move} onPointerUp={finish}
              onPointerCancel={() => { drag.current = null; setPainting(null) }}>
              {minutes.map(minute => <button key={minute} type="button" data-date={date} data-minute={minute}
                aria-label={`Chọn giờ rảnh ${formatDdMmYyyy(date)} ${minuteClock(minute)}`} disabled={disabled || outside}
                tabIndex={activeFocus.date === date && activeFocus.minute === minute ? 0 : -1}
                onFocus={() => setFocus({ date, minute })} onKeyDown={event => keyboard(event, date, minute)}
                onClick={event => { if (event.detail === 0) onEdit(slotAt(date, minute, Math.min(minute + 120, endMinute)), null) }}
                className={cn('block w-full cursor-crosshair outline-none focus-visible:bg-brand-500/15 hover:enabled:bg-brand-500/5 disabled:cursor-default', minute % 60 === 0 ? 'border-t border-card-border' : 'border-t border-dashed border-card-border/40')}
                style={{ height: ROW_HEIGHT }} />)}
              {slots.map((slot, index) => slot.date === date && <button key={index} type="button" data-free-slot
                aria-label={`Sửa giờ rảnh ${formatDdMmYyyy(date)} ${slot.startTime} – ${slot.endTime}`} disabled={disabled}
                onPointerDown={event => event.stopPropagation()} onClick={() => onEdit(slot, index)}
                className="absolute inset-x-1 z-10 overflow-hidden rounded-md border border-badge-blue-icon-color/40 bg-badge-blue-background px-2 py-1 text-left text-xs text-text-primary outline-none hover:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500"
                style={blockStyle(slot)}><span className="block font-semibold">{slot.startTime} – {slot.endTime}</span><span className="mt-0.5 block">Giờ rảnh</span></button>)}
              {selected && <div className="pointer-events-none absolute inset-x-1 z-10 rounded-md border border-brand-500 bg-brand-500/15 px-1 text-xs font-semibold text-brand-500" style={blockStyle(selected)}>{selected.startTime} – {selected.endTime}</div>}
            </div>
          })}
        </div>
        <div className={cn(COLUMNS, 'h-5 border-t border-card-border')}><span className="pr-2 text-right text-xs text-text-tertiary">{endHour}:00</span></div>
      </div>
    </div>
  </section>
}
