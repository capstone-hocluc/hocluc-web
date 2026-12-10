import type { ColumnDef } from '@tanstack/react-table'
import { fieldControlClass } from '../../console/form-field'
import { cn } from '../../../lib/cn'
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
    {
      id: 'value',
      header: 'Giá trị',
      cell: ({ row }) => {
        const f = row.original
        return (
          <input
            type="number"
            aria-label={f.label}
            min={0}
            max={1}
            step={0.01}
            className={cn(
              fieldControlClass,
              s.form[f.key] === s.saved[f.key] && 'text-text-tertiary'
            )}
            value={s.form[f.key]}
            disabled={s.busy}
            onChange={(e) => s.update(f.key, Number(e.target.value))}
            placeholder="Ví dụ: 0.8"
          />
        )
      },
      meta: { className: 'w-1/3' },
    },
    {
      id: 'range',
      header: 'Khoảng cho phép',
      cell: () => <span className="text-text-secondary">0 – 1</span>,
    },
  ]
}
