import { useEffect, useState, type RefObject } from 'react'
import { useExamDoc } from './exam-doc-context'

/** Sheet width (A4 at 96 dpi) plus the paper's side padding, in unscaled CSS pixels. */
const PAPER_WIDTH = (21 * 96) / 2.54 + 32
const MIN_FIT = 0.5

/**
 * The zoom the sheet is drawn at. At 100% the sheet shrinks to fit the column holding `child` (like a docs app beside
 * open side panels); other zoom levels are taken as asked, scrolling sideways if they must.
 */
export function useSheetZoom(child: RefObject<HTMLElement | null>) {
  const { zoom } = useExamDoc()
  const [fit, setFit] = useState(1)
  useEffect(() => {
    const column = child.current?.parentElement
    if (!column) return
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.max(MIN_FIT, Math.min(1, Math.floor((entry.contentRect.width / PAPER_WIDTH) * 100) / 100))
      setFit((current) => (current === next ? current : next))
    })
    observer.observe(column)
    return () => observer.disconnect()
  }, [child])
  return zoom === 1 ? fit : zoom
}
