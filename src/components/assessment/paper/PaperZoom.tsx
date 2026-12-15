import styles from '../AssessmentWorkspace.module.css'
import { DEFAULT_PAPER_ZOOM, PAPER_ZOOMS } from './paper-zoom'

interface PaperZoomProps {
  value: number
  onChange: (zoom: number) => void
}

/**
 * Zooms the paper in or out a step at a time; the percentage takes it back to the default size. It stays at the
 * desk's top right as the paper scrolls.
 */
function PaperZoom({ value, onChange }: PaperZoomProps) {
  const at = PAPER_ZOOMS.indexOf(value as (typeof PAPER_ZOOMS)[number])
  return (
    <div className={styles.zoomDock}>
      <div className={styles.zoom} role="group" aria-label="Cỡ đề">
        <span aria-hidden>Cỡ đề</span>
        <button type="button" aria-label="Phóng to đề" disabled={at >= PAPER_ZOOMS.length - 1} onClick={() => onChange(PAPER_ZOOMS[at + 1])}>+</button>
        <button type="button" aria-label="Về cỡ mặc định" title="Về cỡ mặc định" className={styles.zoomValue} onClick={() => onChange(DEFAULT_PAPER_ZOOM)}>
          {Math.round(value * 100)}%
        </button>
        <button type="button" aria-label="Thu nhỏ đề" disabled={at <= 0} onClick={() => onChange(PAPER_ZOOMS[at - 1])}>−</button>
      </div>
    </div>
  )
}

export default PaperZoom
