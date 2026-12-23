import { useState } from 'react'
import { ConsoleTabs, ConsoleTabsContent, ConsoleTabsList, ConsoleTabsTrigger } from '../../components/console/tabs'
import TeacherAvailabilityRegistration from '../../components/teacher/TeacherAvailabilityRegistration'
import ConfirmDialog from '../../components/console/confirm-dialog'
import Notice from '../../components/console/notice'
import TeacherScheduleMakeups from '../../components/teacher/booking/TeacherScheduleMakeups'
import TeacherPageHeader from '../../components/teacher/TeacherPageHeader'
import TeacherNextClassCard from '../../components/teacher/TeacherNextClassCard'
import TeacherTodoPanel from '../../components/teacher/TeacherTodoPanel'
import TeacherZoomCard from '../../components/teacher/TeacherZoomCard'
import TeacherClassDetailDialog from '../../components/teacher/TeacherClassDetailDialog'
import TeacherMoveClassDialog from '../../components/teacher/TeacherMoveClassDialog'
import TeacherCancelClassDialog from '../../components/teacher/TeacherCancelClassDialog'
import ScheduleResourceState from '../../components/console/schedule/schedule-resource-state'
import WeekNavigator from '../../components/console/schedule/week-navigator'
import LiveScheduleSkeleton from '../../components/console/schedule/live-schedule-skeleton'
import LiveWeekGrid from '../../components/console/schedule/live-week-grid'
import LiveClassListView from '../../components/console/schedule/live-class-list-view'
import ScheduleViewToggle from '../../components/console/schedule/schedule-view-toggle'
import LiveClassContentDialog from '../../components/console/schedule/live-class-content-dialog'
import { FilterToolbar } from '../../components/console/filter-toolbar'
import SelectField from '../../components/console/select-field'
import CountLimitedScroll from '../../components/teacher/CountLimitedScroll'
import { useTeacherSchedule } from '../../hooks/useTeacherSchedule'
import { useZoomRoomPreload } from '../../hooks/useZoomRoomPreload'
import { END_CLASS_TEXT, formatWeekRangeLabel } from '../../lib/liveScheduleFormat'
import { teacherNeedsZoom, type ConsoleLiveClass } from '../../services/liveClassService'

const STATUS_OPTIONS = [
  { id: 'all', label: 'Trạng thái: Tất cả' },
  { id: 'SCHEDULED', label: 'Sắp diễn ra' },
  { id: 'LIVE', label: 'Đang dạy' },
  { id: 'COMPLETED', label: 'Đã dạy' },
  { id: 'CANCELLED', label: 'Đã hủy' },
  { id: 'TEACHER_ABSENT', label: 'Giảng viên vắng' },
  { id: 'DRAFT', label: 'Chưa công bố' },
]

