import { useMemo, useState } from 'react'
import { ArrowRight } from '../console/icons'
import Button from '../console/button'
import Notice from '../console/notice'
import Panel from '../console/panel'
import { Skeleton } from '../tailgrids/core/skeleton'
import { useCurrentUser } from '../../hooks/useCurrentUser'
import { useScheduleResource } from '../../hooks/useScheduleResource'
import { dateKeyOfInstant } from '../../lib/liveScheduleFormat'
import { addLocalDays, localDateTimeToInstant, localToday } from '../../lib/scheduling'
import { getLiveClassesInRange, getMyTeacherZoom } from '../../services/liveClassService'
import TeacherUpcomingClassRow from './TeacherUpcomingClassRow'
import TeacherZoomNotice from './TeacherZoomNotice'

/** The overview lists this many of the coming week's classes; the schedule page holds the rest. */
const SHOWN_CLASSES = 5

interface TeacherDashboardOverviewProps {
  onNavigate: (page: string) => void
}

/** The teacher home: the classes of the coming week, and a warning when their Zoom stops them opening one. */
export default function TeacherDashboardOverview({ onNavigate }: TeacherDashboardOverviewProps) {
  const { profile } = useCurrentUser()
  const today = localToday()

  const range = useMemo(
    () => ({
      from: localDateTimeToInstant(today, 0, 0),
      to: localDateTimeToInstant(addLocalDays(today, 7), 0, 0),
      includeCancelled: false,
    }),
    [today]
  )

  const classesResource = useScheduleResource(
    profile?.id ? `teacher-overview-classes:${profile.id}:${today}` : null,
    () => getLiveClassesInRange(range)
  )
  const zoomResource = useScheduleResource(
    profile?.id ? `teacher-overview-zoom:${profile.id}` : null,
    getMyTeacherZoom
  )

  const [nowMs] = useState(() => Date.now())
  const upcoming = useMemo(() => {
    return (classesResource.data ?? [])
      .filter((c) => c.status !== 'CANCELLED' && c.status !== 'COMPLETED' && (c.status === 'LIVE' || Date.parse(c.endTime) >= nowMs))
      .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))
  }, [classesResource.data, nowMs])
  const todayCount = upcoming.filter((c) => dateKeyOfInstant(c.startTime) === today).length

  return (
    <div className="flex flex-col gap-5">
      <TeacherZoomNotice zoom={zoomResource.data ?? null} onNavigate={onNavigate} />
      <Panel
        title="Lịch dạy sắp tới"
        action={
          <Button size="sm" appearance="ghost" onClick={() => onNavigate('schedule')}>
            Lịch dạy
            <ArrowRight size={15} />
          </Button>
        }
      >
        {classesResource.status === 'loading' ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Đang tải lịch dạy">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
        ) : classesResource.status === 'error' ? (
          <Notice tone="danger">
            {classesResource.errorMessage || 'Không tải được lịch dạy.'}
            <Button size="sm" appearance="outline" onClick={classesResource.reload}>
              Thử lại
            </Button>
          </Notice>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-text-secondary">
              Hôm nay: {todayCount} buổi · 7 ngày tới: {upcoming.length} buổi
            </p>
            {upcoming.length ? (
              <ul className="flex flex-col gap-2">
                {upcoming.slice(0, SHOWN_CLASSES).map((item, index) => (
                  <TeacherUpcomingClassRow key={item.id} liveClass={item} today={today} next={index === 0} />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-text-tertiary">Chưa có buổi dạy nào trong 7 ngày tới.</p>
            )}
          </div>
        )}
      </Panel>
    </div>
  )
}
