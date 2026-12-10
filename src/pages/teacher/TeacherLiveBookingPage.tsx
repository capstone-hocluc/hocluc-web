import { useState } from 'react'
import Notice from '../../components/console/notice'
import Button from '../../components/console/button'
import ScheduleResourceState from '../../components/console/schedule/schedule-resource-state'
import WeekNavigator from '../../components/console/schedule/week-navigator'
import { FilterGroup, FilterSelect, FilterToolbar } from '../../components/console/filter-toolbar'
import { RefreshCw } from '../../components/console/icons'
import TeacherPageHeader from '../../components/teacher/TeacherPageHeader'
import LiveBookingDialog from '../../components/teacher/booking/LiveBookingDialog'
import LiveBookingWeekGrid from '../../components/teacher/booking/LiveBookingWeekGrid'
import TeacherBookingSkeleton from '../../components/teacher/booking/TeacherBookingSkeleton'
import TeacherQuotaList from '../../components/teacher/booking/TeacherQuotaList'
import { useLiveSessionBooking } from '../../hooks/useLiveSessionBooking'
import { useTeacherBookingWeek } from '../../hooks/useTeacherBookingWeek'
import { formatWeekRangeLabel } from '../../lib/liveScheduleFormat'

export default function TeacherLiveBookingPage() {
  const [pickedQuotaId, setPickedQuotaId] = useState('')
  const booking = useLiveSessionBooking()
  // One share needs no choice; with several the grid shows the course of the one being looked at.
  const quotaId =
    booking.quotas.find((quota) => quota.quotaId === pickedQuotaId)?.quotaId ?? booking.quotas[0]?.quotaId ?? ''
  const week = useTeacherBookingWeek(
    booking.quotasStatus === 'loading' ? null : quotaId || undefined
  )
  const canBook = booking.quotas.length > 0

  return (
    <div className="flex flex-col gap-5">
      <TeacherPageHeader
        title="Đăng ký dạy"
        actions={
          <Button disabled={!canBook || booking.loading} onClick={() => booking.openBooking()}>
            Đăng ký buổi
          </Button>
        }
      />

      {booking.notice && <Notice tone="info">{booking.notice}</Notice>}

      {booking.loading ? (
        <TeacherBookingSkeleton />
      ) : !booking.rules ? (
        <Notice tone="danger">Không tải được quy định đặt buổi.</Notice>
      ) : (
        <>
          <ScheduleResourceState
            status={booking.quotasStatus}
            errorMessage={booking.quotasError || 'Không tải được chỉ tiêu của bạn.'}
            onRetry={booking.reloadAll}
          >
            <TeacherQuotaList quotas={booking.quotas} />
          </ScheduleResourceState>

          {booking.makeupsStatus === 'error' && (
            <Notice tone="warning">
              Không tải được các buổi bù đang chờ.
              <Button size="sm" appearance="outline" onClick={booking.reloadAll}>
                <RefreshCw size={14} />
                Thử lại
              </Button>
            </Notice>
          )}

          <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
            <FilterToolbar>
              <WeekNavigator
                label={formatWeekRangeLabel(week.weekStart)}
                onPrev={week.goPrevWeek}
                onNext={week.goNextWeek}
                onThisWeek={week.goThisWeek}
              />
              {booking.quotas.length > 1 && (
                <FilterGroup>
                  <FilterSelect
                    ariaLabel="Chỉ tiêu"
                    value={quotaId}
                    onChange={setPickedQuotaId}
                    options={booking.quotas.map((quota) => ({
                      id: quota.quotaId,
                      label: `${quota.courseTitle} · ${quota.subjectName}`,
                    }))}
                  />
                </FilterGroup>
              )}
            </FilterToolbar>
            <ScheduleResourceState
              inset
              status={week.status}
              errorMessage={week.errorMessage || 'Không tải được các buổi đã xếp.'}
              onRetry={week.reload}
            >
              <LiveBookingWeekGrid weekStart={week.weekStart} slots={week.slots} />
            </ScheduleResourceState>
          </section>
        </>
      )}

      {booking.open && booking.rules && (
        <LiveBookingDialog
          rules={booking.rules}
          quotas={booking.quotas}
          makeups={booking.makeups}
          presetMakeupId={booking.presetMakeupId}
          busy={booking.busy}
          error={booking.error}
          fieldErrors={booking.fieldErrors}
          onClose={booking.closeBooking}
          onSubmit={(body) => booking.book(body, week.reload)}
        />
      )}
    </div>
  )
}
