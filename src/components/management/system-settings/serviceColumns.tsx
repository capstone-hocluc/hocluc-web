import { Pencil, X } from '../../console/icons'
import type { ColumnDef } from '@tanstack/react-table'
import { cn } from '../../../lib/cn'
import { ChevronRight, Landmark, Mail, Video } from '../../console/icons'
import Status from '../../console/status'
import Button from '../../console/button'
export interface ServiceRow {
  id: string
}
interface Options {
  name: string
  open: boolean
  toggle: () => void
  summary: [string, string][]
  result: boolean | null
  enabled?: boolean
  busy: boolean
  setEnabled?: (value: boolean) => void
}
export function serviceColumns(o: Options): ColumnDef<ServiceRow>[] {
  return [
    {
      id: 'service',
      header: 'Dịch vụ',
      cell: () => (
        <button
          type="button"
          aria-expanded={o.open}
          onClick={o.toggle}
          className="flex items-center gap-3 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-input-primary-focus-border"
        >
          <ChevronRight
            size={16}
            aria-hidden="true"
            className={cn('text-icon-tertiary transition-transform', o.open && 'rotate-90')}
          />
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white p-1.5">
            {o.name === 'SePay' ? (
              <Landmark size={20} />
            ) : o.name === 'Zoom' ? (
              <Video size={20} />
            ) : (
              <Mail size={20} />
            )}
          </span>
          <span className="font-semibold">{o.name}</span>
        </button>
      ),
      meta: { className: 'min-w-56' },
    },
    ...o.summary.map(([label, value], i): ColumnDef<ServiceRow> => ({
      id: 'summary' + i,
      header: label,
      cell: () => value || '—',
    })),
    {
      id: 'connection',
      header: 'Kết nối',
      cell: () =>
        o.result === null ? (
          '—'
        ) : (
          <Status tone={o.result ? 'success' : 'danger'}>{o.result ? 'Tốt' : 'Lỗi'}</Status>
        ),
    },
    ...(o.setEnabled ? [{ id: 'enabled', header: 'Trạng thái', cell: () => o.enabled ? 'Đang bật' : 'Đang tắt' } satisfies ColumnDef<ServiceRow>] : []),
    { id: 'actions', header: 'Thao tác', meta: { className: 'w-24 text-center' }, cell: () => <Button size="icon" appearance="ghost" disabled={o.busy} onClick={o.toggle} aria-label={o.open ? 'Đóng' : 'Sửa'} title={o.open ? 'Đóng' : 'Sửa'}>{o.open ? <X size={18} /> : <Pencil size={18} />}</Button> },
  ]
}
