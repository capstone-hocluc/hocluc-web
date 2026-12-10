import { useState } from 'react'
import { useLiveWeekBoard } from '../../../hooks/useLiveWeekBoard'
import { formatClockAndDayMonth } from '../../../lib/liveScheduleFormat'
import { managerWeeksApi, type SlotCell } from '../../../services/liveWeekService'
import Button from '../../console/button'
import ConfirmDialog from '../../console/confirm-dialog'
import LiveGridSkeleton from '../../console/live-grid/LiveGridSkeleton'
import QuotaTabs from '../../console/live-grid/QuotaTabs'
import StandardWeekGrid from '../../console/live-grid/StandardWeekGrid'
import WeekSelect from '../../console/live-grid/WeekSelect'
import Notice from '../../console/notice'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import Status from '../../console/status'
import { Skeleton } from '../../tailgrids/core/skeleton'
import AssignSlotDialog from './AssignSlotDialog'
import ManagerSlotCell from './ManagerSlotCell'
import OpenWeekDialog from './OpenWeekDialog'

type Dialog = { type: 'open' | 'publish' } | { type: 'assign'; quotaId: string; cell: SlotCell }

export default function ManagerWeekBoard({ readOnly }: { readOnly: boolean }) {
  const { weeks, weekStart, resource, board, action, reload, selectWeek, updateBoard } =
    useLiveWeekBoard(managerWeeksApi)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const editable = !readOnly && board?.week.status === 'OPEN'
  const assignment =
    dialog?.type === 'assign' && board?.quotas.find((quota) => quota.quotaId === dialog.quotaId)
  const closeDialog = () => {
    setDialog(null)
    action.clearError()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {weeks.status === 'loading' && (
            <div aria-hidden="true" className="flex max-w-full gap-2">
              <Skeleton className="h-10 w-64 rounded-lg" />
              <Skeleton className="size-10 shrink-0 rounded-lg" />
            </div>
          )}
          {weeks.data && (
            <WeekSelect
              weeks={weeks.data}
              value={weekStart}
              onChange={selectWeek}
              onReload={reload}
              disabled={action.busy}
            />
          )}
          {!readOnly && (
            <Button
              appearance="outline"
              disabled={action.busy}
              onClick={() => {
                action.clearError()
                setDialog({ type: 'open' })
              }}
            >
              Mở tuần
            </Button>
          )}
        </div>
        {editable && (
          <Button
            disabled={action.busy}
            onClick={() => {
              action.clearError()
              setDialog({ type: 'publish' })
            }}
          >
            Công bố tuần
          </Button>
        )}
      </div>

      {!dialog && action.error && (
        <Notice className="border-card-border bg-card-background" tone="danger">
          {action.error}
        </Notice>
      )}
      {weeks.status === 'loading' ? (
        <LiveGridSkeleton variant="manager" />
      ) : (
        <ScheduleResourceState
          noticeClassName="border-card-border bg-card-background"
          status={weeks.status}
          errorMessage={weeks.errorMessage}
          onRetry={weeks.reload}
        >
          {!weekStart && <p className="text-sm text-text-secondary">Chưa có tuần dạy.</p>}
          {resource.status === 'loading' ? (
            <LiveGridSkeleton variant="manager" />
          ) : (
            <ScheduleResourceState
              noticeClassName="border-card-border bg-card-background"
              status={resource.status}
              errorMessage={resource.errorMessage}
              onRetry={resource.reload}
            >
              {board && (
                <>
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <Status
                      className="text-sm"
                      tone={board.week.status === 'OPEN' ? 'info' : 'success'}
                    >
                      {board.week.status === 'OPEN' ? 'Đang nhận ca' : 'Đã công bố'}
                    </Status>
                    {board.week.status === 'OPEN' && (
                      <span className="text-text-secondary">
                        Tự công bố lúc {formatClockAndDayMonth(board.week.autoPublishAt)}
                      </span>
                    )}
                  </div>
                  <QuotaTabs quotas={board.quotas}>
                    {(quota) => (
                      <div className="space-y-3">
                        <p className="text-sm font-semibold text-text-primary">
                          Đã nhận {quota.claimed}/{quota.needed}
                        </p>
                        <StandardWeekGrid
                          weekStart={weekStart}
                          cells={quota.cells}
                          renderSlot={(cell) => (
                            <ManagerSlotCell
                              cell={cell}
                              quota={quota}
                              editable={editable}
                              busy={action.busy}
                              onAssign={() => {
                                action.clearError()
                                setDialog({ type: 'assign', quotaId: quota.quotaId, cell })
                              }}
                              onRemove={(classId) =>
                                updateBoard(() => managerWeeksApi.remove(weekStart, classId))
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

      {dialog?.type === 'open' && (
        <OpenWeekDialog
          busy={action.busy}
          error={action.error}
          onClose={closeDialog}
          onOpen={(date) => {
            void action.run(
              () => managerWeeksApi.open(date),
              (week) => {
                selectWeek(week.weekStart)
                weeks.reload()
                resource.reload()
                closeDialog()
              }
            )
          }}
        />
      )}
      {dialog?.type === 'assign' && assignment && (
        <AssignSlotDialog
          quota={assignment}
          cell={dialog.cell}
          busy={action.busy}
          error={action.error}
          onClose={closeDialog}
          onAssign={(teacherId) =>
            updateBoard(
              () =>
                managerWeeksApi.assign(weekStart, {
                  quotaId: dialog.quotaId,
                  slotId: dialog.cell.slotId,
                  teacherId,
                }),
              closeDialog
            )
          }
        />
      )}
      {dialog?.type === 'publish' && board && (
        <ConfirmDialog
          title="Công bố tuần?"
          description={
            action.error ? (
              <span className="text-danger" role="alert">
                {action.error}
              </span>
            ) : (
              'Học viên có thể đặt chỗ và giảng viên sẽ nhận thông báo sau khi công bố.'
            )
          }
          cancelLabel="Hủy"
          confirmLabel="Công bố tuần"
          busy={action.busy}
          onCancel={closeDialog}
          onConfirm={() => updateBoard(() => managerWeeksApi.publish(weekStart), closeDialog)}
        />
      )}
    </div>
  )
}
