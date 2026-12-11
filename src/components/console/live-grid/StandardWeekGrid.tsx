import type { ReactNode } from 'react'
import { cn } from '../../../lib/cn'
import { formatDdMm, shortDayLabel } from '../../../lib/liveScheduleFormat'
import { slotRows, weekDates } from '../../../lib/liveWeekGrid'
import type { SlotCell } from '../../../services/liveWeekService'
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRoot,
  TableRow,
} from '../../tailgrids/core/table'

interface Props {
  weekStart: string
  cells: SlotCell[]
  renderSlot: (cell: SlotCell) => ReactNode
  /** Set when the grid sits edge to edge inside a card that already draws the border. */
  bare?: boolean
}

export default function StandardWeekGrid({ weekStart, cells, renderSlot, bare }: Props) {
  const days = weekDates(weekStart)
  return (
    <div className={cn(!bare && 'overflow-hidden rounded-xl border border-card-border bg-card-background')}>
      <TableRoot
        fullBleed
        aria-label="Ca chuẩn trong tuần"
        className="w-full min-w-[56rem] table-fixed text-sm"
      >
        <TableHeader className="bg-background-gray-secondary [&_th]:border-card-border">
          <TableRow>
            <TableHead scope="col" className="w-20 px-3 text-sm! text-text-primary">
              Giờ
            </TableHead>
            {days.map((day) => (
              <TableHead scope="col" key={day} className="px-3 text-sm! text-text-primary">
                {shortDayLabel(day)} · {formatDdMm(day)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {slotRows(cells).map(([time, slotsByDay]) => (
            <TableRow key={time} className="[&>td]:border-card-border [&>th]:border-card-border">
              <TableHead scope="row" className="px-3 align-top text-text-primary">
                {time}
              </TableHead>
              {days.map((day) => (
                <TableCell key={day} className="border-l px-2 py-2 align-top text-text-primary">
                  {slotsByDay.get(day)?.map((cell) => (
                    <div key={cell.classId ?? cell.slotId} className="not-last:mb-2">
                      {renderSlot(cell)}
                    </div>
                  )) ?? <span className="text-text-secondary">—</span>}
                </TableCell>
              ))}
            </TableRow>
          ))}
          {!cells.length && (
            <TableRow>
              <TableCell colSpan={8} className="text-center text-text-secondary">
                Chưa có ca chuẩn.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </TableRoot>
    </div>
  )
}
