import SettingsSearch from '../system-settings/SettingsSearch'
import { matchesSettingsSearch } from '../system-settings/settingsSearchMatch'
import { useMemo, useState } from 'react'
import useStableSettings from '../system-settings/useStableSettings'
import type { ColumnDef } from '@tanstack/react-table'
import DataTable from '../../console/data-table'
import SettingRowEditor from '../system-settings/SettingRowEditor'
import Notice from '../../console/notice'
import { useComposeSettings } from '../../../hooks/useComposeSettings'
import { composeFields, type ComposeField } from './composeFields'
import ComposeSettingsSkeleton from './ComposeSettingsSkeleton'
import SettingsTableFrame from './SettingsTableFrame'

export default function ComposeSettingsSection() {
  const [query, setQuery] = useState('')
  const state = useComposeSettings()
  const stable = useStableSettings(state)
  const columns: ColumnDef<ComposeField>[] = useMemo(() => [
    {
      id: 'label',
      header: 'Thông số',
      cell: ({ row }) => <span className="font-medium">{row.original.label}</span>,
      meta: { className: 'w-1/3' },
    },
    { id: 'value', header: 'Giá trị', cell: ({ row }) => <span className="break-all text-text-secondary">{stable.form[row.original.key] ?? '—'}</span>, meta: { className: 'w-1/4' } },
    {
      id: 'range',
      header: 'Khoảng cho phép',
      cell: ({ row }) => <span className="text-text-secondary">{row.original.range}</span>,
    },
    {
      id: 'actions',
      header: 'Thao tác',
      cell: ({ row }) => {
        const field = row.original
        return <SettingRowEditor label={field.label} value={stable.form[field.key] ?? ''} busy={stable.busy || !stable.settings} type={field.key === 'mathSandboxUrl' ? 'url' : 'number'} min={field.min} max={field.max} step={field.step} onSave={(value) => stable.save({ ...stable.form, [field.key]: field.key === 'mathSandboxUrl' ? value : Number(value) })} />
      },
      meta: { className: 'w-24 text-center' },
    },
  ], [stable])

  if (state.loading) return <ComposeSettingsSkeleton />
  return (
    <div className="flex flex-col gap-4">
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      {state.message && <Notice>{state.message}</Notice>}
      <SettingsSearch value={query} onChange={setQuery} />
      <SettingsTableFrame>
        <DataTable columns={columns} data={composeFields.filter((field) => matchesSettingsSearch(field.label, query))} emptyMessage="Không tìm thấy cấu hình." getRowKey={(field) => field.key} />
      </SettingsTableFrame>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-text-tertiary">
          Nguồn: {state.settings?.source === 'database' ? 'Đã lưu' : 'Môi trường'}
        </span>
      </div>
    </div>
  )
}