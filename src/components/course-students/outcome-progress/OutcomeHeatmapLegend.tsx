const ITEMS = [
  { className: 'border-badge-success-text/30 bg-badge-success-bg', label: 'Đạt ngưỡng' },
  { className: 'border-badge-warning-text/30 bg-badge-warning-bg', label: 'Gần đạt' },
  { className: 'border-badge-danger-text/30 bg-badge-danger-bg', label: 'Còn yếu' },
  { className: 'border-card-border bg-background-gray-secondary', label: 'Chưa có dữ liệu' },
]

/** Colour key for the heatmap cells; the achieved band follows the course's pass threshold. */
export default function OutcomeHeatmapLegend({ passThreshold }: { passThreshold: number }) {
  const threshold = Math.round((passThreshold > 0 ? passThreshold : 0.7) * 100)
  return (
    <ul aria-label="Chú giải màu tiến bộ" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-text-secondary">
      {ITEMS.map((item, index) => (
        <li key={item.label} className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={`size-3 rounded border ${item.className}`} />
          {index === 0 ? `${item.label} ${threshold}%` : item.label}
        </li>
      ))}
    </ul>
  )
}
