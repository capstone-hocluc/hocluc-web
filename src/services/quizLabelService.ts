import { requireData } from './teacherQuizService'

export interface QuizQuestionLabel {
  questionId: string
  state: 'LABELLED' | 'UNLABELLED' | 'STALE'
  patternCode: string | null
  primarySkillCode: string | null
  microSkillCode: string | null
  confidence: number | null
  source: 'JEV' | 'MANUAL'
  counts: boolean
}

export interface QuizAreaChoice {
  id: string
  name: string
}

/** The area a placement-exam question counts under: its top-level subject. */
export interface QuizQuestionArea {
  questionId: string
  areaId: string | null
  areaName: string | null
  /** AUTO: the AI chose it (or, with no area, was unsure); MANUAL: a person; null: the question came with its subject. */
  source: 'AUTO' | 'MANUAL' | null
  /** False while the AI has still to look at the question. */
  checked: boolean
}

export interface QuizAreas {
  choices: QuizAreaChoice[]
  questions: QuizQuestionArea[]
}

export interface QuizLabels {
  /** Only a placement exam has areas. */
  areas?: QuizAreas | null
  labels: QuizQuestionLabel[]
  patterns: { code: string; name: string; subject: string }[]
  status: 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED' | 'CANCELLED' | null
  progress: string | null
}

const path = (quizId: string) => `/api/v1/teacher/quizzes/${quizId}/labels`

export function getQuizLabels(quizId: string) {
  return requireData<QuizLabels>(path(quizId), 'Không thể tải nhãn kỹ năng.')
}

export function runQuizLabelling(quizId: string) {
  return requireData<string>(path(quizId), 'Không thể tạo lượt gắn kỹ năng.', { method: 'POST' })
}

export function cancelQuizLabelling(quizId: string) {
  return requireData<boolean>(path(quizId), 'Không thể dừng lượt gắn kỹ năng.', { method: 'DELETE' })
}

export function setQuestionLabel(quizId: string, questionId: string, patternCode: string | null) {
  return requireData<QuizQuestionLabel>(`${path(quizId)}/${questionId}`, 'Không thể lưu nhãn kỹ năng.', {
    method: 'PUT',
    body: { patternCode },
  })
}

export function setQuestionArea(quizId: string, questionId: string, areaId: string) {
  return requireData<QuizQuestionArea>(`${path(quizId)}/${questionId}/area`, 'Không thể lưu lĩnh vực.', {
    method: 'PUT',
    body: { areaId },
  })
}
