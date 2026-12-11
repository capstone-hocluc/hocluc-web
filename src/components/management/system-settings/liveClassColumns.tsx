import SettingRowEditor from './SettingRowEditor'
import type { ColumnDef } from '@tanstack/react-table'
import type { useLiveClassSettings } from '../../../hooks/useLiveClassSettings'
import type { LiveClassField } from './liveClassFields'

export function liveClassColumns(s: ReturnType<typeof useLiveClassSettings>): ColumnDef<LiveClassField>[] {
  return [
    {
      id: 'label',
      header: 'Thông số',
      cell: ({ row }) => (
        <span className="flex flex-col gap-0.5">
          <span className="font-medium">{row.original.label}</span>
          {row.original.hint && <span className="text-sm font-normal text-text-tertiary">{row.original.hint}</span>}
        </span>
      ),
      meta: { className: 'w-2/5' },
    },
    { id: 'value', header: 'Giá trị', cell: ({ row }) => <span className="text-text-secondary">{s.saved[row.original.key]}</span>, meta: { className: 'w-1/4' } },
    {
      id: 'range',
      header: 'Khoảng cho phép',
      cell: ({ row }) => (
        <span className="text-text-secondary">
          {row.original.min ?? 0} – {row.original.max}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Thao tác',
      cell: ({ row }) => {
        const f = row.original
        return <SettingRowEditor label={f.label} value={s.saved[f.key]} busy={s.busy || !s.settings} min={f.min ?? 0} max={f.max} step={1} onSave={(value) => s.save({ ...s.saved, [f.key]: Number(value) })} />
      },
      meta: { className: 'w-24 text-center' },
    },
  ]
}
