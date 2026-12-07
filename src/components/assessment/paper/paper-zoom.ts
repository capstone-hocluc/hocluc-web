/** The sizes the paper can be drawn at, 1 being its printed size. */
export const PAPER_ZOOMS = [0.75, 0.9, 1, 1.1, 1.25, 1.5] as const

const ZOOM_KEY = 'hocluc.exam-paper-zoom'

/** The zoom the student last chose on this device, else the printed size. */
export function savedPaperZoom() {
  const saved = Number(localStorage.getItem(ZOOM_KEY))
  return (PAPER_ZOOMS as readonly number[]).includes(saved) ? saved : 1
}

export function savePaperZoom(zoom: number) {
  localStorage.setItem(ZOOM_KEY, String(zoom))
}
