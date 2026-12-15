import type { TeacherLiveKpi } from '../../../services/liveQuotaService'

interface Props {
  kpi: TeacherLiveKpi
}

function rate(value: number | null) {
  return value === null || value === undefined ? '—' : `${Math.round(value * 100)}%`
}

/** The week's five numbers, big enough to read at a glance. */
export default function TeacherKpiSummary({ kpi }: Props) {
  const items = [
    { label: 'Đạt / chỉ tiêu', value: `${kpi.qualified} / ${kpi.target}` },
    { label: 'Đã xếp', value: String(kpi.scheduled) },
    { label: 'Vắng', value: String(kpi.absent) },
    { label: 'Hủy sát giờ', value: String(kpi.lateCancels) },
    { label: 'Học viên thấy hữu ích', value: rate(kpi.helpfulRate) },
  ]

  return (
    <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
      <dl className="grid grid-cols-2 divide-card-border sm:grid-cols-3 lg:grid-cols-5 lg:divide-x">
        {items.map((item) => (
          <div key={item.label} className="flex flex-col gap-1 px-5 py-4">
            <dt className="text-sm text-text-tertiary">{item.label}</dt>
            <dd className="m-0 text-2xl font-semibold tabular-nums text-text-primary">{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
