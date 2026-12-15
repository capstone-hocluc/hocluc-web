import type { QuizReviewQuestion } from '../../../services/assessmentService'

export type ReviewVerdict = 'correct' | 'incorrect' | 'unanswered'

export const reviewVerdict = (question: QuizReviewQuestion): ReviewVerdict =>
  !question.answered ? 'unanswered' : question.correct ? 'correct' : 'incorrect'
