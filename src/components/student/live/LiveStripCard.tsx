import AppLink from '../../landing-page/AppLink'
import Avatar from '../../ui/Avatar'
import Card from '../../ui/Card'
import StatusBadge from '../../ui/StatusBadge'
import LiveClassActions from './LiveClassActions'
import type { ConsoleLiveClass } from '../../../services/liveClassService'
import { cn } from '../../../lib/cn'
import {
  dateKeyOfInstant,
  formatDdMm,
  formatTimeRangeFromInstants,
  initialsOf,
  relativeDayLabel,
} from '../../../lib/liveScheduleFormat'
import { localToday } from '../../../lib/scheduling'

interface LiveStripCardProps {
  liveClass: ConsoleLiveClass
  onChanged?: () => void
}

/** One class of the strip: the teacher's picture first, then what it is, when it is and the seat action. */
export default function LiveStripCard({ liveClass, onChanged }: LiveStripCardProps) {
  const live = liveClass.status === 'LIVE'
  const teacher = liveClass.instructorName || liveClass.teacherName || ''
  const subject = liveClass.subjectName || liveClass.courseTitle
  const dateKey = dateKeyOfInstant(liveClass.startTime)
  const when = `${relativeDayLabel(dateKey, localToday())}, ${formatDdMm(dateKey)} · ${formatTimeRangeFromInstants(
    liveClass.startTime,
    liveClass.endTime
  )}`

  return (
    <Card
      as="article"
      variant="live"
      padding="lg"
      radius="lg"
      className="flex w-[290px] shrink-0 snap-start flex-col gap-3 sm:w-[320px]"
    >
      <div className="flex gap-4">
        <span className="relative grid size-[86px] shrink-0 place-items-center">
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
            className={cn('size-[68px] text-lg', live && 'ring-2 ring-danger')}
          />
        </span>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {live ? (
            <StatusBadge tone="danger" size="sm">
              <span
                aria-hidden="true"
                className="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none"
              />
              Đang live
            </StatusBadge>
          ) : (
            <p className="text-xs font-semibold text-text-secondary">Sắp live</p>
          )}
          <h3 className="truncate text-[15px] font-semibold text-text-heading" title={liveClass.title}>
            {liveClass.title}
          </h3>
          {teacher && (
            <p className="truncate text-sm text-text-body">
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
            </p>
          )}
          {subject && <p className="truncate text-xs text-text-secondary">{subject}</p>}
        </div>
      </div>

      {!live && (
        <p className="text-sm font-medium text-text-body">
          <time dateTime={liveClass.startTime}>{when}</time>
        </p>
      )}

      <div className="mt-auto">
        <LiveClassActions liveClass={liveClass} shape="pill" showIcon onChanged={onChanged} />
      </div>
    </Card>
  )
}
