import { useState } from 'react'
import type { ExamPaperQuestion } from '../exam-format'
import type { DraftBank } from '../use-draft-bank'
import { saveExam, type SaveOutcome, type SaveUse } from './save-exam'
import { useQuizPlace } from './use-quiz-place'

export interface SaveExamInput {
  conversationId: string
  title: string
  /** The written questions on the exam now, in its order: what the quiz and the bank take. */
  itemIds: string[]
  questions: readonly ExamPaperQuestion[]
  numberOf: Map<string, number>
  /** Null when the viewer may not save to the bank. */
  bank: DraftBank | null
  /** The viewer may make quizzes. */
  canMakeQuiz: boolean
  /** A quiz or mock exam was made from the exam. */
  onSaved?: (as: 'EXAM' | 'QUIZ', opened: boolean) => void
}

const MAX_MINUTES = 600

/** The "Lưu đề" form: what the exam is used for, where it hangs, whether it opens now, and the save itself. */
export function useSaveExam(input: SaveExamInput) {
  const { itemIds, bank, canMakeQuiz } = input
  const uses: SaveUse[] = [...(canMakeQuiz ? (['EXAM', 'QUIZ', 'PLACEMENT'] as const) : []), ...(bank ? (['BANK'] as const) : [])]
  const [use, setUse] = useState<SaveUse>(uses[0] ?? 'BANK')
  const place = useQuizPlace(use)
  const [name, setName] = useState(input.title)
  const [minutes, setMinutes] = useState('')
  const [openNow, setOpenNow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<SaveOutcome | null>(null)

  const makesQuiz = use !== 'BANK'
  const onSheet = new Set(itemIds)
  // Questions the check flagged hold the quiz back from students until the author has looked at them.
  const flagged = input.questions
    .filter((question) => onSheet.has(question.id) && question.needsReview)
    .map((question) => ({ id: question.id, number: input.numberOf.get(question.id) ?? 0 }))
    .sort((a, b) => a.number - b.number)
  const canOpen = makesQuiz && flagged.length === 0
  const bankItemIds = bank?.ready ? itemIds.filter((id) => bank.canSave(id)) : []
  const bankBlocked = bank?.ready ? itemIds.filter((id) => !bank.authorable(id)).length : 0

  const minutesValue = minutes.trim() ? Number(minutes) : undefined
  const minutesInvalid =
    minutesValue !== undefined && (!Number.isInteger(minutesValue) || minutesValue < 1 || minutesValue > MAX_MINUTES)
  // The bank's answer on which questions it takes comes first: a save before it would leave them out unseen.
  const bankPending = bank !== null && !bank.ready
  const placeReady = makesQuiz ? place.chosen && !minutesInvalid && itemIds.length > 0 : bankItemIds.length > 0
  const ready = !bankPending && placeReady

  async function submit() {
    if (!ready || busy) return
    const target = place.target()
    setBusy(true)
    try {
      const result = await saveExam({
        conversationId: input.conversationId,
        quiz: makesQuiz && target
          ? { ...target, title: name.trim() || undefined, durationMinutes: minutesValue, itemIds }
          : null,
        bankItemIds,
        saveToBank: (ids) => bank?.save(ids) ?? Promise.resolve([]),
        open: canOpen && openNow,
      })
      if (result.quiz.state === 'done') input.onSaved?.(use === 'EXAM' ? 'EXAM' : 'QUIZ', result.publish.state === 'done')
      setOutcome(result)
    } finally {
      setBusy(false)
    }
  }

  return {
    uses,
    use,
    setUse(next: SaveUse) {
      setUse(next)
      place.reset()
    },
    place,
    makesQuiz,
    name,
    setName,
    minutes,
    setMinutes: (value: string) => setMinutes(value.replace(/[^\d]/g, '')),
    minutesInvalid,
    openNow: canOpen && openNow,
    setOpenNow,
    canOpen,
    flagged,
    bankReady: Boolean(bank?.ready),
    bankItemIds,
    bankBlocked,
    ready,
    busy,
    outcome,
    submit,
  }
}
