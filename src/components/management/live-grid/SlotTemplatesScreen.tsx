import { useState } from 'react'
import { useLiveGridAction } from '../../../hooks/useLiveGridAction'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { WEEKDAYS_ORDERED } from '../../../lib/liveScheduleFormat'
import { liveGridError, liveSlotsApi, type SlotTemplate } from '../../../services/liveWeekService'
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRoot,
  TableRow,
} from '../../tailgrids/core/table'
import Button from '../../console/button'
import ConfirmDialog from '../../console/confirm-dialog'
import LiveGridSkeleton from '../../console/live-grid/LiveGridSkeleton'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import SlotTemplateDialog from './SlotTemplateDialog'

type Dialog = { type: 'create' } | { type: 'edit' | 'remove'; slot: SlotTemplate }

export default function SlotTemplatesScreen({ readOnly }: { readOnly: boolean }) {
  const slots = useScheduleResource('live-slot-templates', liveSlotsApi.list, liveGridError)
  const action = useLiveGridAction()
  const [dialog, setDialog] = useState<Dialog | null>(null)

  function closeDialog() {
    setDialog(null)
    action.clearError()
  }

  function onSaved() {
    closeDialog()
    slots.reload()
  }

  return (
    <div className="space-y-4">
      {!readOnly && (
        <div className="flex justify-end">
          <Button disabled={action.busy} onClick={() => setDialog({ type: 'create' })}>
            Thêm ca
          </Button>
        </div>
      )}
      {slots.status === 'loading' ? (
        <LiveGridSkeleton variant="slots" readOnly={readOnly} />
      ) : (
        <ScheduleResourceState
          noticeClassName="border-card-border bg-card-background"
          status={slots.status}
          errorMessage={slots.errorMessage}
          onRetry={slots.reload}
        >
          <div className="overflow-hidden rounded-xl border border-card-border bg-card-background">
            <TableRoot
              fullBleed
              aria-label="Ca chuẩn"
              className="min-w-[34rem] table-fixed text-sm"
            >
              <TableHeader className="bg-background-gray-secondary [&_th]:border-card-border [&_th]:text-sm!">
                <TableRow>
                  <TableHead scope="col">Thứ</TableHead>
                  <TableHead scope="col">Giờ bắt đầu</TableHead>
                  <TableHead scope="col">Thời lượng</TableHead>
                  {!readOnly && <TableHead scope="col">Thao tác</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(slots.data ?? []).map((slot) => (
                  <TableRow key={slot.id} className="[&>td]:border-card-border">
                    <TableCell>{WEEKDAYS_ORDERED[slot.dayOfWeek - 1]?.label}</TableCell>
                    <TableCell>{slot.startTime.slice(0, 5)}</TableCell>
                    <TableCell>{slot.durationMinutes} phút</TableCell>
                    {!readOnly && (
                      <TableCell>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            className="text-sm"
                            size="sm"
                            appearance="outline"
                            disabled={action.busy}
                            onClick={() => setDialog({ type: 'edit', slot })}
                          >
                            Sửa
                          </Button>
                          <Button
                            className="text-sm"
                            size="sm"
                            appearance="ghost"
                            variant="danger"
                            disabled={action.busy}
                            onClick={() => setDialog({ type: 'remove', slot })}
                          >
                            Xóa
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {!slots.data?.length && (
                  <TableRow>
                    <TableCell
                      colSpan={readOnly ? 3 : 4}
                      className="text-center text-text-secondary"
                    >
                      Chưa có ca chuẩn.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </TableRoot>
          </div>
        </ScheduleResourceState>
      )}

      {dialog && dialog.type !== 'remove' && (
        <SlotTemplateDialog
          slot={dialog.type === 'edit' ? dialog.slot : null}
          busy={action.busy}
          error={action.error}
          onClose={closeDialog}
          onSave={(body) => {
            void action.run(
              () =>
                dialog.type === 'edit'
                  ? liveSlotsApi.update(dialog.slot.id, body)
                  : liveSlotsApi.create(body),
              onSaved
            )
          }}
        />
      )}
      {dialog?.type === 'remove' && (
        <ConfirmDialog
          title="Xóa ca chuẩn?"
          description={
            action.error ? (
              <span role="alert" className="text-danger">
                {action.error}
              </span>
            ) : (
              'Ca này sẽ không còn để nhận. Các buổi đã nhận vẫn giữ nguyên.'
            )
          }
          cancelLabel="Hủy"
          confirmLabel="Xóa ca"
          variant="danger"
          busy={action.busy}
          onCancel={closeDialog}
          onConfirm={() => void action.run(() => liveSlotsApi.remove(dialog.slot.id), onSaved)}
        />
      )}
    </div>
  )
}
