/** The sizes the paper can be drawn at, 1 being its printed size. */
export const PAPER_ZOOMS = [0.75, 0.9, 1, 1.1, 1.25, 1.5] as const

/** A little above print size, which reads small on a laptop screen. */
export const DEFAULT_PAPER_ZOOM = 1.1

const ZOOM_KEY = 'hocluc.exam-paper-zoom'

/** The zoom the student last chose on this device, else the default. */
export function savedPaperZoom() {
  const saved = Number(localStorage.getItem(ZOOM_KEY))
  return (PAPER_ZOOMS as readonly number[]).includes(saved) ? saved : DEFAULT_PAPER_ZOOM
}

export function savePaperZoom(zoom: number) {
  localStorage.setItem(ZOOM_KEY, String(zoom))
}
