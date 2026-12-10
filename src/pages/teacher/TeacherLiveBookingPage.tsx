import LiveGridSkeleton from '../../components/console/live-grid/LiveGridSkeleton'
import QuotaTabs from '../../components/console/live-grid/QuotaTabs'
import StandardWeekGrid from '../../components/console/live-grid/StandardWeekGrid'
import WeekSelect from '../../components/console/live-grid/WeekSelect'
import Notice from '../../components/console/notice'
import ScheduleResourceState from '../../components/console/schedule/schedule-resource-state'
import TeacherPageHeader from '../../components/teacher/TeacherPageHeader'
import TeacherSlotCell from '../../components/teacher/booking/TeacherSlotCell'
import { useLiveWeekBoard } from '../../hooks/useLiveWeekBoard'
import { teacherWeeksApi } from '../../services/liveWeekService'

export default function TeacherLiveBookingPage() {
  const { weeks, weekStart, resource, board, action, reload, selectWeek, updateBoard } =
    useLiveWeekBoard(teacherWeeksApi)
  const open = board?.week.status === 'OPEN'

  return (
    <div className="space-y-4">
      <TeacherPageHeader title="Nhận ca" />
      {action.error && (
        <Notice className="border-card-border bg-card-background" tone="danger">
          {action.error}
        </Notice>
      )}
      {weeks.status === 'loading' ? (
        <LiveGridSkeleton variant="teacher" showPicker />
      ) : (
        <ScheduleResourceState
          noticeClassName="border-card-border bg-card-background"
          status={weeks.status}
          errorMessage={weeks.errorMessage}
          onRetry={weeks.reload}
        >
          {weeks.data && (
            <WeekSelect
              weeks={weeks.data}
              value={weekStart}
              onChange={selectWeek}
              onReload={reload}
              disabled={action.busy}
            />
          )}
          {!weekStart && <p className="text-sm text-text-secondary">Chưa có tuần đang nhận ca.</p>}
          {resource.status === 'loading' ? (
            <LiveGridSkeleton variant="teacher" />
          ) : (
            <ScheduleResourceState
              noticeClassName="border-card-border bg-card-background"
              status={resource.status}
              errorMessage={resource.errorMessage}
              onRetry={resource.reload}
            >
              {board && (
                <>
                  {!board.canClaimNow && board.waitReason && (
                    <Notice className="border-card-border bg-card-background" tone="info">
                      {board.waitReason}
                    </Notice>
                  )}
                  <QuotaTabs quotas={board.quotas}>
                    {(quota) => (
                      <div className="space-y-3">
                        <p className="text-sm font-semibold text-text-primary">
                          Đã nhận {quota.myClaimed}/{quota.mySessions} buổi
                        </p>
                        <StandardWeekGrid
                          weekStart={weekStart}
                          cells={quota.cells}
                          renderSlot={(cell) => (
                            <TeacherSlotCell
                              cell={cell}
                              busy={action.busy}
                              canClaim={
                                open && board.canClaimNow && quota.myClaimed < quota.mySessions
                              }
                              canRelease={open}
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
                      </div>
                    )}
                  </QuotaTabs>
                </>
              )}
            </ScheduleResourceState>
          )}
        </ScheduleResourceState>
      )}
    </div>
  )
}
