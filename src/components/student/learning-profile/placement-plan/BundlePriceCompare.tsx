import { formatVnd } from './placement-plan-format'

/** Bundle price against buying the same courses one by one, as two bars on one scale. */
export default function BundlePriceCompare({ price, separatePrice }: { price: number; separatePrice: number }) {
  const max = Math.max(price, separatePrice, 1)
  const rows = [
    { label: 'Giá gói', value: price, bar: 'bg-primary', text: 'text-text-heading' },
    { label: 'Mua lẻ', value: separatePrice, bar: 'bg-[#c7d2e0]', text: 'text-text-body line-through decoration-1' },
  ]
  return (
    <dl className="space-y-2">
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-x-2 gap-y-0.5 text-sm">
          <dt className="text-xs text-text-body">{row.label}</dt>
          <dd className={`text-right font-bold ${row.text}`}>{formatVnd(row.value)}</dd>
          <div className="col-span-2 h-2 overflow-hidden rounded-full bg-surface-hover" aria-hidden>
            <div className={`h-full rounded-full ${row.bar}`} style={{ width: `${Math.max(4, (row.value / max) * 100)}%` }} />
          </div>
        </div>
      ))}
    </dl>
  )
}
