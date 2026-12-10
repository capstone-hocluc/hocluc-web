import type { ColumnDef } from '@tanstack/react-table'
import { cn } from '../../../lib/cn'
import Button from '../../console/button'
import DataTable from '../../console/data-table'
import { fieldControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import { useComposeSettings } from '../../../hooks/useComposeSettings'
import { composeFields, type ComposeField } from './composeFields'
import ComposeSettingsSkeleton from './ComposeSettingsSkeleton'
import SettingsTableFrame from './SettingsTableFrame'

export default function ComposeSettingsSection() {
  const state = useComposeSettings()
  if (state.loading) return <ComposeSettingsSkeleton />
  // A value still equal to the one loaded from the server reads gray until it is changed.
  const controlClass = (key: ComposeField['key']) => {
    const stored = state.settings?.values[key] ?? ''
    return cn(
      fieldControlClass,
      stored !== '' && state.form[key] === stored && 'text-text-tertiary'
    )
  }

  const columns: ColumnDef<ComposeField>[] = [
    {
      id: 'label',
      header: 'Thông số',
      cell: ({ row }) => <span className="font-medium">{row.original.label}</span>,
      meta: { className: 'w-1/3' },
    },
    {
      id: 'value',
      header: 'Giá trị',
      cell: ({ row }) => {
        const field = row.original
        return field.key === 'mathSandboxUrl' ? (
          <input
            type="url"
            aria-label={field.label}
            className={controlClass(field.key)}
            value={state.form.mathSandboxUrl ?? ''}
            disabled={state.busy}
            onChange={(e) => state.update('mathSandboxUrl', e.target.value)}
            placeholder="https://..."
          />
        ) : (
          <input
            type="number"
            aria-label={field.label}
            min={field.min}
            max={field.max}
            step={field.step}
            className={controlClass(field.key)}
            value={state.form[field.key]}
            disabled={state.busy}
            onChange={(e) => state.update(field.key, Number(e.target.value))}
            placeholder="Nhập số"
          />
        )
      },
      meta: { className: 'w-1/3' },
    },
    {
      id: 'range',
      header: 'Khoảng cho phép',
      cell: ({ row }) => <span className="text-text-secondary">{row.original.range}</span>,
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      {state.message && <Notice>{state.message}</Notice>}
      <SettingsTableFrame>
        <DataTable columns={columns} data={composeFields} getRowKey={(field) => field.key} />
      </SettingsTableFrame>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-text-tertiary">
          Nguồn: {state.settings?.source === 'database' ? 'Đã lưu' : 'Môi trường'}
        </span>
        <Button className="ml-auto" disabled={state.busy} onClick={() => void state.save()}>
          Lưu thông số
        </Button>
      </div>
    </div>
  )
}
