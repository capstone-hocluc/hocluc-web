import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { showInfoToast } from '../../../../lib/toastBus'
import { createValueStore, useStoreValue } from '../../../../lib/value-store'
import type { AiChatMessage, ExamPaperQuestion } from '../exam-format'
import { FIXES_KEY, readFixes, writeFixes, type QueuedFix } from './stored-fixes'

/** What a question's comment needs to know of its fix, and what it can do to it. */
export interface ReviewFix {
  /** The teacher's words the fix waits with (may be empty); null when none waits. */
  queued: string | null
  /** The fix waits but will not go by itself. */
  held: boolean
  /** The words last typed for the question and not sent yet. */
  typedNote: () => string
  onNoteChange: (note: string) => void
  /** While the words of a waiting fix are being changed it is not sent. */
  onEditing: (editing: boolean) => void
  onWithdraw: () => void
  onSend: () => void
}

/** How long a waiting fix may take to go once nothing runs before the teacher is offered to send it. */
const STUCK_MS = 1500

const allFixes = (fixes: readonly QueuedFix[]) => fixes

/** The question's words, as one string to compare with what it said earlier. */
export const wordsOf = (question: ExamPaperQuestion) =>
  JSON.stringify([question.passage, question.prompt, question.options.map((option) => option.text)])

/** The same approval, words and all (another tab's copy of it is another object). */
const sameFix = (a: QueuedFix, b: QueuedFix) =>
  a.conversationId === b.conversationId && a.itemId === b.itemId && a.note === b.note && a.words === b.words

/**
 * How the last run ended, by the reply it left: `unsettled` until the page has marked that reply with what the run
 * added, or when nothing tells (an exam just opened, a reply that could not be read).
 */
function lastOutcome(messages: readonly AiChatMessage[], composeAgent: boolean): 'done' | 'failed' | 'asks' | 'unsettled' {
  // A piece of the sheet rewritten on the side is no run.
  const last = messages.filter((message) => !message.quote && !message.pageReply).at(-1)
  if (!last || last.role === 'user') return 'unsettled'
  if (last.error || last.stopped) return 'failed'
  // The assistant waits for the teacher's answer: another request would talk over its question.
  if (last.permission || last.asksTeacher || last.subjectChoices) return 'asks'
  if (last.mode === 'ask') return 'done'
  if (!last.addedItemIds) return 'unsettled'
  // Only the assistant may rightly end a run without writing a question.
  return composeAgent || last.addedItemIds.length > 0 ? 'done' : 'failed'
}

interface ReviewQueueOptions {
  conversationId: string | null
  questions: readonly ExamPaperQuestion[]
  messages: readonly AiChatMessage[]
  running: boolean
  /** The teacher asked to stop the run going on. */
  cancelling: boolean
  composeAgent: boolean
  /** The exam's draft and sheet are loaded. */
  ready: boolean
  /** Everything the page does after a run is done, and nothing else is about to be sent. */
  settled: () => boolean
  /** The number the exam prints the question as now; null when it no longer holds the question. */
  numberFor: (itemId: string) => number | null
  /** Asks the assistant to fix the question; resolves false when the request did not go. */
  send: (question: ExamPaperQuestion, number: number, note: string) => Promise<boolean>
}

/**
 * The fixes a teacher approves. With nothing running one goes at once; during a run it waits here and goes when the
 * run has ended well, one run per fix in the order approved. After a run that failed or was stopped they wait for the
 * teacher to send them, as they do when the page was away as the run ended. Each fix belongs to its exam and never goes
 * to another; it is kept in the browser, so a reload during a long run keeps it. The words typed for a question are kept
 * on this page until they are sent, whatever closes the box they were typed in.
 */
