import { BookOpen, CalendarDays, Clock3, Users, Video, UserRound } from '../../console/icons'
import AppLink from '../../landing-page/AppLink'
import StatusBadge from '../../ui/StatusBadge'
import type { CourseStudyLiveClass } from '../../../services/courseService'
import { liveClassStatusLabel } from '../../../lib/liveScheduleFormat'
import { SCHEDULING_TIMEZONE } from '../../../lib/scheduling'
import LiveClassActions from '../live/LiveClassActions'
import styles from './CourseExams.module.css'
import liveStyles from './CourseLiveClasses.module.css'

function getClassTime(item: CourseStudyLiveClass) {
  let timezone = item.timezone || SCHEDULING_TIMEZONE
  try { new Intl.DateTimeFormat('vi-VN', { timeZone: timezone }) } catch { timezone = SCHEDULING_TIMEZONE }
  const format = (value: string, options: Intl.DateTimeFormatOptions) => {
    const date = new Date(value)
    return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('vi-VN', { ...options, timeZone: timezone }).format(date) : 'Chưa xác định'
  }
  const dateOptions = { day: '2-digit', month: '2-digit', year: 'numeric' } as const
  const timeOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const
  const day = format(item.startTime, dateOptions)
  const endDay = format(item.endTime, dateOptions)
  const startDate = new Date(item.startTime)
  const zone = Number.isFinite(startDate.getTime())
    ? new Intl.DateTimeFormat('vi-VN', { timeZone: timezone, timeZoneName: 'shortOffset' })
      .formatToParts(startDate).find(part => part.type === 'timeZoneName')?.value || timezone
    : timezone
  return {
    day,
    start: format(item.startTime, timeOptions),
    end: `${day === endDay ? '' : `${endDay} · `}${format(item.endTime, timeOptions)}`,
    zone,
  }
}

interface CourseLiveClassCardProps {
  item: CourseStudyLiveClass
  past: boolean
  next: boolean
  onChanged?: () => void
}

function CourseLiveClassCard({ item, past, next, onChanged }: CourseLiveClassCardProps) {
  const time = getClassTime(item)
  const teacher = item.instructorName || item.teacherName
  const booked = item.bookedCount ?? 0
  const seatText = item.seatsLeft != null ? `${booked}/${booked + item.seatsLeft} chỗ` : `${booked} chỗ`
  const absent = item.status === 'TEACHER_ABSENT'

  return (
    <article role="listitem" className={styles.card} data-active={item.status === 'LIVE' || next || undefined} data-completed={past || undefined}>
      <div className={styles.header}>
        <span className={styles.icon} aria-hidden="true"><Video size={24} /></span>
        <div className="min-w-0">
          <h3 className={styles.title}>{item.title}</h3>
          <div className={styles.meta}>
            {item.type === 'OVERALL_PRACTICE' && <span>Luyện tập tổng hợp</span>}
            {item.seriesName && <span>{item.seriesName}</span>}
            {item.dayNumber != null && <span>Buổi {item.dayNumber}</span>}
          </div>
        </div>
      </div>

      {item.description && <p className={liveStyles.description}>{item.description}</p>}
      <dl className={liveStyles.details}>
        <div><dt><BookOpen size={15} aria-hidden="true" />Môn học</dt><dd>{item.subjectName || 'Chưa có thông tin'}</dd></div>
        <div>
          <dt><UserRound size={15} aria-hidden="true" />Giảng viên</dt>
          <dd>
            {teacher ? (
              item.teacherId ? (
                <AppLink
                  href={`/teachers/${encodeURIComponent(item.teacherId)}`}
                  className="font-medium text-primary-text hover:underline"
                >
                  {teacher}
                </AppLink>
              ) : (
                teacher
              )
            ) : (
              'Chưa có thông tin'
            )}
          </dd>
        </div>
        <div><dt><CalendarDays size={15} aria-hidden="true" />Ngày học</dt><dd><time dateTime={item.startTime}>{time.day}</time></dd></div>
        <div><dt><Clock3 size={15} aria-hidden="true" />Giờ học · {time.zone}</dt><dd>{time.start} – {time.end}</dd></div>
        <div><dt><Users size={15} aria-hidden="true" />Chỗ đã đặt</dt><dd>{seatText}</dd></div>
        <div><dt><Video size={15} aria-hidden="true" />Nền tảng</dt><dd>{item.provider === 'ZOOM' ? 'Zoom' : item.provider || 'Chưa có thông tin'}</dd></div>
      </dl>
      {item.lessonTitle && <p className={styles.availability}>Bài học: {item.lessonTitle}</p>}

      <div className={liveStyles.actions}>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge size="sm" tone={absent ? 'warning' : past ? 'success' : 'primary'}>
            {liveClassStatusLabel(item.status)}
          </StatusBadge>
          {next && !past && item.status !== 'LIVE' && <StatusBadge size="sm" tone="primary">Gần nhất</StatusBadge>}
        </div>
        <LiveClassActions liveClass={item} onChanged={onChanged} />
      </div>
    </article>
  )
}

export default CourseLiveClassCard
