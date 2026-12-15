import { useLiveSessionBooking } from '../../../hooks/useLiveSessionBooking'
import { Skeleton } from '../../tailgrids/core/skeleton'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import Notice from '../../console/notice'
import TeacherMakeupList from '../kpi/TeacherMakeupList'
import LiveBookingDialog from './LiveBookingDialog'

export default function TeacherScheduleMakeups({ onBooked }: { onBooked: () => void }) {
  const booking = useLiveSessionBooking(onBooked)
  const resource = [
    { status: booking.rulesStatus, error: booking.rulesError, reload: booking.reloadRules },
    { status: booking.quotasStatus, error: booking.quotasError, reload: booking.reloadAll },
    { status: booking.makeupsStatus, error: booking.makeupsError, reload: booking.reloadAll },
  ].find((item) => item.status !== 'ready')

  if (booking.loading) {
    return (
      <div
        role="status"
        aria-label="Đang tải buổi bù"
        className="rounded-xl border border-card-border bg-card-background"
      >
        <div className="border-b border-card-border px-5 py-4">
          <Skeleton className="h-7 w-36 rounded-md" />
        </div>
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-40 rounded-md" />
            <Skeleton className="h-4 w-24 rounded-md" />
          </div>
          <Skeleton className="h-9 w-28 rounded-lg" />
        </div>
      </div>
    )
  }

  return (
    <>
      {booking.notice && (
        <Notice className="border-card-border bg-card-background" tone="info">
          {booking.notice}
        </Notice>
      )}
      <ScheduleResourceState
        noticeClassName="border-card-border bg-card-background"
        status={resource?.status ?? 'ready'}
        errorMessage={resource?.error}
        onRetry={resource?.reload}
      >
        <TeacherMakeupList makeups={booking.makeups} onBook={booking.openBooking} />
      </ScheduleResourceState>
      {booking.open && booking.rules && booking.presetMakeupId && (
        <LiveBookingDialog
          rules={booking.rules}
          quotas={booking.quotas}
          makeupForId={booking.presetMakeupId}
          busy={booking.busy}
          error={booking.error}
          fieldErrors={booking.fieldErrors}
          onClose={booking.closeBooking}
          onSubmit={booking.book}
        />
      )}
    </>
  )
}
