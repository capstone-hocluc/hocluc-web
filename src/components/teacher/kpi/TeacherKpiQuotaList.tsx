import type { TeacherKpiQuota } from '../../../services/liveQuotaService'

interface Props {
  quotas: TeacherKpiQuota[]
}

/** One row per quota the teacher holds a share of. */
export default function TeacherKpiQuotaList({ quotas }: Props) {
  return (
    <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
      <div className="border-b border-card-border px-5 py-4">
        <h2 className="text-lg leading-7 font-medium text-text-primary">Theo chỉ tiêu</h2>
      </div>
      {quotas.length === 0 ? (
        <p className="px-5 py-6 text-sm text-text-tertiary">Tuần này bạn không có chỉ tiêu nào.</p>
      ) : (
        <ul className="divide-y divide-card-border">
          {quotas.map((quota) => (
            <li key={quota.quotaId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <span className="min-w-0 text-sm text-text-primary">
                {quota.courseTitle} · {quota.phaseName} · {quota.subjectName}
              </span>
              <span className="shrink-0 text-sm tabular-nums text-text-secondary">
                Đạt <strong className="text-base text-text-primary">{quota.qualified}</strong> / {quota.target} · đã xếp{' '}
                {quota.scheduled}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
