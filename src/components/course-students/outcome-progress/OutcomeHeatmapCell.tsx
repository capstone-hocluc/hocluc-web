import { cn } from '../../../lib/cn'
import { HEATMAP_TONE_CLASS, clampMastery, formatMasteryTransition, heatmapTone } from './outcome-heatmap-format'
import type { HeatmapCellValue } from './outcome-heatmap-groups'

interface OutcomeHeatmapCellProps {
  cell: HeatmapCellValue | undefined
  passThreshold: number
  isAverage?: boolean
}

/** One student x CLO (or x course) cell: "40→75%" coloured by current mastery. */
export default function OutcomeHeatmapCell({ cell, passThreshold, isAverage = false }: OutcomeHeatmapCellProps) {
  const entry = clampMastery(cell?.entry)
  const current = clampMastery(cell?.current)
  const tone = heatmapTone(current, passThreshold)
  const title = entry == null && current == null
    ? 'Chưa có dữ liệu đánh giá'
    : `Vào khóa ${entry == null ? '—' : `${Math.round(entry * 100)}%`} → hiện tại ${current == null ? '—' : `${Math.round(current * 100)}%`}`
  return (
    <td
      title={title}
      className={cn(
        'h-12 border-b border-l border-b-card-border border-l-white px-3 py-0 text-center text-sm font-bold whitespace-nowrap tabular-nums',
        HEATMAP_TONE_CLASS[tone],
        isAverage && 'font-extrabold'
      )}
    >
      {formatMasteryTransition(cell?.entry, cell?.current)}
    </td>
  )
}
