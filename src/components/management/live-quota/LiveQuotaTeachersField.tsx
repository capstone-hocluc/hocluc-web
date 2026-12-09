import Switch from '../../console/switch'
import Skeleton from '../../ui/Skeleton'
import type { EligibleTeacher } from '../../../services/liveQuotaService'

/** teacherId → weekly sessions; a teacher not in the map holds no share. */
export type QuotaShares = Record<string, number>

interface Props {
  teachers: EligibleTeacher[]
  loading: boolean
  shares: QuotaShares
  weeklyCap: number
  disabled?: boolean
  onChange: (shares: QuotaShares) => void
}

export function sharesTotal(shares: QuotaShares) {
  return Object.values(shares).reduce((sum, count) => sum + count, 0)
}

export default function LiveQuotaTeachersField({
  teachers,
  loading,
  shares,
  weeklyCap,
  disabled,
  onChange,
}: Props) {
  const total = sharesTotal(shares)
  const overCap = total > weeklyCap

  const toggle = (teacherId: string) => {
    const next = { ...shares }
    if (teacherId in next) delete next[teacherId]
    else next[teacherId] = 1
    onChange(next)
  }

  const setCount = (teacherId: string, value: number) => {
    onChange({ ...shares, [teacherId]: Math.max(1, Math.min(weeklyCap, Math.round(value) || 1)) })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-hidden rounded-xl border border-card-border">
        {loading ? (
          <div className="flex flex-col gap-3 p-4" role="status" aria-label="Đang tải giảng viên">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-9 w-full rounded-lg" />
            ))}
          </div>
        ) : teachers.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-text-tertiary">
            Chưa có giảng viên nào dạy được môn này.
          </p>
        ) : (
          <ul className="divide-y divide-card-border">
            {teachers.map((teacher) => {
              const count = shares[teacher.teacherId]
              return (
                <li key={teacher.teacherId} className="flex items-center gap-3 px-4 py-3">
                  <Switch
                    aria-label={`Giao chỉ tiêu cho ${teacher.name}`}
                    checked={count !== undefined}
                    disabled={disabled}
                    onCheckedChange={() => toggle(teacher.teacherId)}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm text-text-primary">{teacher.name}</span>
                  {count !== undefined && (
                    <span className="flex shrink-0 items-center gap-1.5 text-sm text-text-secondary">
                      <input
                        type="number"
                        aria-label={`Số buổi mỗi tuần của ${teacher.name}`}
                        min={1}
                        max={weeklyCap}
                        step={1}
                        value={count}
                        disabled={disabled}
                        onChange={(event) => setCount(teacher.teacherId, Number(event.target.value))}
                        className="h-9 w-20 rounded-lg border border-card-border bg-input-background px-2 text-center text-sm tabular-nums text-text-primary outline-none focus:border-input-primary-focus-border disabled:cursor-not-allowed disabled:bg-input-disabled-background"
                      />
                      buổi/tuần
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <p className={`text-sm ${overCap ? 'text-danger' : 'text-text-tertiary'}`}>
        Tổng: {total} / {weeklyCap} buổi mỗi tuần
      </p>
    </div>
  )
}
