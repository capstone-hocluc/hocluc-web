import { Pencil, X } from '../../console/icons'
import type { ColumnDef } from '@tanstack/react-table'
import { cn } from '../../../lib/cn'
import Status from '../../console/status'
import Button from '../../console/button'
import { ChevronRight } from '../../console/icons'
import type { useJevSettings } from '../../../hooks/useJevSettings'
import type { AiProviderStatus } from '../../../services/aiSettingsService'
import ProviderHealth from './ProviderHealth'
import typesafe from '../../../assets/ai-providers/typesafe.svg'

type JevState = ReturnType<typeof useJevSettings>
export interface JevRow {
  id: 'jev'
}

const muted = (text: string) => <span className="text-text-subtle">{text}</span>

export function jevColumns(
  state: JevState,
  /** Jev's calls so far; its latest one decides the connection shown until a check is run here. */
  used: AiProviderStatus | null,
  open: boolean,
  onToggle: () => void
): ColumnDef<JevRow>[] {
  return [
    {
      id: 'service',
      header: 'Dịch vụ',
      cell: () => (
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-w-0 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-input-primary-focus-border"
        >
          <ChevronRight
            size={16}
            aria-hidden="true"
            className={cn('shrink-0 text-icon-tertiary transition-transform', open && 'rotate-90')}
          />
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white p-1.5">
            <img src={typesafe} alt="" className="size-full object-contain" />
          </span>
          <span className="truncate font-semibold">TypeSafe Jev</span>
        </button>
      ),
      meta: { className: 'min-w-56' },
    },
    {
      id: 'model',
      header: 'Model',
      cell: () => state.form.model || muted('—'),
    },
    {
      id: 'address',
      header: 'Địa chỉ',
      cell: () =>
        state.form.baseUrl ? (
          <span className="block max-w-xs truncate" title={state.form.baseUrl}>
            {state.form.baseUrl}
          </span>
        ) : (
          muted('—')
        ),
    },
    {
      id: 'key',
      header: 'Khóa API',
      cell: () => state.masked || muted('Chưa có'),
    },
    {
      id: 'check',
      header: 'Kết nối',
      cell: () =>
        !state.result ? (
          <ProviderHealth status={used ?? undefined} />
        ) : state.result.ok ? (
          <Status tone="success">Tốt</Status>
        ) : (
          <Status tone="danger">Lỗi</Status>
        ),
    },
    { id: 'actions', header: 'Thao tác', meta: { className: 'w-24 text-center' }, cell: () => <Button size="icon" appearance="ghost" onClick={onToggle} aria-label={open ? 'Đóng' : 'Sửa'} title={open ? 'Đóng' : 'Sửa'}>{open ? <X size={18} /> : <Pencil size={18} />}</Button> },
  ]
}
