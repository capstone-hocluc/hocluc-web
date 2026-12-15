import { useManagerWeekBoard } from '../../../hooks/useManagerWeekBoard'
import { formatClockAndDayMonth } from '../../../lib/liveScheduleFormat'
import { quotaLabel } from '../../../lib/liveWeekGrid'
import Button from '../../console/button'
import Card, { CardTitle } from '../../console/card'
import ConfirmDialog from '../../console/confirm-dialog'
import EmptyState from '../../console/empty-state'
import { FilterGroup, FilterToolbar } from '../../console/filter-toolbar'
import { Plus } from '../../console/icons'
import LiveGridSkeleton from '../../console/live-grid/LiveGridSkeleton'
import QuotaTabs from '../../console/live-grid/QuotaTabs'
import StandardWeekGrid from '../../console/live-grid/StandardWeekGrid'
import WeekSelect from '../../console/live-grid/WeekSelect'
import Notice from '../../console/notice'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import Status from '../../console/status'
import AppLink from '../../landing-page/AppLink'
import { Skeleton } from '../../tailgrids/core/skeleton'
import AssignSlotDialog from './AssignSlotDialog'
import ManagerSlotCell from './ManagerSlotCell'
import OpenWeekDialog from './OpenWeekDialog'

interface Props {
  readOnly: boolean
  quotasHref: string
  slotsHref: string
}