export function useReviewQueue({
  conversationId,
  questions,
  messages,
  running,
  cancelling,
  composeAgent,
  ready,
  settled,
  numberFor,
  send,
}: ReviewQueueOptions) {
  const [store] = useState(() => createValueStore<readonly QueuedFix[]>(readFixes()))
  const fixes = useStoreValue(store, allFixes)
  function changeFixes(change: (current: readonly QueuedFix[]) => readonly QueuedFix[]) {
    const next = change(store.get())
    if (next === store.get()) return
    store.set(next)
    writeFixes(next)
  }
  // Sent or taken back in another tab: it must not go from here too.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === FIXES_KEY || event.key === null) store.set(readFixes())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [store])
  const [notes] = useState(() => createValueStore<Readonly<Record<string, string>>>({}))
  const [editingId, setEditingId] = useState<string | null>(null)
  // The thread's last message when a fix could not be sent: it is not tried again by itself until something new is said.
  const [refusedAfter, setRefusedAfter] = useState<string | null>(null)
  const inFlight = useRef(false)

  // A stopped answer leaves no mark on its reply, so the stop is remembered until the next run. `ended`: this page saw
  // a run of the open exam end; one that ended while the page was away sends nothing by itself.
  const [run, setRun] = useState({ conversationId, running, stopped: cancelling, ended: false })
  if (run.conversationId !== conversationId || run.running !== running || (cancelling && !run.stopped)) {
    setRun({
      conversationId,
      running,
      stopped: cancelling || (run.stopped && !(running && !run.running)),
      ended: run.conversationId === conversationId && !running && (run.running || run.ended),
    })
  }

  const waiting = fixes.filter((fix) => fix.conversationId === conversationId)
  const lastMessageId = messages.at(-1)?.id ?? null
  const outcome = run.stopped ? 'failed' : lastOutcome(messages, composeAgent)
  const refused = refusedAfter !== null && refusedAfter === lastMessageId
  const idle = !running && ready && waiting.length > 0
  const due = idle && run.ended && outcome === 'done' && !refused && waiting.some((fix) => fix.itemId !== editingId)

  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    if (!idle) return
    const timer = window.setTimeout(() => setStuck(true), STUCK_MS)
    return () => {
      window.clearTimeout(timer)
      setStuck(false)
    }
  }, [idle])
  const held = idle && (stuck || refused || outcome === 'failed' || outcome === 'asks')

  const noteKey = (itemId: string) => `${conversationId ?? ''}:${itemId}`

  async function sendFix(fix: QueuedFix, question: ExamPaperQuestion, number: number): Promise<boolean> {
    if (inFlight.current) return false
    inFlight.current = true
    const key = noteKey(fix.itemId)
    let sent = false
    try {
      sent = await send(question, number, fix.note)
    } finally {
      inFlight.current = false
      if (sent) {
        // Approved again with other words meanwhile, it is another fix and stays.
        changeFixes((current) => current.filter((entry) => !sameFix(entry, fix)))
        const { [key]: typed, ...rest } = notes.get()
        if (typed?.trim() === fix.note) notes.set(rest)
      } else {
        setRefusedAfter(lastMessageId)
      }
    }
    return sent
  }

  /** Sends the first of `candidates` whose question is still as approved; those before it are dropped, and said so. */
  function sendFirst(candidates: readonly QueuedFix[]) {
    const gone: QueuedFix[] = []
    for (const fix of candidates) {
      const question = questions.find((entry) => entry.id === fix.itemId)
      const number = question ? numberFor(fix.itemId) : null
      if (question && number !== null && wordsOf(question) === fix.words) {
        void sendFix(fix, question, number)
        break
      }
      gone.push(fix)
    }
    if (gone.length === 0) return
    changeFixes((current) => current.filter((fix) => !gone.some((entry) => sameFix(entry, fix))))
    // The words stay in the question's box, should it still be there to approve again.
    const kept = Object.fromEntries(gone.map((fix) => [noteKey(fix.itemId), fix.note]))
    notes.set({ ...kept, ...notes.get() })
    showInfoToast(`Câu ${gone.map((fix) => fix.number).join(', ')} đã bị xoá hoặc thay nội dung nên không gửi AI sửa nữa.`)
  }

  const sendDue = useEffectEvent(() => {
    if (inFlight.current || !settled()) return
    sendFirst(waiting.filter((fix) => fix.itemId !== editingId))
  })
  // After every render: what `settled` looks at are the page's own effects, which are done by the time the timer runs.
  // An exam opened meanwhile renders first, which clears the timer.
  useEffect(() => {
    if (!due) return
    const timer = window.setTimeout(() => sendDue(), 0)
    return () => window.clearTimeout(timer)
  })

  function sendWaiting(itemId?: string) {
    if (running || !ready || inFlight.current) return
    sendFirst(itemId === undefined ? waiting : waiting.filter((fix) => fix.itemId === itemId))
  }

  /** Approves a question's fix: resolves whether it went, or gives null when it waits for its turn. */
  function approve(question: ExamPaperQuestion, number: number, typed: string): Promise<boolean> | null {
    const note = typed.trim()
    const fix: QueuedFix = { conversationId: conversationId ?? '', itemId: question.id, number, note, words: wordsOf(question) }
    const same = (entry: QueuedFix) => entry.conversationId === fix.conversationId && entry.itemId === fix.itemId
    notes.set({ ...notes.get(), [noteKey(question.id)]: note })
    const waits = conversationId !== null && (running || inFlight.current || (waiting.length > 0 && !held))
    changeFixes((current) => {
      const before = current.find(same)
      if (!before) return waits ? [...current, fix] : current
      if (waits && before.note === note && before.words === fix.words) return current
      return current.map((entry) => (entry === before ? fix : entry))
    })
    return waits ? null : sendFix(fix, question, number)
  }

  function fixOf(itemId: string): ReviewFix {
    const key = noteKey(itemId)
    return {
      queued: waiting.find((fix) => fix.itemId === itemId)?.note ?? null,
      held,
      typedNote: () => notes.get()[key] ?? waiting.find((fix) => fix.itemId === itemId)?.note ?? '',
      onNoteChange: (note) => notes.set({ ...notes.get(), [key]: note }),
      onEditing: (editing) => setEditingId((current) => (editing ? itemId : current === itemId ? null : current)),
      onWithdraw: () =>
        changeFixes((current) => current.filter((fix) => fix.conversationId !== conversationId || fix.itemId !== itemId)),
      onSend: () => sendWaiting(itemId),
    }
  }

  return {
    /** The questions of the open exam whose fix waits, in the order they go. */
    waiting: waiting.map(({ itemId, number }) => ({ itemId, number })),
    held,
    approve,
    fixOf,
    sendWaiting: () => sendWaiting(),
    /** The exam was deleted: nothing of it waits any more. */
    forget: (id: string) =>
      changeFixes((current) => (current.some((fix) => fix.conversationId === id) ? current.filter((fix) => fix.conversationId !== id) : current)),
  }
}
