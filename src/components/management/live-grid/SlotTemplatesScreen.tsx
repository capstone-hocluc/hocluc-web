import { useSlotTemplates } from '../../../hooks/useSlotTemplates'
import { WEEKDAYS_ORDERED } from '../../../lib/liveScheduleFormat'
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRoot,
  TableRow,
} from '../../tailgrids/core/table'
import Button from '../../console/button'
import Card, { CardTitle } from '../../console/card'
import ConfirmDialog from '../../console/confirm-dialog'
import { FilterToolbar } from '../../console/filter-toolbar'
import { Plus } from '../../console/icons'
import LiveGridSkeleton from '../../console/live-grid/LiveGridSkeleton'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import SlotTemplateDialog from './SlotTemplateDialog'

export default function SlotTemplatesScreen({ readOnly }: { readOnly: boolean }) {
  const { slots, action, dialog, setDialog, closeDialog, save, remove } = useSlotTemplates()
  const add = (
    <Button disabled={action.busy} onClick={() => setDialog({ type: 'create' })}>
      <Plus size={18} aria-hidden="true" />
      Thêm ca
    </Button>
  )

  return (
    <Card as="section" padding="none" className="overflow-hidden">
      <FilterToolbar>
        <CardTitle className="mb-0">Ca chuẩn</CardTitle>
        {!readOnly && slots.data?.length !== 0 && add}
      </FilterToolbar>
      {slots.status === 'loading' ? (
        <LiveGridSkeleton variant="slots" readOnly={readOnly} />
      ) : (
        <ScheduleResourceState
          noticeClassName="border-card-border bg-card-background"
          status={slots.status}
          errorMessage={slots.errorMessage}
          onRetry={slots.reload}
          inset
          empty={slots.data?.length === 0}
          emptyMessage="Chưa có ca chuẩn."
          emptyAction={readOnly ? undefined : add}
        >
          <TableRoot
            fullBleed
            aria-label="Ca chuẩn"
            className="w-full min-w-[34rem] table-fixed text-sm"
          >
            <TableHeader className="bg-background-gray-secondary [&_th]:border-card-border [&_th]:text-sm!">
              <TableRow>
                <TableHead scope="col">Thứ</TableHead>
                <TableHead scope="col">Giờ bắt đầu</TableHead>
                <TableHead scope="col">Thời lượng</TableHead>
                {!readOnly && <TableHead scope="col" className="text-right">Thao tác</TableHead>}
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
                    <div className="flex flex-wrap justify-end gap-2">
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
            </TableBody>
          </TableRoot>
        </ScheduleResourceState>
      )}

      {dialog && dialog.type !== 'remove' && (
        <SlotTemplateDialog
          slot={dialog.type === 'edit' ? dialog.slot : null}
          busy={action.busy}
          error={action.error}
          onClose={closeDialog}
          onSave={save}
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
          onConfirm={remove}
        />
      )}
    </Card>
  )
}
