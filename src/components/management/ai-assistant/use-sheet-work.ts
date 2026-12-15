import { useEffect, useEffectEvent, useRef } from 'react'

const STORAGE_KEY = 'hocluc.aiAssistant.sheetWork'

type Stored = Record<string, string>

function readAll(): Stored {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    return stored && typeof stored === 'object' ? (stored as Stored) : {}
  } catch {
    return {}
  }
}

function writeAll(next: Stored) {
  try {
    if (Object.keys(next).length === 0) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Not kept past a reload; this visit still sends it.
  }
}

interface SheetWorkOptions {
  conversationId: string | null
  /** Grows by one each time an exam run on the open exam ends (see useAiAssistant). */
  examRunsEnded: number
  running: boolean
  /** The exam's draft and sheet are loaded. */
  ready: boolean
  hasQuestions: boolean
  /** The exam as the page holds it: its cover and answer key land when it changes. */
  paper: unknown
  /** The ended run's cover and answer key are on the sheet. */
  sheetSettled: () => boolean
  send: (text: string) => void
}

/**
 * Work on the sheet the teacher asked for with a new exam (a header line, a centre's name, instructions) waits for the
 * exam: once its run has ended and its questions, cover and answer key are on the sheet, it goes as the assistant's
 * next turn, the one that can change the sheet's words. It is kept per exam in the browser, so a reload during a long
 * run keeps it; a run that wrote nothing drops it.
 */
export function useSheetWork({
  conversationId,
  examRunsEnded,
  running,
  ready,
  hasQuestions,
  paper,
  sheetSettled,
  send,
}: SheetWorkOptions) {
  // The run this page started the work with; after a reload there is none and the exam's own state decides.
  const startedAt = useRef<{ conversationId: string; run: number } | null>(null)

  const settle = useEffectEvent(() => {
    if (!conversationId || !ready || running) return
    const text = readAll()[conversationId]
    if (!text) return
    const started = startedAt.current?.conversationId === conversationId ? startedAt.current : null
    // A run this page started must have ended; a run followed after a reload has ended once this counter moved.
    if (started && examRunsEnded === started.run) return
    if ((started || examRunsEnded > 0) && !sheetSettled()) return
    const rest = readAll()
    delete rest[conversationId]
    writeAll(rest)
    startedAt.current = null
    if (hasQuestions) send(text)
  })
  useEffect(() => {
    settle()
  }, [conversationId, examRunsEnded, running, ready, hasQuestions, paper])

  return function keep(after: string | undefined) {
    const text = after?.trim()
    if (!conversationId || !text) return
    startedAt.current = { conversationId, run: examRunsEnded }
    writeAll({ ...readAll(), [conversationId]: text })
  }
}
