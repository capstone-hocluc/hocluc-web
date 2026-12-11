import { Pencil, X } from '../../console/icons'
import type { ColumnDef } from '@tanstack/react-table'
import { cn } from '../../../lib/cn'
import Status from '../../console/status'
import Switch from '../../console/switch'
import Button from '../../console/button'
import { ChevronRight } from '../../console/icons'
import type { AiProvider } from '../../../services/aiSettingsService'
import ProviderHealth from './ProviderHealth'
import { formatCount, formatTokens, SETUP_LABEL, type ProviderRow } from './providerStatus'

interface Options {
  expanded: AiProvider | null
  busy: boolean
  onToggle: (provider: AiProvider) => void
  onSwitch: (provider: AiProvider, on: boolean) => void
}

export function providerColumns({
  expanded,
  busy,
  onToggle,
  onSwitch,
}: Options): ColumnDef<ProviderRow>[] {
  return [
    {
      id: 'provider',
      header: 'Nhà cung cấp',
      cell: ({ row }) => {
        const provider = row.original
        const open = expanded === provider.id
        const failed = provider.status?.health === 'ERROR'
        return (
          <div className="flex min-w-0 flex-col gap-1">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => onToggle(provider.id)}
              className="flex min-w-0 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-input-primary-focus-border"
            >
              <ChevronRight
                size={16}
                aria-hidden="true"
                className={cn(
                  'shrink-0 text-icon-tertiary transition-transform',
                  open && 'rotate-90'
                )}
              />
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white p-1.5">
                <img src={provider.logo} alt="" className="size-full object-contain" />
              </span>
              <span className="truncate font-semibold">{provider.label}</span>
            </button>
            {failed && provider.status?.lastError && (
              <p
                className="truncate pl-[4.25rem] text-xs text-danger"
                title={provider.status.lastError}
              >
                {provider.status.lastError}
              </p>
            )}
          </div>
        )
      },
      meta: { className: 'min-w-64 max-w-md' },
    },
    {
      id: 'setup',
      header: 'Trạng thái',
      cell: ({ row }) => {
        const setup = row.original.setup
        if (setup === 'unset')
          return <span className="whitespace-nowrap text-text-subtle">{SETUP_LABEL.unset}</span>
        return (
          <Status tone={setup === 'inUse' ? 'success' : 'neutral'}>{SETUP_LABEL[setup]}</Status>
        )
      },
    },
    {
      id: 'health',
      header: 'Kết nối',
      cell: ({ row }) => <ProviderHealth status={row.original.status} />,
    },
    {
      id: 'calls',
      header: 'Lượt gọi 30 ngày',
      cell: ({ row }) => {
        const month = row.original.status?.month
        if (!month?.calls) return <span className="text-text-subtle">0</span>
        return (
          <span className="whitespace-nowrap">
            {formatCount(month.calls)}
            {month.failures > 0 && (
              <span className="text-danger"> · {formatCount(month.failures)} lỗi</span>
            )}
          </span>
        )
      },
    },
    {
      id: 'tokens',
      header: 'Token 30 ngày',
      cell: ({ row }) => {
        const month = row.original.status?.month
        if (!month?.calls) return <span className="text-text-subtle">0</span>
        return (
          <span
            className="whitespace-nowrap"
            title={`${formatTokens(month.inputTokens)} vào · ${formatTokens(month.outputTokens)} ra`}
          >
            {formatTokens(month.inputTokens + month.outputTokens)}
          </span>
        )
      },
    },
    {
      id: 'use',
      header: 'Bật',
      cell: ({ row }) => (
        <Switch
          checked={row.original.setup === 'inUse'}
          disabled={busy}
          aria-label={`Dùng ${row.original.label}`}
          onCheckedChange={(on) => onSwitch(row.original.id, on)}
        />
      ),
      meta: { className: 'w-16' },
    },
    { id: 'actions', header: 'Thao tác', meta: { className: 'w-24 text-center' }, cell: ({ row }) => <Button size="icon" appearance="ghost" disabled={busy} onClick={() => onToggle(row.original.id)} aria-label={expanded === row.original.id ? 'Đóng' : 'Sửa'} title={expanded === row.original.id ? 'Đóng' : 'Sửa'}>{expanded === row.original.id ? <X size={18} /> : <Pencil size={18} />}</Button> },
  ]
}
