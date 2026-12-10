import type { ColumnDef } from '@tanstack/react-table'
import { fieldControlClass } from '../../console/form-field'
import { cn } from '../../../lib/cn'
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
    {
      id: 'value',
      header: 'Giá trị',
      cell: ({ row }) => {
        const f = row.original
        return (
          <input
            type="number"
            aria-label={f.label}
            min={f.min ?? 0}
            max={f.max}
            step={1}
            className={cn(fieldControlClass, s.form[f.key] === s.saved[f.key] && 'text-text-tertiary')}
            value={s.form[f.key]}
            disabled={s.busy}
            onChange={(e) => s.update(f.key, Number(e.target.value))}
            placeholder="Nhập số"
          />
        )
      },
      meta: { className: 'w-1/4' },
    },
    {
      id: 'range',
      header: 'Khoảng cho phép',
      cell: ({ row }) => (
        <span className="text-text-secondary">
          {row.original.min ?? 0} – {row.original.max}
        </span>
      ),
    },
  ]
}
