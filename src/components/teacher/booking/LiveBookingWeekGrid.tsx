import { useMemo } from 'react'
import { cn } from '../../../lib/cn'
import {
  dateKeyOfInstant,
  formatTimeRangeFromInstants,
  minutesFromInstant,
  WEEKDAYS_ORDERED,
} from '../../../lib/liveScheduleFormat'
import { addLocalDays, localToday } from '../../../lib/scheduling'
import {
  hourLinesStyle,
  WEEK_COLUMNS,
} from '../../console/schedule/live-class-tones'
import type { TeacherBusySlot } from '../../../services/liveQuotaService'

interface Props {
  weekStart: string
  slots: TeacherBusySlot[]
}

const SLOT_MINUTES = 30
const ROW_HEIGHT_PX = 24

/** The week as the teacher sees it before booking: their own classes and the course's other classes. */
export default function LiveBookingWeekGrid({ weekStart, slots }: Props) {
  const todayKey = localToday()
  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, index) => addLocalDays(weekStart, index)),
    [weekStart]
  )

  const { startHour, endHour } = useMemo(() => {
    let low = 7
    let high = 22
    for (const slot of slots) {
      const startMin = minutesFromInstant(slot.startTime)
      const endMin = Math.max(startMin + 30, minutesFromInstant(slot.endTime))
      low = Math.min(low, Math.floor(startMin / 60))
      high = Math.max(high, Math.ceil(endMin / 60))
    }
    return { startHour: Math.max(0, low), endHour: Math.min(24, Math.max(low + 4, high)) }
  }, [slots])

  const totalRows = (endHour - startHour) * 2
  const hours = useMemo(() => {
    const list: number[] = []
    for (let hour = startHour; hour < endHour; hour += 1) list.push(hour)
    return list
  }, [startHour, endHour])

  return (
    <section aria-label="Các buổi đã xếp trong tuần" className="min-w-0 flex-1 overflow-x-auto">
      <div className="min-w-[720px] px-3 pt-3 pb-4">
        <div className={cn(WEEK_COLUMNS, 'border-b border-card-border pb-2')}>
          <div />
          {weekDates.map((dateKey, index) => {
            const isToday = dateKey === todayKey
            return (
              <div
                key={dateKey}
                aria-current={isToday ? 'date' : undefined}
                className={cn('text-center text-sm', isToday ? 'font-semibold text-brand-500' : 'text-text-tertiary')}
              >
                {WEEKDAYS_ORDERED[index].short}
                <strong
                  className={cn(
                    'mx-auto mt-0.5 block text-base',
                    isToday ? 'size-8 rounded-full bg-brand-500 leading-8 text-white' : 'font-semibold text-text-primary'
                  )}
                >
                  {dateKey.slice(8, 10)}
                </strong>
              </div>
            )
          })}
        </div>

        <div
          className={cn(WEEK_COLUMNS, 'relative')}
          style={{
            gridTemplateRows: `repeat(${totalRows}, ${ROW_HEIGHT_PX}px)`,
            ...hourLinesStyle(ROW_HEIGHT_PX * 2),
          }}
        >
          {hours.map((hour) => (
            <div
              key={hour}
              style={{ gridColumn: 1, gridRow: `${(hour - startHour) * 2 + 1} / span 2` }}
              className="pt-0.5 pr-2 text-right text-sm text-text-tertiary"
            >
              {String(hour).padStart(2, '0')}:00
            </div>
          ))}

          {weekDates.map((dateKey, index) => (
            <div
              key={dateKey}
              style={{ gridColumn: index + 2, gridRow: `1 / span ${totalRows}` }}
              className={cn('border-l border-card-border', dateKey === todayKey && 'bg-badge-blue-background/40')}
            />
          ))}

          {slots.map((slot) => {
            const dayIndex = weekDates.indexOf(dateKeyOfInstant(slot.startTime))
            if (dayIndex === -1) return null
            const startMin = minutesFromInstant(slot.startTime)
            const endMin = Math.max(startMin + 30, minutesFromInstant(slot.endTime))
            const startRow = Math.max(1, Math.floor((startMin - startHour * 60) / SLOT_MINUTES) + 1)
            const spanRows = Math.min(
              Math.max(2, Math.ceil((endMin - startMin) / SLOT_MINUTES)),
              totalRows - startRow + 1
            )
            if (spanRows <= 0) return null

            return (
              <div
                key={slot.liveClassId}
                style={{ gridColumn: dayIndex + 2, gridRow: `${startRow} / span ${spanRows}` }}
                className={cn(
                  'z-1 mx-[3px] my-0.5 flex flex-col gap-px overflow-hidden rounded-lg px-[7px] py-1 text-xs leading-tight',
                  slot.mine
                    ? 'border border-brand-500 bg-brand-500 text-white'
                    : 'border border-card-border bg-background-gray-secondary text-text-secondary'
                )}
              >
                <span className="truncate font-semibold">{formatTimeRangeFromInstants(slot.startTime, slot.endTime)}</span>
                <span className="truncate">{slot.mine ? 'Buổi của bạn' : slot.teacherName}</span>
                {slot.subjectName && <span className="truncate opacity-85">{slot.subjectName}</span>}
              </div>
            )
          })}
        </div>

        <div className="flex flex-wrap gap-4 pt-3 text-sm text-text-tertiary">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-xs border border-brand-500 bg-brand-500" />
            Buổi của bạn
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-3 rounded-xs border border-card-border bg-background-gray-secondary"
            />
            Buổi khác của khóa
          </span>
        </div>
      </div>
    </section>
  )
}
