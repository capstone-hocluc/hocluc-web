import { useEffect, useRef, type RefObject } from 'react'
import { useExamDoc } from './exam-doc-context'
import Ruler from './ruler/Ruler'
import { useSheetZoom } from './use-sheet-zoom'

type Props = {
  /** The element the sheets scroll in; the ruler follows it sideways. */
  scroller: RefObject<HTMLElement | null>
}

/**
 * The ruler as a bar of its own above the scrolling sheets. A sticky ruler inside the scroller is redrawn at a
 * fraction of a pixel off on every wheel step, and its marks shake. The bar keeps the scroller's scrollbar gutter, so
 * it is centred over the same width as the sheet, and copies its sideways scroll.
 */
export default function DocRuler({ scroller }: Props) {
  const { showRuler } = useExamDoc()
  return showRuler ? <RulerBar scroller={scroller} /> : null
}

function RulerBar({ scroller }: Props) {
  const bar = useRef<HTMLDivElement>(null)
  const ruler = useRef<HTMLDivElement>(null)
  const zoom = useSheetZoom(ruler)

  // Listened for on the document (scroll events do not bubble, but they pass it on the way down): the screen may swap
  // the scroller element while the ruler stays.
  useEffect(() => {
    const follow = (event?: Event) => {
      const source = scroller.current
      if (!source || !bar.current || (event && event.target !== source)) return
      bar.current.scrollLeft = source.scrollLeft
    }
    follow()
    document.addEventListener('scroll', follow, { capture: true, passive: true })
    return () => document.removeEventListener('scroll', follow, { capture: true })
  }, [scroller])

  return (
    <div
      ref={bar}
      className="app-scroll shrink-0 overflow-hidden bg-background-gray-secondary py-0.5 [scrollbar-gutter:stable] print:hidden"
    >
      <div ref={ruler} className="mx-auto w-fit px-4" style={{ zoom }}>
        <Ruler />
      </div>
    </div>
  )
}
