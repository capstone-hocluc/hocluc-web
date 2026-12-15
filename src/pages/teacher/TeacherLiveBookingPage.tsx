import LiveGridSkeleton from '../../components/console/live-grid/LiveGridSkeleton'
import QuotaTabs from '../../components/console/live-grid/QuotaTabs'
import Notice from '../../components/console/notice'
import ScheduleResourceState from '../../components/console/schedule/schedule-resource-state'
import TeacherPageHeader from '../../components/teacher/TeacherPageHeader'
import TeacherBookingToolbar from '../../components/teacher/booking/TeacherBookingToolbar'
import TeacherQuotaGridCard from '../../components/teacher/booking/TeacherQuotaGridCard'
import TeacherScheduleMakeups from '../../components/teacher/booking/TeacherScheduleMakeups'
import TeacherSlotCell from '../../components/teacher/booking/TeacherSlotCell'
import { bookingBlockReason } from '../../components/teacher/booking/booking-block'
import { useLiveWeekBoard } from '../../hooks/useLiveWeekBoard'
import { quotaLabel } from '../../lib/liveWeekGrid'
import { teacherWeeksApi } from '../../services/liveWeekService'

export default function TeacherLiveBookingPage() {
  const { weeks, weekStart, resource, board, action, reload, selectWeek, updateBoard } =
    useLiveWeekBoard(teacherWeeksApi)
  const open = board?.week.status === 'OPEN'
  const blocked = board ? bookingBlockReason(board) : null

  return (
    <div className="space-y-5">
      <TeacherPageHeader title="Nhận ca" />

      {action.error && <Notice tone="danger">{action.error}</Notice>}

      {weeks.status === 'loading' ? (
        <LiveGridSkeleton variant="teacher" showPicker />
      ) : (
        <ScheduleResourceState
          status={weeks.status}
          errorMessage={weeks.errorMessage}
          onRetry={weeks.reload}
        >
          <div className="space-y-5">
            {weekStart ? (
              <TeacherBookingToolbar
                weeks={weeks.data ?? []}
                week={board?.week}
                value={weekStart}
                onChange={selectWeek}
                onReload={reload}
                disabled={action.busy}
              />
            ) : (
              <ScheduleResourceState
                status="ready"
                empty
                emptyMessage="Chưa có tuần đang nhận ca."
              />
            )}

            {resource.status === 'loading' ? (
              <LiveGridSkeleton variant="teacher" />
            ) : (
              <ScheduleResourceState
                status={resource.status}
                errorMessage={resource.errorMessage}
                onRetry={resource.reload}
              >
                {board && (
                  <div className="space-y-5">
                    {blocked && <Notice tone="info">{blocked}</Notice>}
                    {board.quotas.length === 0 ? (
                      <ScheduleResourceState
                        status="ready"
                        empty
                        emptyMessage="Bạn chưa có chỉ tiêu nào trong tuần này."
                      />
                    ) : (
                      <QuotaTabs quotas={board.quotas}>
                        {(quota) => (
                          <TeacherQuotaGridCard
                            weekStart={weekStart}
                            quota={quota}
                            title={board.quotas.length === 1 ? quotaLabel(quota) : undefined}
                            renderSlot={(cell) => (
                              <TeacherSlotCell
                                cell={cell}
                                busy={action.busy}
                                canClaim={
                                  !!open &&
                                  board.canClaimNow &&
                                  quota.myClaimed < quota.mySessions
                                }
                                canRelease={!!open}
                                onClaim={() =>
                                  updateBoard(() =>
                                    teacherWeeksApi.claim(weekStart, {
                                      quotaId: quota.quotaId,
                                      slotId: cell.slotId,
                                    })
                                  )
                                }
                                onRelease={(classId) =>
                                  updateBoard(() => teacherWeeksApi.release(weekStart, classId))
                                }
                              />
                            )}
                          />
                        )}
                      </QuotaTabs>
                    )}
                  </div>
                )}
              </ScheduleResourceState>
            )}
          </div>
        </ScheduleResourceState>
      )}

      <TeacherScheduleMakeups onBooked={reload} />
    </div>
  )
}
