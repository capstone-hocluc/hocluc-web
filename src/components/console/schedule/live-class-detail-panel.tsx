import type { ConsoleLiveClass, LiveClassAdmissionItem } from '../../../services/liveClassService'
import {
  dateKeyOfInstant,
  formatClockFromInstant,
  formatDdMm,
  formatDdMmYyyy,
  formatTimeRangeFromInstants,
  fullDayLabel,
} from '../../../lib/liveScheduleFormat'
import Button from '../button'
import ConsoleDialog from '../dialog'
import Notice from '../notice'
import Status from '../status'
import DetailHeader from '../detail/detail-header'
import DetailSection from '../detail/detail-section'
import KeyFacts from '../detail/key-facts'
import { CalendarClock, RotateCcw, Trash2, UserRound } from '../icons'
import LiveClassAdmissionsSection from './live-class-admissions-section'
import LiveClassStatus from './live-class-status'
import LiveClassRecordingLink from '../../live-room/LiveClassRecordingLink'

interface Props {
  liveClass: ConsoleLiveClass
  admissions: LiveClassAdmissionItem[]
  admissionsLoading: boolean
  admissionsError?: string
  onRetryAdmissions?: () => void
  canManage: boolean
  onClose: () => void
  onReschedule: () => void
  onChangeTeacher: () => void
  onCancel: () => void
  onRefund: () => void
}

function at(instant: string) {
  return `${formatClockFromInstant(instant)} ${formatDdMm(dateKeyOfInstant(instant))}`
}

export default function LiveClassDetailPanel({
  liveClass,
  admissions,
  admissionsLoading,
  admissionsError,
  onRetryAdmissions,
  canManage,
  onClose,
  onReschedule,
  onChangeTeacher,
  onCancel,
  onRefund,
}: Props) {
  const dateKey = dateKeyOfInstant(liveClass.startTime)
  // The backend only moves a class or gives it another teacher while it is still SCHEDULED.
  const canReschedule =
    canManage && liveClass.published !== false && liveClass.status === 'SCHEDULED'
  const canCancel = canReschedule
  const isActiveOrPast = liveClass.status === 'LIVE' || liveClass.status === 'COMPLETED'
  const canRefund = canManage && isActiveOrPast && !liveClass.refunded
  const ran = liveClass.actualStartAt || liveClass.actualEndAt
  const absent = liveClass.status === 'TEACHER_ABSENT'
  const seatCount = liveClass.bookedCount ?? liveClass.admittedCount ?? admissions.length

  return (
    <ConsoleDialog open onClose={onClose} title="Chi tiết buổi học">
      <div className="flex flex-col gap-5">
        <DetailHeader
          title={liveClass.title}
          chips={
            <>
              <LiveClassStatus status={liveClass.status} published={liveClass.published} />
              <LiveClassRecordingLink liveClass={liveClass} host />
              {liveClass.refunded && <Status tone="warning">Đã hoàn Star</Status>}
              {liveClass.lateCancel && <Status tone="warning">Hủy sát giờ</Status>}
              {liveClass.makeupForId && <Status tone="info">Buổi bù</Status>}
              {liveClass.needsAttention && liveClass.status !== 'CANCELLED' && (
                <Status tone="warning">Ngoài giờ rảnh</Status>
              )}
              {liveClass.hostZoomReconnectRequired && (
                <Status tone="danger">Zoom GV cần kết nối lại</Status>
              )}
            </>
          }
        />

        <KeyFacts
          facts={[
            {
              label: 'Thời gian',
              required: true,
              value: (
                <>
                  {fullDayLabel(dateKey)}, {formatDdMmYyyy(dateKey)}
                  <span className="mt-1 block text-sm font-normal text-text-tertiary">
                    {formatTimeRangeFromInstants(liveClass.startTime, liveClass.endTime)}
                  </span>
                </>
              ),
            },
            { label: 'Khóa học', value: liveClass.courseTitle },
            { label: 'Giảng viên', value: liveClass.teacherName, required: true },
            {
              label: 'Phòng',
              value:
                liveClass.status === 'CANCELLED'
                  ? null
                  : liveClass.provider === 'ZOOM_VIDEO_SDK'
                    ? 'Phòng HocLuc'
                    : liveClass.teacherName
                      ? `Zoom của ${liveClass.teacherName}`
                      : 'Zoom',
            },
            { label: 'Chỗ đã giữ', value: seatCount, required: true },
            { label: 'Chỗ còn lại', value: liveClass.seatsLeft ?? undefined },
          ]}
        />

        {ran && (
          <DetailSection title="Diễn ra">
            <p className="m-0 text-sm text-text-primary">
              Mở lớp lúc {liveClass.actualStartAt ? at(liveClass.actualStartAt) : '—'}
              {liveClass.actualEndAt ? `, kết thúc lúc ${at(liveClass.actualEndAt)}` : ''}
            </p>
          </DetailSection>
        )}

        {(absent || liveClass.lateCancel) && (
          <Notice tone="warning">
            {absent
              ? 'Giảng viên không mở lớp.'
              : 'Giảng viên hủy sát giờ, buổi này tính là vắng mặt.'}
            {liveClass.makeupDueAt && ` Buổi bù phải đặt trước ${at(liveClass.makeupDueAt)}.`}
          </Notice>
        )}
        {!absent && !liveClass.lateCancel && liveClass.makeupDueAt && (
          <Notice tone="info">Buổi bù phải đặt trước {at(liveClass.makeupDueAt)}.</Notice>
        )}

        {liveClass.needsAttention && liveClass.attentionReason && (
          <Notice tone="warning">{liveClass.attentionReason}</Notice>
        )}
        {liveClass.hostZoomReconnectRequired && (
          <Notice tone="danger">Giảng viên cần kết nối lại Zoom trước buổi học.</Notice>
        )}

        {(canReschedule || canRefund) && (
          <div className="flex flex-wrap gap-2">
            {canReschedule && (
              <>
                <Button appearance="outline" onClick={onReschedule}>
                  <CalendarClock size={15} />
                  Dời giờ
                </Button>
                <Button appearance="outline" onClick={onChangeTeacher}>
                  <UserRound size={15} />
                  Đổi giảng viên
                </Button>
                {canCancel && (
                  <Button variant="danger" appearance="outline" onClick={onCancel}>
                    <Trash2 size={15} />
                    Hủy buổi
                  </Button>
                )}
              </>
            )}
            {canRefund && (
              <Button variant="danger" appearance="outline" onClick={onRefund}>
                <RotateCcw size={15} />
                Hoàn Star
              </Button>
            )}
          </div>
        )}

        <LiveClassAdmissionsSection
          admissions={admissions}
          loading={admissionsLoading}
          errorMessage={admissionsError}
          onRetry={onRetryAdmissions}
        />
      </div>
    </ConsoleDialog>
  )
}
