import type { ColumnDef } from '@tanstack/react-table'
import { fieldControlClass } from '../../console/form-field'
import { cn } from '../../../lib/cn'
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
    {
      id: 'value',
      header: 'Giá trị',
      cell: ({ row }) => {
        const f = row.original
        if (f.key === 'milestones')
          return (
            <input
              aria-label={f.label}
              className={cn(
                fieldControlClass,
                s.milestones === s.savedMilestones && 'text-text-tertiary'
              )}
              value={s.milestones}
              placeholder="7:5, 30:20"
              disabled={s.busy}
              onChange={(e) => s.setMilestones(e.target.value)}
            />
          )
        return (
          <input
            type="number"
            aria-label={f.label}
            min={f.min ?? 0}
            max={f.max}
            step={1}
            className={cn(
              fieldControlClass,
              s.form[f.key] === s.saved[f.key] && 'text-text-tertiary'
            )}
            value={s.form[f.key]}
            disabled={s.busy}
            onChange={(e) => s.update(f.key, Number(e.target.value))}
            placeholder="Nhập số"
          />
        )
      },
      meta: { className: 'w-1/3' },
    },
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
  ]
}
