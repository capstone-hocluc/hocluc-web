import SettingRowEditor from './SettingRowEditor'
import type { ColumnDef } from '@tanstack/react-table'
import type { useCreditSettings } from '../../../hooks/useCreditSettings'
import { creditFields } from './creditFields'
type Field = (typeof creditFields)[number] | { key: 'milestones'; label: string }
export const rows: Field[] = [
  ...creditFields,
  { key: 'milestones', label: 'Mốc thưởng (ngày:Star)' },
]

export function creditColumns(s: ReturnType<typeof useCreditSettings>): ColumnDef<Field>[] {
  return [
    {
      id: 'label',
      header: 'Thông số',
      cell: ({ row }) => <span className="font-medium">{row.original.label}</span>,
      meta: { className: 'w-1/3' },
    },
    { id: 'value', header: 'Giá trị', cell: ({ row }) => <span className="text-text-secondary">{row.original.key === 'milestones' ? s.savedMilestones || '—' : s.saved[row.original.key]}</span>, meta: { className: 'w-1/4' } },
    {
      id: 'range',
      header: 'Khoảng cho phép',
      cell: ({ row }) => {
        const f = row.original
        return (
          <span className="text-text-secondary">
            {f.key === 'milestones'
              ? 'Ngày: 1 – 3650; Star: 0 – 1000000'
              : `${f.min ?? 0} – ${f.max}`}
          </span>
        )
      },
    },
    {
      id: 'actions',
      header: 'Thao tác',
      cell: ({ row }) => {
        const f = row.original
        if (f.key === 'milestones') return <SettingRowEditor type="text" label={f.label} value={s.savedMilestones} busy={s.busy || !s.settings} onSave={(value) => s.save(s.saved, value)} />
        return <SettingRowEditor label={f.label} value={s.saved[f.key]} busy={s.busy || !s.settings} min={f.min ?? 0} max={f.max} step={1} onSave={(value) => s.save({ ...s.saved, [f.key]: Number(value) }, s.savedMilestones)} />
      },
      meta: { className: 'w-24 text-center' },
    },
  ]
}