export default function TeacherSchedulePage() {
  const t = useTeacherSchedule()
  useZoomRoomPreload(t.nextClass, t.nowMs)
  const [view, setView] = useState<'week' | 'list'>('list')
  const [statusFilter, setStatusFilter] = useState('all')
  const filteredClasses = t.weekClasses.filter(item => statusFilter === 'all' ||
    (item.published === false ? 'DRAFT' : item.status) === statusFilter)
  const statusSelect = <SelectField ariaLabel="Lọc theo trạng thái buổi học" options={STATUS_OPTIONS}
    value={statusFilter} onChange={setStatusFilter} searchable={false}
    triggerClassName="h-9 min-w-36 text-xs shadow-none" />
  const weekLabel = formatWeekRangeLabel(t.weekStart)
  const zoomMissing = teacherNeedsZoom(t.zoomAccount)
  // A round named in the link (from its email or notification) opens on its form, even when this page is already open.
  const linkedRound = new URLSearchParams(window.location.search).get('availabilityRound') ?? ''
  const startLabelOf = (liveClass: ConsoleLiveClass) =>
    !t.canOpenClass(liveClass) ? t.openFromText(liveClass) : liveClass.status === 'COMPLETED' ? 'Mở lại lớp' : 'Vào dạy'

  return (
    <div className="space-y-5">
      <TeacherPageHeader title="Lịch dạy" />
      <ConsoleTabs key={linkedRound} defaultValue={linkedRound ? 'availability' : 'teaching'}>
        <ConsoleTabsList aria-label="Lịch giảng viên">
          <ConsoleTabsTrigger value="teaching">Lịch dạy</ConsoleTabsTrigger>
          <ConsoleTabsTrigger value="availability">Đăng ký lịch rảnh</ConsoleTabsTrigger>
        </ConsoleTabsList>
        <ConsoleTabsContent value="availability"><TeacherAvailabilityRegistration /></ConsoleTabsContent>
        <ConsoleTabsContent value="teaching">

      {t.notice && <Notice tone="info">{t.notice}</Notice>}

      {t.status === 'loading' ? (
        <LiveScheduleSkeleton variant="teacher" />
      ) : (
        <ScheduleResourceState
          status={t.status}
          errorMessage={t.errorMessage || 'Không tải được lịch dạy.'}
          onRetry={t.reloadAll}
        >
          {t.errorMessage && <Notice tone="danger">{t.errorMessage}</Notice>}

          {t.nextClass && (
            <TeacherNextClassCard
              liveClass={t.nextClass}
              nowMs={t.nowMs}
              busy={t.busy}
              canStart={t.canOpenClass(t.nextClass)}
              startLabel={startLabelOf(t.nextClass)}
              zoomMissing={zoomMissing}
              onOpenContent={() => t.setContentTarget(t.nextClass)}
              onStart={() => void t.handleStart(t.nextClass!)}
              onEnd={() => t.setEndTarget(t.nextClass)}
            />
          )}

          <div className="flex flex-col items-start gap-5 lg:flex-row">
            <section className="w-full min-w-0 flex-1 overflow-hidden rounded-xl border border-card-border bg-card-background">
              <FilterToolbar>
                <WeekNavigator
                  label={weekLabel}
                  onPrev={t.goPrevWeek}
                  onNext={t.goNextWeek}
                />
                {view === 'week' && statusSelect}
                <ScheduleViewToggle view={view} onChange={setView} />
              </FilterToolbar>
              {view === 'week' ? <LiveWeekGrid
                bare
                weekStart={t.weekStart}
                classes={filteredClasses}
                selectedId={t.selectedClass?.id}
                onSelect={(item) => t.setSelectedClass(item)}
                mode="teacher"
                showLegend={false}
              /> : <CountLimitedScroll count={5} rowSelector="tbody > tr" label="Bảng lịch dạy">
                <LiveClassListView classes={filteredClasses} selectedId={t.selectedClass?.id} onSelect={t.setSelectedClass}
                  onEditTitle={t.setContentTarget} statusHeader={statusSelect} emptyMessage="Không có buổi học phù hợp trong tuần này." />
              </CountLimitedScroll>}
            </section>
            <div className="flex w-full shrink-0 flex-col gap-5 lg:w-[320px]">
              <TeacherZoomCard
                zoomAccount={t.zoomAccount}
                loading={t.zoomLoading}
                busy={t.zoomBusy}
                onConnect={() => void t.handleConnectZoom()}
                onDisconnect={() => void t.handleDisconnectZoom()}
                onUseForClasses={(use) => void t.handleZoomForClasses(use)}
              />
              <TeacherTodoPanel
                todos={t.todos}
                onOpenContent={(item) => t.setContentTarget(item)}
              />
            </div>
          </div>
        </ScheduleResourceState>
      )}

      <TeacherScheduleMakeups onBooked={t.reloadAll} />

      {t.selectedClass && (
        <TeacherClassDetailDialog
          liveClass={t.selectedClass}
          nowMs={t.nowMs}
          busy={t.busy}
          canStart={t.canOpenClass(t.selectedClass)}
          startLabel={startLabelOf(t.selectedClass)}
          canMove={t.canMoveClass(t.selectedClass)}
          canCancel={t.canCancelClass(t.selectedClass)}
          moveDeadlineText={t.moveDeadlineText(t.selectedClass)}
          makeupDays={t.makeupDays}
          onClose={() => t.setSelectedClass(null)}
          onStart={() => void t.handleStart(t.selectedClass!)}
          onEnd={() => {
            const target = t.selectedClass
            t.setSelectedClass(null)
            t.setEndTarget(target)
          }}
          onOpenContent={() => {
            const target = t.selectedClass
            t.setSelectedClass(null)
            t.setContentTarget(target)
          }}
          onMove={() => {
            const target = t.selectedClass
            t.setSelectedClass(null)
            if (target) t.openMove(target)
          }}
          onCancel={() => {
            const target = t.selectedClass
            t.setSelectedClass(null)
            if (target) t.openCancel(target)
          }}
        />
      )}

      {t.endTarget && (
        <ConfirmDialog
          title="Kết thúc buổi học?"
          description={END_CLASS_TEXT}
          cancelLabel="Quay lại"
          confirmLabel="Kết thúc buổi"
          busyLabel="Đang kết thúc…"
          variant="danger"
          busy={t.busy}
          onCancel={() => t.setEndTarget(null)}
          onConfirm={() => void t.runEnd()}
        />
      )}

      {t.moveTarget && t.rules && (
        <TeacherMoveClassDialog
          liveClass={t.moveTarget}
          rules={t.rules}
          busy={t.busy}
          errorMessage={t.moveError}
          onClose={t.closeMove}
          onSubmit={t.runMove}
        />
      )}

      {t.cancelTarget && (
        <TeacherCancelClassDialog
          liveClass={t.cancelTarget}
          late={t.isLateCancel(t.cancelTarget)}
          makeupDays={t.makeupDays}
          busy={t.busy}
          errorMessage={t.cancelError}
          onClose={t.closeCancel}
          onSubmit={t.runCancel}
        />
      )}

      {t.contentTarget && (
        <LiveClassContentDialog
          liveClass={t.contentTarget}
          onClose={() => t.setContentTarget(null)}
          onSaved={() => {
            t.setContentTarget(null)
            t.reloadAll()
          }}
        />
      )}
        </ConsoleTabsContent>
      </ConsoleTabs>
    </div>
  )
}
