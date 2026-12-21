import AppLink from '../../landing-page/AppLink'
import Card from '../../ui/Card'
import Avatar from '../../ui/Avatar'
import LiveClassActions from '../live/LiveClassActions'
import type { ConsoleLiveClass } from '../../../services/liveClassService'
import { cn } from '../../../lib/cn'
import {
  dateKeyOfInstant,
  formatDdMm,
  formatStartsIn,
  formatTimeRangeFromInstants,
  initialsOf,
  relativeDayLabel,
} from '../../../lib/liveScheduleFormat'
import { localToday } from '../../../lib/scheduling'
import styles from './StudentNextClassCard.module.css'

interface Props {
  liveClass: ConsoleLiveClass
  nowMs: number
  onChanged?: () => void
}

export default function StudentNextClassCard({ liveClass, nowMs, onChanged }: Props) {
  const dateKey = dateKeyOfInstant(liveClass.startTime)
  const dayText = `${relativeDayLabel(dateKey, localToday())}, ${formatDdMm(dateKey)}`
  const timeText = formatTimeRangeFromInstants(liveClass.startTime, liveClass.endTime)
  const teacher = liveClass.instructorName || liveClass.teacherName || ''
  const live = liveClass.status === 'LIVE'

  return (
    <Card as="section" padding="lg" aria-label="Buổi tiếp theo" className={styles.card}>
      <span className="relative grid size-[76px] shrink-0 place-items-center">
        {live && (
          <span
            aria-hidden="true"
            className="absolute inset-0 animate-pulse rounded-full ring-4 ring-danger motion-reduce:animate-none"
          />
        )}
        <Avatar
          src={liveClass.teacherAvatarUrl ?? undefined}
          alt={teacher ? `Ảnh giảng viên ${teacher}` : ''}
          fallback={initialsOf(teacher || liveClass.title)}
          className={cn('size-16 text-base', live && 'ring-2 ring-danger')}
        />
      </span>

      <div className="flex min-w-64 flex-1 flex-col gap-1.5">
        <span className={styles.label}>
          {liveClass.status === 'LIVE'
            ? 'Buổi tiếp theo · Đang diễn ra'
            : `Buổi tiếp theo · ${formatStartsIn(liveClass.startTime, nowMs)}`}
        </span>
        <h2 className="text-lg font-semibold text-text-heading">{liveClass.title}</h2>
        {liveClass.courseTitle && <p className="text-sm text-text-secondary">{liveClass.courseTitle}</p>}
        <p className="text-sm text-text-secondary">
          {dayText} · {timeText}
          {teacher && (
            <>
              {' · '}
              {liveClass.teacherId ? (
                <AppLink
                  href={`/teachers/${encodeURIComponent(liveClass.teacherId)}`}
                  className="font-medium text-primary-text hover:underline"
                >
                  {teacher}
                </AppLink>
              ) : (
                teacher
              )}
            </>
          )}
        </p>
      </div>

      <div className={styles.action}>
        <img src="/mascot/07.png" alt="" aria-hidden="true" className={styles.mascot} />
        <LiveClassActions liveClass={liveClass} shape="pill" showIcon onChanged={onChanged} />
      </div>
    </Card>
  )
}
