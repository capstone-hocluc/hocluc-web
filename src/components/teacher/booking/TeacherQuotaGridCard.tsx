import type { ReactNode } from 'react'
import type { GridQuota, SlotCell } from '../../../services/liveWeekService'
import Notice from '../../console/notice'
import StandardWeekGrid from '../../console/live-grid/StandardWeekGrid'

type TeacherQuota = GridQuota & { mySessions: number; myClaimed: number }

interface Props {
  weekStart: string
  quota: TeacherQuota
  /** The quota's own name, shown when there is no tab row above naming it already. */
  title?: string
  renderSlot: (cell: SlotCell) => ReactNode
}

/** One card per quota: how much of it the teacher holds, and the week's slots to claim. */
export default function TeacherQuotaGridCard({ weekStart, quota, title, renderSlot }: Props) {
  return (
    <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
      <div
        className={
          title
            ? 'flex flex-wrap items-center justify-between gap-3 border-b border-card-border px-5 py-4'
            : 'flex justify-end border-b border-card-border px-5 py-3'
        }
      >
        {title && (
          <h2 className="text-lg leading-7 font-medium text-text-primary">{title}</h2>
        )}
        <span className="text-sm tabular-nums text-text-secondary">
          Đã nhận{' '}
          <strong className="text-base text-text-primary">{quota.myClaimed}</strong> /{' '}
          {quota.mySessions} buổi
        </span>
      </div>
      {quota.cells.length === 0 ? (
        <div className="p-5">
          <Notice tone="info">Tuần này chưa có ca chuẩn, hãy liên hệ quản lý.</Notice>
        </div>
      ) : (
        <StandardWeekGrid
          fullBleed
          weekStart={weekStart}
          cells={quota.cells}
          renderSlot={renderSlot}
        />
      )}
    </section>
  )
}
