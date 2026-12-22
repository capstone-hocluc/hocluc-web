import ConsoleDialog from '../console/dialog'
import Button from '../console/button'
import Notice from '../console/notice'
import Status from '../console/status'
import DetailSection from '../console/detail/detail-section'
import KeyFacts from '../console/detail/key-facts'
import LiveClassAdmissionsSection from '../console/schedule/live-class-admissions-section'
import LiveClassStatus from '../console/schedule/live-class-status'
import LiveClassRecordingLink from '../live-room/LiveClassRecordingLink'
import TeacherAbsenceReport from './TeacherAbsenceReport'
import { useScheduleResource } from '../../hooks/useScheduleResource'
import { getLiveClassAdmissions, isManagerAssigned, type ConsoleLiveClass } from '../../services/liveClassService'
import {
  dateKeyOfInstant,
  formatClockFromInstant,
  formatDdMmYyyy,
  formatTimeRangeFromInstants,
  fullDayLabel,
} from '../../lib/liveScheduleFormat'

interface Props {
  liveClass: ConsoleLiveClass
  nowMs: number
  busy: boolean
  canStart: boolean
  /** "Vào dạy", "Mở lại lớp" for a class ended early, or "Mở lớp từ HH:mm" while the class cannot be opened yet. */
  startLabel: string
  canMove: boolean
  /** False once the class has started: the backend refuses a cancel then. */
  canCancel: boolean
  moveDeadlineText: string
  makeupDays: number
  onClose: () => void
  onStart: () => void
  onEnd: () => void
  onOpenContent: () => void
  onMove: () => void
  onCancel: () => void
}

export default function TeacherClassDetailDialog({
  liveClass,
  nowMs,
  busy,
  canStart,
  startLabel,
  canMove,
  canCancel,
  moveDeadlineText,
  makeupDays,
  onClose,
  onStart,
  onEnd,
  onOpenContent,
  onMove,
  onCancel,
}: Props) {
  const dateKey = dateKeyOfInstant(liveClass.startTime)
  const isLive = liveClass.status === 'LIVE'
  const isOver = liveClass.status === 'COMPLETED' || liveClass.status === 'TEACHER_ABSENT'
  const isScheduled = liveClass.status === 'SCHEDULED'
  const absent = liveClass.status === 'TEACHER_ABSENT'
  const admissionsResource = useScheduleResource(
    `teacher-live-class-admissions:${liveClass.id}`,
    () => getLiveClassAdmissions(liveClass.id)
  )
  const admissions = admissionsResource.data ?? []

  return (
    <ConsoleDialog
      open
      onClose={onClose}
      dismissable={!busy}
      title={liveClass.title}
      maxWidth={540}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          {!isOver && liveClass.status !== 'CANCELLED' && (
            <Button type="button" appearance="outline" disabled={busy} onClick={onOpenContent}>
              Nội dung buổi
            </Button>
          )}
          {isScheduled && !isManagerAssigned(liveClass) && (
            <>
              <Button
                type="button"
                appearance="outline"
                disabled={busy || !canMove}
                title={canMove ? undefined : moveDeadlineText}
                onClick={onMove}
              >
                Dời buổi
              </Button>
              <Button
                type="button"
                variant="danger"
                appearance="outline"
                disabled={busy || !canCancel}
                onClick={onCancel}
              >
                Hủy buổi
              </Button>
            </>
          )}
          {isLive && (
            <Button
              type="button"
              variant="danger"
              appearance="outline"
              disabled={busy}
              onClick={onEnd}
            >
              Kết thúc buổi
            </Button>
          )}
          {(liveClass.status === 'COMPLETED' ? canStart : !isOver && liveClass.status !== 'CANCELLED') && (
            <Button type="button" disabled={busy || !canStart} onClick={onStart}>
              {startLabel}
            </Button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <TeacherAbsenceReport classId={liveClass.id} canReport={isScheduled && Date.parse(liveClass.startTime) > nowMs && liveClass.published !== false} />
        <div className="flex flex-wrap items-center gap-2">
          <LiveClassStatus status={liveClass.status} published={liveClass.published} />
          <LiveClassRecordingLink liveClass={liveClass} host />
          {liveClass.refunded && <Status tone="warning">Đã hoàn Star</Status>}
          {liveClass.lateCancel && <Status tone="warning">Hủy sát giờ</Status>}
          {liveClass.makeupForId && <Status tone="info">Buổi bù</Status>}
        </div>

        {!isManagerAssigned(liveClass) && !canMove && isScheduled && <Notice tone="info">{moveDeadlineText}</Notice>}

        {(absent || liveClass.lateCancel) && (
          <Notice tone="warning">
            {absent
              ? 'Bạn không mở lớp nên buổi này tính là vắng mặt.'
              : 'Buổi này bị hủy sát giờ nên tính là vắng mặt.'}
            {` Phải đặt buổi bù trong ${makeupDays} ngày.`}
            {liveClass.makeupDueAt && (
              <span className="block">
                Hạn đặt buổi bù: {formatClockFromInstant(liveClass.makeupDueAt)}{' '}
                {formatDdMmYyyy(dateKeyOfInstant(liveClass.makeupDueAt))}
              </span>
            )}
          </Notice>
        )}
        {liveClass.makeupDueAt && !absent && !liveClass.lateCancel && (
          <Notice tone="info">
            Hạn đặt buổi bù: {formatClockFromInstant(liveClass.makeupDueAt)}{' '}
            {formatDdMmYyyy(dateKeyOfInstant(liveClass.makeupDueAt))}
          </Notice>
        )}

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
            {
              label: 'Chỗ đã giữ',
              required: true,
              value: liveClass.bookedCount ?? liveClass.admittedCount ?? admissions.length,
            },
            {
              label: 'Mở lớp lúc',
              value: liveClass.actualStartAt
                ? formatClockFromInstant(liveClass.actualStartAt)
                : undefined,
            },
            {
              label: 'Kết thúc lúc',
              value: liveClass.actualEndAt
                ? formatClockFromInstant(liveClass.actualEndAt)
                : undefined,
            },
          ]}
        />

        {liveClass.description && (
          <DetailSection title="Nội dung">
            <p className="text-sm whitespace-pre-wrap text-text-primary">{liveClass.description}</p>
          </DetailSection>
        )}
        {liveClass.needsAttention && liveClass.attentionReason && (
          <Notice tone="warning">{liveClass.attentionReason}</Notice>
        )}
        <LiveClassAdmissionsSection
          admissions={admissions}
          loading={admissionsResource.status === 'loading'}
          errorMessage={
            admissionsResource.status === 'error' ? admissionsResource.errorMessage : undefined
          }
          onRetry={admissionsResource.reload}
        />
      </div>
    </ConsoleDialog>
  )
}
