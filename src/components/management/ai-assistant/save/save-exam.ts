import { getErrorMessage } from '../../../../lib/errors'
import {
  exportAiDraftToQuiz,
  type AiBankItem,
  type AiExportedQuiz,
  type AiQuizExport,
} from '../../../../services/aiAssistantService'
import { publishTeacherQuiz } from '../../../../services/teacherQuizService'

/** What the saved exam is used for: a quiz of one kind, or only its questions in the bank. */
export type SaveUse = 'EXAM' | 'QUIZ' | 'PLACEMENT' | 'BANK'

export const SAVE_USES: { id: SaveUse; label: string; note: string }[] = [
  { id: 'EXAM', label: 'Thi thử', note: 'Của một khóa' },
  { id: 'QUIZ', label: 'Quiz', note: 'Của một bài học' },
  { id: 'PLACEMENT', label: 'Đầu vào', note: 'Kiểm tra trình độ' },
  { id: 'BANK', label: 'Ngân hàng', note: 'Chỉ lưu câu hỏi' },
]

/** One step of a save: not asked for, done with what it gave back, or failed with why. */
export type SaveStep<T> = { state: 'skipped' } | { state: 'done'; value: T } | { state: 'failed'; error: string }

export interface SaveOutcome {
  quiz: SaveStep<AiExportedQuiz>
  bank: SaveStep<AiBankItem[]>
  publish: SaveStep<null>
}

export interface SavePlan {
  conversationId: string
  /** The quiz to make from the exam; none when only the bank is wanted. */
  quiz: AiQuizExport | null
  /** The questions to put in the bank too. */
  bankItemIds: string[]
  saveToBank: (itemIds: string[]) => Promise<AiBankItem[]>
  /** Open the new quiz to students at once. */
  open: boolean
}

const SKIPPED = { state: 'skipped' } as const

async function attempt<T>(work: () => Promise<T>): Promise<SaveStep<T>> {
  try {
    return { state: 'done', value: await work() }
  } catch (reason) {
    return { state: 'failed', error: getErrorMessage(reason) }
  }
}

/**
 * Makes the quiz, saves the questions to the bank, then opens the quiz to students. Each step reports for itself: the
 * bank is still saved when the quiz could not be made, and a quiz that was not made is not opened.
 */
export async function saveExam(plan: SavePlan): Promise<SaveOutcome> {
  const { conversationId, quiz: request } = plan
  const quiz = request ? await attempt(() => exportAiDraftToQuiz(conversationId, request)) : SKIPPED
  const bank = plan.bankItemIds.length > 0 ? await attempt(() => plan.saveToBank(plan.bankItemIds)) : SKIPPED
  let publish: SaveStep<null> = SKIPPED
  if (plan.open && quiz.state === 'done') {
    const quizId = quiz.value.quizId
    publish = await attempt(() => publishTeacherQuiz(quizId).then(() => null))
  } else if (plan.open && quiz.state === 'failed') {
    publish = { state: 'failed', error: 'Đề chưa được tạo nên chưa mở được.' }
  }
  return { quiz, bank, publish }
}
