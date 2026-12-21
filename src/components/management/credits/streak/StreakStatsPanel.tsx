import type { StreakStats } from '../../../../services/streakAdminService'
import { CREDIT_UNIT } from '../../../../lib/credits'
import StatCard from '../../../ui/StatCard'
import { Award, CalendarClock, Flame, Trophy } from '../../../console/icons'
import { CreditAmount } from '../../../credits/CreditIcon'
import StreakLengthBars from './StreakLengthBars'

/** Today's streak figures in large tiles, the length spread of live streaks, and this month's Stars. */
export default function StreakStatsPanel({ stats }: { stats: StreakStats }) {
  const { month } = stats
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-4 gap-3 max-lg:grid-cols-2 max-sm:grid-cols-1">
        <StatCard label="Học hôm nay" value={stats.keptToday} icon={CalendarClock} tone="success" />
        <StatCard label="Đang giữ chuỗi" value={stats.alive} icon={Flame} tone="warning" />
        <StatCard label="Chuỗi dài nhất (ngày)" value={stats.longestAlive} icon={Trophy} tone="info" />
        <StatCard
          label={month.monthlyCap > 0 ? `Chạm trần ${month.monthlyCap} ${CREDIT_UNIT} tháng này` : 'Chạm trần tháng này'}
          value={month.studentsAtCap}
          icon={Award}
          tone="danger"
        />
      </div>
      <div className="grid grid-cols-[3fr_2fr] gap-4 max-lg:grid-cols-1">
        <section className="rounded-2xl border border-card-border bg-card-background p-5">
          <h3 className="text-base font-semibold text-text-primary">Độ dài chuỗi đang giữ</h3>
          <StreakLengthBars bands={stats.lengths} />
        </section>
        <section className="rounded-2xl border border-card-border bg-card-background p-5">
          <h3 className="text-base font-semibold text-text-primary">{CREDIT_UNIT} tháng này</h3>
          <dl className="mt-4 flex flex-col gap-3 text-sm">
            {[
              ['Thưởng chuỗi', month.streakCredits, `${month.streakStudents} học viên`],
              ['Thưởng sự kiện', month.rewardCredits, null],
              ['Đã hết hạn', month.expiredCredits, null],
            ].map(([label, value, note]) => (
              <div key={label as string} className="flex items-center justify-between gap-3">
                <dt className="text-text-secondary">
                  {label}
                  {note && <span className="ml-2 text-text-tertiary">· {note}</span>}
                </dt>
                <dd className="text-lg">
                  <CreditAmount value={value as number} size={18} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  )
}
