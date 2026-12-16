import { useEffect, useState } from 'react'
import type { LiveDraftView } from '../exam-doc/live-draft'

/** How often the shown words grow; each step redraws the sheet's live question, so not every frame. */
const STEP_MS = 50
/** Words still to show are shown over about this long, so a whole question arriving at once still reads as written. */
const CATCH_UP_SECONDS = 2.5
const MIN_CHARS_PER_SECOND = 40
const MAX_CHARS_PER_SECOND = 400

export interface RevealedDraft {
  unit: number
  section: string
  view: LiveDraftView
  /** The questions are being checked; said only once every word written is shown. */
  checking?: boolean
}

interface Shown {
  unit: number | null
  /** Visible characters shown so far. */
  count: number
  /** Visible characters received so far. */
  total: number
}

export function visibleLength(view: LiveDraftView): number {
  return (view.passage?.length ?? 0)
    + view.questions.reduce((sum, question) => sum + question.stem.length
      + question.options.reduce((total, option) => total + option.length, 0), 0)
}

/** The first `count` visible characters of the view, in the order they are written: passage, then each stem and its options. */
export function truncateView(view: LiveDraftView, count: number): LiveDraftView {
  let left = Math.max(0, Math.floor(count))
  const take = (text: string) => {
    const part = text.slice(0, left)
    left -= part.length
    return part
  }
  const passage = view.passage === null ? null : take(view.passage) || null
  const questions = []
  for (const question of view.questions) {
    if (left <= 0) break
    const stem = take(question.stem)
    const options: string[] = []
    for (const option of question.options) {
      if (left <= 0) break
      options.push(take(option))
    }
    questions.push({ stem, options })
  }
  return { passage, questions }
}

/** The next count: what is left is shown over about CATCH_UP_SECONDS, within the pace limits. */
export function nextCount(count: number, total: number, seconds: number): number {
  const backlog = total - count
  if (backlog <= 0) return count
  const rate = Math.min(MAX_CHARS_PER_SECOND, Math.max(MIN_CHARS_PER_SECOND, backlog / CATCH_UP_SECONDS))
  return Math.min(total, count + Math.max(1, Math.round(rate * seconds)))
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

/**
 * The live question as shown on the sheet: its words appear at a steady pace instead of in the bursts they arrive in.
 * A unit written ahead of its turn sends all its words at once; they are then shown over a couple of seconds. A new
 * unit, or a new attempt that starts the words over, starts from nothing. With reduced motion everything shows at once.
 */
export function useRevealedDraft(writing: RevealedDraft | null): RevealedDraft | null {
  const unit = writing?.unit ?? null
  const total = writing ? visibleLength(writing.view) : 0
  const [reduced] = useState(prefersReducedMotion)
  const [shown, setShown] = useState<Shown>({ unit, count: 0, total })

  // A new unit, or words started over, shows from nothing; more words only raise the total.
  let current = shown
  if (unit !== shown.unit || total < shown.total) current = { unit, count: 0, total }
  else if (total !== shown.total) current = { ...shown, total }
  if (current !== shown) setShown(current)

  const done = current.count >= current.total
  useEffect(() => {
    if (reduced || unit === null || done) return
    const timer = window.setInterval(() => {
      setShown((state) => {
        const count = nextCount(state.count, state.total, STEP_MS / 1000)
        return count === state.count ? state : { ...state, count }
      })
    }, STEP_MS)
    return () => window.clearInterval(timer)
  }, [reduced, unit, done])

  if (!writing) return null
  if (reduced) return writing
  return { ...writing, view: truncateView(writing.view, current.count), checking: writing.checking === true && done }
}
