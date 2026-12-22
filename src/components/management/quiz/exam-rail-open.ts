import { createContext } from 'react'

// The question another screen asks the editor to show, handed over across the navigation that opens its quiz.
let requested: { quizId: string; questionId: string } | null = null

/** Asks for `questionId` when `quizId` opens next; without a question the quiz opens at its top. */
export function requestQuestion(quizId: string, questionId?: string) {
  requested = questionId ? { quizId, questionId } : null
}

export function requestedQuestion(quizId: string): string | null {
  return requested?.quizId === quizId ? requested.questionId : null
}

/** Forgets the request once the editor has read it. */
export function clearRequestedQuestion() {
  requested = null
}

/** Opens another quiz of the console in place of the one being edited, through the address. */
export const OpenQuizContext = createContext<((quizId: string) => void) | null>(null)

const ARRIVE_MS = 2000

/**
 * Brings a question's line to the middle of a sheet just opened, and keeps it there while the pages, formulas and
 * pictures are still being laid out: for a moment, or until the author scrolls, clicks or types.
 */
export function arriveAt(scroller: HTMLElement, questionId: string): () => void {
  const until = performance.now() + ARRIVE_MS
  let frame = 0
  let height = -1
  const look = () => {
    const line = scroller.querySelector(`[data-exam-item="${CSS.escape(questionId)}"]`)
    if (line && scroller.scrollHeight !== height) {
      height = scroller.scrollHeight
      line.scrollIntoView({ block: 'center' })
    }
    if (performance.now() < until) frame = requestAnimationFrame(look)
  }
  const stop = () => {
    cancelAnimationFrame(frame)
    for (const event of ['wheel', 'pointerdown', 'keydown']) window.removeEventListener(event, stop)
  }
  for (const event of ['wheel', 'pointerdown', 'keydown']) window.addEventListener(event, stop, { passive: true })
  look()
  return stop
}
