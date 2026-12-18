import { createContext, useContext } from 'react'

export type ExamDownload = 'docx' | 'pdf' | 'docx-exam' | 'pdf-exam'

/** What a reply's own controls do. */
export interface ChatActions {
  /** Word or PDF of the exam with its answer key, or of the exam alone. */
  onDownload?: (format: ExamDownload) => void
  /** Writes the answer key after the exam again from the questions it holds now. */
  onAnswerKey?: () => void
  /** Sends the words of a failed send again. */
  onRetry: (messageId: string) => void
  /** Answers the question "Bạn muốn soạn môn nào?" with a subject (null: the whole paper). */
  onChooseSubject: (messageId: string, subjectName: string | null) => void
  onAnswerReadingPermission?: (messageId: string, allow: boolean) => void
  /** The questions of the exam marked for the teacher to check, by the number the sheet prints. */
  reviewQuestions?: { id: string; number: number }[]
  /** Shows a question of the exam on the sheet. */
  onShowQuestion?: (id: string) => void
  /** The exam's questions the AI rewrote that keep the words they had before, by the number the sheet prints, each with the last reply that rewrote it. */
  changedQuestions?: { id: string; number: number; messageId: string }[]
  /** Shows rewritten questions beside the words they had before, from `startId`. */
  onShowChanges?: (ids: string[], startId: string) => void
}

export const ChatActionsContext = createContext<ChatActions | null>(null)

export function useChatActions() {
  const actions = useContext(ChatActionsContext)
  if (!actions) throw new Error('The chat turns need a ChatActionsProvider.')
  return actions
}
