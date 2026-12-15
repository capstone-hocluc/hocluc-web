import type { AiDraftItem, AiDraftQuestion } from '../../../services/aiAssistantService'
import type { QuestionDraft } from '../question/question-draft'

const DIFFICULTIES = ['DE', 'TB', 'KHO']

/** The questions of the assistant's draft that can go into the editor: written, not failed. */
export function usableDraftQuestions(items: readonly AiDraftItem[]): AiDraftItem[] {
  return items.filter((item) => !item.question.failed && item.question.text?.trim())
}

/**
 * A question the assistant wrote, as the bank's editor holds one. The subject stays the one chosen in the editor: the
 * author answers for where the question is filed. A shared passage is put before the question, since a bank question
 * written here stands alone.
 */
export function questionFromAssistant(question: AiDraftQuestion, current: QuestionDraft): QuestionDraft {
  const options = (question.options ?? [])
    .filter((option) => option.text?.trim())
    .map((option) => ({ text: option.text, correct: Boolean(option.correct) }))
  const correct = options.filter((option) => option.correct).length
  return {
    ...current,
    questionText: [question.passage?.trim(), question.text.trim()].filter(Boolean).join('\n\n'),
    questionType: options.length === 0 ? 'LONG_ANSWER' : correct > 1 ? 'MULTIPLE_CHOICE' : 'SINGLE_CHOICE',
    options: options.length > 0 ? options : current.options,
    explanation: question.explanation?.trim() ?? '',
    imageUrl: null,
    difficulty: question.difficulty && DIFFICULTIES.includes(question.difficulty) ? question.difficulty : current.difficulty,
  }
}

/** Whether the editor holds words the author would lose to a question taken from the assistant. */
export function hasContent(draft: QuestionDraft): boolean {
  return Boolean(draft.questionText.trim() || draft.explanation.trim() || draft.options.some((option) => option.text.trim()))
}
