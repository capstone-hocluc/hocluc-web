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

/** The labels of one option: a wrong option says which trap it sets (error code) and which micro-skill it shows missing. */
export interface QuizOptionLabel {
  questionId: string
  optionId: string
  sequence: number
  correct: boolean
  errorCode: string | null
  errorCodeName: string | null
  errorCodeConfidence: number | null
  microSkillCode: string | null
  microSkillName: string | null
  microSkillConfidence: number | null
  /** null while the AI has still to look at the option. */
  source: 'JEV' | 'MANUAL' | null
}

export interface OptionLabelCode {
  code: string
  nameVi: string
  description: string | null
}

/** What a wrong option of this question may be labelled with, from the question's pattern. */
export interface QuizOptionChoices {
  versionId: string | null
  patternCode: string | null
  patternName: string | null
  errorCodes: OptionLabelCode[]
  microSkills: OptionLabelCode[]
}

export function getQuizOptionLabels(quizId: string) {
  return requireData<QuizOptionLabel[]>(`${path(quizId)}/options`, 'Không thể tải nhãn đáp án.')
}

export function getQuizOptionChoices(quizId: string, questionId: string) {
  return requireData<QuizOptionChoices>(`${path(quizId)}/${questionId}/option-choices`, 'Không thể tải danh sách lỗi sai.')
}

/** Both codes null hands the option back to the AI, which labels it again. */
export function setQuizOptionLabel(quizId: string, questionId: string, optionId: string,
  body: { errorCode: string | null; microSkillCode: string | null }) {
  return requireData<QuizOptionLabel>(`${path(quizId)}/${questionId}/options/${optionId}`, 'Không thể lưu nhãn đáp án.', {
    method: 'PUT',
    body,
  })
}
