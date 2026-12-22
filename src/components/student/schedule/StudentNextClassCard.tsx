import ClassThumbnail from './ClassThumbnail'
import TeacherName from './TeacherName'
import Card from '../../ui/Card'
import Avatar from '../../ui/Avatar'
import LiveClassActions from '../live/LiveClassActions'
import type { ConsoleLiveClass } from '../../../services/liveClassService'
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
      <div className={styles.cover}><ClassThumbnail item={liveClass} /></div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className={styles.label}>
          {live
            ? 'Buổi tiếp theo · Đang diễn ra'
            : `Buổi tiếp theo · ${formatStartsIn(liveClass.startTime, nowMs)}`}
        </span>
        <h2 className="line-clamp-2 wrap-anywhere text-xl font-bold text-text-heading">{liveClass.title}</h2>
        {liveClass.courseTitle && <p className="text-sm text-text-secondary">{liveClass.courseTitle}</p>}
        <p className="text-sm text-text-secondary">
          {dayText} · {timeText}
        </p>
        {teacher && <div className="mt-1 flex items-center gap-2 text-sm">
          <Avatar src={liveClass.teacherAvatarUrl ?? undefined} fallback={initialsOf(teacher)} />
          <TeacherName item={liveClass} />
        </div>}
      </div>

      <div className={styles.action}>
        <LiveClassActions liveClass={liveClass} shape="pill" showIcon onChanged={onChanged} />
      </div>
    </Card>
  )
}