export default function ManagerWeekBoard({ readOnly, quotasHref, slotsHref }: Props) {
  const s = useManagerWeekBoard()
  const { action, board, dialog, resource, slots, weekStart, weeks } = s
  const isOpen = board?.week.status === 'OPEN'
  const editable = !readOnly && isOpen
  const loadingWeeks = weeks.status === 'loading'
  const loadingBoard = resource.status === 'loading'
  const noWeeks = weeks.data?.length === 0
  const noSlots = slots.data?.length === 0
  const noClasses = board?.week.status === 'PUBLISHED' && board.week.claimed === 0
  const showMissingSlots = !noWeeks && noSlots && board?.quotas.every((quota) => quota.cells.length > 0)
  const openLoading = loadingWeeks || slots.status === 'loading'
  const slotsLink = (
    <Button asChild appearance="outline">
      <AppLink href={slotsHref}>Đến Ca chuẩn</AppLink>
    </Button>
  )
  const openWeekButton = (
    <Button
      appearance={editable ? 'outline' : 'fill'}
      disabled={action.busy || slots.status !== 'ready' || noSlots}
      onClick={() => s.showDialog({ type: 'open' })}
    >
      <Plus size={18} aria-hidden="true" />
      Mở tuần
    </Button>
  )
  const openAction = openLoading ? <Skeleton className="h-10 w-28 rounded-lg" aria-hidden="true" /> : openWeekButton

  return (
    <>
      <Card as="section" padding="none" className="overflow-hidden">
        <FilterToolbar>
          <FilterGroup className="gap-3 sm:flex-1">
            {noWeeks && <CardTitle className="mb-0">Tuần dạy</CardTitle>}
            {loadingWeeks && (
              <div aria-hidden="true" className="flex max-w-full gap-2">
                <Skeleton className="h-10 w-52 rounded-lg sm:w-64" />
                <Skeleton className="size-10 shrink-0 rounded-lg" />
              </div>
            )}
            {weeks.data && (
              <WeekSelect
                weeks={weeks.data}
                value={weekStart}
                onChange={s.selectWeek}
                onReload={s.reload}
                disabled={action.busy}
              />
            )}
            {(loadingWeeks || loadingBoard) && <Skeleton className="h-7 w-28 rounded-lg" aria-hidden="true" />}
            {board && (
              <>
                <Status className="text-sm" tone={isOpen ? 'info' : 'success'}>
                  {isOpen ? 'Đang nhận ca' : 'Đã công bố'}
                </Status>
                {isOpen && (
                  <span className="text-sm text-text-secondary">
                    Nhận ca đến {formatClockAndDayMonth(board.week.autoPublishAt)}
                  </span>
                )}
              </>
            )}
          </FilterGroup>
          {!readOnly && (!noWeeks || noSlots) && (
            <div className="ml-auto flex flex-wrap gap-2">
              {openAction}
              {editable && (
                <Button disabled={action.busy} onClick={() => s.showDialog({ type: 'publish' })}>
                  Công bố tuần
                </Button>
              )}
            </div>
          )}
        </FilterToolbar>

        {!dialog && action.error && (
          <div className="p-4">
            <Notice tone="danger">{action.error}</Notice>
          </div>
        )}
        {(noClasses || showMissingSlots) && (
          <div className="space-y-3 p-4">
            {noClasses && <Notice tone="info">Tuần đã công bố mà chưa có buổi dạy nào.</Notice>}
            {showMissingSlots && (
              <Notice tone="warning">Chưa có ca chuẩn. {slotsLink}</Notice>
            )}
          </div>
        )}
        {slots.status === 'error' && (
          <ScheduleResourceState inset status={slots.status} errorMessage={slots.errorMessage} onRetry={slots.reload}>
            {null}
          </ScheduleResourceState>
        )}

        {loadingWeeks || loadingBoard ? (
          <LiveGridSkeleton variant="manager" />
        ) : (
          <ScheduleResourceState
            inset
            status={weeks.status}
            errorMessage={weeks.errorMessage}
            onRetry={weeks.reload}
            empty={noWeeks}
            emptyMessage="Chưa có tuần dạy."
            emptyDescription={noSlots ? 'Chưa có ca chuẩn.' : undefined}
            emptyAction={noSlots ? slotsLink : readOnly ? undefined : openAction}
          >
            <ScheduleResourceState
              inset
              status={resource.status}
              errorMessage={resource.errorMessage}
              onRetry={resource.reload}
              empty={board?.quotas.length === 0}
              emptyMessage="Chưa có chỉ tiêu."
              emptyAction={
                <Button asChild appearance="outline">
                  <AppLink href={quotasHref}>Đến Chỉ tiêu</AppLink>
                </Button>
              }
            >
              {board && (
                <QuotaTabs quotas={board.quotas} listClassName="mx-4 mt-4">
                  {(quota) => (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-card-border px-4 py-3">
                        <CardTitle className="mb-0">
                          {board.quotas.length === 1 ? quotaLabel(quota) : 'Lịch nhận ca'}
                        </CardTitle>
                        <Status tone={quota.claimed >= quota.needed ? 'success' : 'neutral'} className="text-sm tabular-nums">
                          Đã nhận {quota.claimed}/{quota.needed}
                        </Status>
                      </div>
                      {quota.cells.length ? (
                        <StandardWeekGrid
                          fullBleed
                          weekStart={weekStart}
                          cells={quota.cells}
                          renderSlot={(cell) => (
                            <ManagerSlotCell
                              cell={cell}
                              quota={quota}
                              editable={editable}
                              busy={action.busy}
                              onAssign={() => s.showDialog({ type: 'assign', quotaId: quota.quotaId, cell })}
                              onRemove={s.remove}
                            />
                          )}
                        />
                      ) : (
                        <div className="p-4">
                          <EmptyState
                            title="Chưa có ca chuẩn."
                            action={slotsLink}
                          />
                        </div>
                      )}
                    </>
                  )}
                </QuotaTabs>
              )}
            </ScheduleResourceState>
          </ScheduleResourceState>
        )}
      </Card>

      {dialog?.type === 'open' && (
        <OpenWeekDialog busy={action.busy} error={action.error} onClose={s.closeDialog} onOpen={s.openWeek} />
      )}
      {dialog?.type === 'assign' && s.assignment && (
        <AssignSlotDialog
          quota={s.assignment}
          cell={dialog.cell}
          busy={action.busy}
          error={action.error}
          onClose={s.closeDialog}
          onAssign={s.assign}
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
          onCancel={s.closeDialog}
          onConfirm={s.publish}
        />
      )}
    </>
  )
}
