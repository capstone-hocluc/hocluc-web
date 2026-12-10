import Status from '../../console/status'
import type { TeacherLiveQuota } from '../../../services/liveQuotaService'

interface Props {
  quotas: TeacherLiveQuota[]
}

/** The teacher's own shares, with this week's numbers against them. */
export default function TeacherQuotaList({ quotas }: Props) {
  if (quotas.length === 0) {
    return (
      <section className="rounded-xl border border-dashed border-card-border px-5 py-8 text-center">
        <p className="text-sm font-medium text-text-tertiary">Bạn chưa được giao chỉ tiêu lớp giải đáp</p>
      </section>
    )
  }

  return (
    <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
      <div className="border-b border-card-border px-5 py-4">
        <h2 className="text-lg leading-7 font-medium text-text-primary">Chỉ tiêu của bạn</h2>
      </div>
      <ul className="divide-y divide-card-border">
        {quotas.map((quota) => {
          const reached = quota.thisWeek.mine >= quota.myWeeklySessions
          return (
            <li key={quota.quotaId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-medium text-text-primary">{quota.courseTitle}</span>
                <span className="text-sm text-text-tertiary">
                  {quota.phaseName} · {quota.subjectName}
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                <span className="text-text-secondary">
                  Phần của bạn <strong className="text-base text-text-primary">{quota.myWeeklySessions}</strong> buổi/tuần
                </span>
                <span className="text-text-secondary">
                  Tuần này của bạn{' '}
                  <strong className="text-base text-text-primary">{quota.thisWeek.mine}</strong>
                </span>
                <span className="text-text-secondary">
                  Cả môn <strong className="text-base text-text-primary">{quota.thisWeek.all}</strong> /{' '}
                  {quota.weeklyTotal}
                </span>
                <span className="text-text-secondary">
                  Đạt <strong className="text-base text-text-primary">{quota.thisWeek.qualifiedMine}</strong>
                </span>
                <Status tone={reached ? 'success' : 'info'}>{reached ? 'Đủ chỉ tiêu' : 'Còn thiếu'}</Status>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
