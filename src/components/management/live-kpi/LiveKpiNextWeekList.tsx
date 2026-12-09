import Status from '../../console/status'
import type { ManagerKpiNextWeek } from '../../../services/liveQuotaService'

interface Props {
  items: ManagerKpiNextWeek[]
}

/** Active quotas whose next week is not filled yet. */
export default function LiveKpiNextWeekList({ items }: Props) {
  return (
    <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
      <div className="border-b border-card-border px-5 py-4">
        <h2 className="text-lg leading-7 font-medium text-text-primary">Tuần tới còn thiếu</h2>
      </div>
      {items.length === 0 ? (
        <p className="px-5 py-6 text-sm text-text-tertiary">Tuần tới đã đủ số buổi của mọi chỉ tiêu.</p>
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
    </section>
  )
}
