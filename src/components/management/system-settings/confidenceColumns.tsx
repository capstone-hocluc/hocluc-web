import SettingRowEditor from './SettingRowEditor'
import type { ColumnDef } from '@tanstack/react-table'
import type { useConfidenceSettings } from '../../../hooks/useConfidenceSettings'
import { confidenceFields } from './confidenceFields'
type Field = (typeof confidenceFields)[number]
export const rows: Field[] = confidenceFields

export function confidenceColumns(s: ReturnType<typeof useConfidenceSettings>): ColumnDef<Field>[] {
  return [
    {
      id: 'label',
      header: 'Thông số',
      cell: ({ row }) => <span className="font-medium">{row.original.label}</span>,
      meta: { className: 'w-1/3' },
    },
    { id: 'value', header: 'Giá trị', cell: ({ row }) => <span className="text-text-secondary">{s.saved[row.original.key]}</span>, meta: { className: 'w-1/4' } },
    {
      id: 'range',
      header: 'Khoảng cho phép',
      cell: () => <span className="text-text-secondary">0 – 1</span>,
    },
    {
      id: 'actions',
      header: 'Thao tác',
      cell: ({ row }) => {
        const f = row.original
        return <SettingRowEditor label={f.label} value={s.saved[f.key]} busy={s.busy || !s.settings} min={0} max={1} step={0.01} onSave={(value) => s.save({ ...s.saved, [f.key]: Number(value) })} />
      },
      meta: { className: 'w-24 text-center' },
    },
  ]
}
