import Notice from '../../components/console/notice'
import ScheduleResourceState from '../../components/console/schedule/schedule-resource-state'
import WeekNavigator from '../../components/console/schedule/week-navigator'
import TeacherPageHeader from '../../components/teacher/TeacherPageHeader'
import LiveBookingDialog from '../../components/teacher/booking/LiveBookingDialog'
import TeacherKpiQuotaList from '../../components/teacher/kpi/TeacherKpiQuotaList'
import TeacherKpiSkeleton from '../../components/teacher/kpi/TeacherKpiSkeleton'
import TeacherKpiSummary from '../../components/teacher/kpi/TeacherKpiSummary'
import TeacherMakeupList from '../../components/teacher/kpi/TeacherMakeupList'
import { useLiveSessionBooking } from '../../hooks/useLiveSessionBooking'
import { useTeacherKpi } from '../../hooks/useTeacherKpi'
import { formatWeekRangeLabel } from '../../lib/liveScheduleFormat'

export default function TeacherKpiPage() {
  const k = useTeacherKpi()
  const booking = useLiveSessionBooking(k.reload)

  return (
    <div className="flex flex-col gap-5">
      <TeacherPageHeader
        title="Chỉ số dạy"
        actions={
          <WeekNavigator
            label={formatWeekRangeLabel(k.week)}
            onPrev={k.goPrevWeek}
            onNext={k.goNextWeek}
            onThisWeek={k.goThisWeek}
          />
        }
      />

      {booking.notice && <Notice tone="info">{booking.notice}</Notice>}

      {k.status === 'loading' || booking.loading ? (
        <TeacherKpiSkeleton />
      ) : (
        <ScheduleResourceState
          status={k.status}
          errorMessage={k.errorMessage || 'Không tải được chỉ số dạy.'}
          onRetry={k.reload}
        >
          {k.kpi && (
            <div className="flex flex-col gap-5">
              <TeacherKpiSummary kpi={k.kpi} />
              <TeacherKpiQuotaList quotas={k.kpi.quotas} />
              <TeacherMakeupList makeups={k.kpi.pendingMakeups} onBook={booking.openBooking} />
            </div>
          )}
        </ScheduleResourceState>
      )}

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
    </div>
  )
}
