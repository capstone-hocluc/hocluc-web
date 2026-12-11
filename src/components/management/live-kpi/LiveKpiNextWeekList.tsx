import Status from '../../console/status'
import Card, { CardTitle } from '../../console/card'
import EmptyState from '../../console/empty-state'
import { FilterToolbar } from '../../console/filter-toolbar'
import type { ManagerKpiNextWeek } from '../../../services/liveQuotaService'

interface Props {
  items: ManagerKpiNextWeek[]
}

/** Active quotas whose next week is not filled yet. */
export default function LiveKpiNextWeekList({ items }: Props) {
  return (
    <Card as="section" padding="none" className="overflow-hidden">
      <FilterToolbar>
        <CardTitle className="mb-0">Chỉ tiêu chưa xếp đủ buổi</CardTitle>
      </FilterToolbar>
      {items.length === 0 ? (
        <div className="p-4"><EmptyState title="Không có chỉ tiêu còn thiếu buổi." /></div>
      ) : (
        <ul className="divide-y divide-card-border">
          {items.map((item) => (
            <li key={item.quotaId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <span className="min-w-0 text-sm text-text-primary">
                {item.courseTitle} · {item.phaseName} · {item.subjectName}
              </span>
              <span className="flex shrink-0 items-center gap-2.5 text-sm text-text-secondary">
                <span className="tabular-nums">
                  {item.scheduled} / {item.target} buổi
                </span>
                <Status tone={item.missing > 0 ? 'warning' : 'success'}>Thiếu {item.missing}</Status>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
