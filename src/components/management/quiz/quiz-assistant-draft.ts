import { getSchema } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { AiDraftItem, AiExamSheet } from '../../../services/aiAssistantService'
import type { ExamPaper } from '../ai-assistant/exam-format'
import { examSheet } from '../exam-doc/doc-snapshot'
import { draftToDoc } from '../exam-doc/draft-to-doc'
import { examDocExtensions } from '../exam-doc/editor-extensions'

const noChange = () => undefined
let schema: ReturnType<typeof getSchema> | undefined

/**
 * The quiz's sheet as the assistant reads it: every line and question as printed. A question's tag is the quiz's id for
 * it, not one of the conversation's draft items, so it is not sent.
 */
export function quizSheetForAssistant(doc: ProseMirrorNode): AiExamSheet {
  const sheet = examSheet(doc)
  return { ...sheet, questions: sheet.questions.map(({ number, text, part, group, context }) => ({ number, text, part, group, context })) }
}

/** The quiz as the assistant reads it before its sheet is open: the sheet its questions would make. */
export function quizAssistantSheet(paper: ExamPaper): AiExamSheet {
  schema ??= getSchema(examDocExtensions({ onEditFormula: noChange, onPages: noChange }))
  const doc = draftToDoc({
    ...paper,
    questions: paper.questions.filter((question) => question.prompt.trim()),
  })
  return quizSheetForAssistant(schema.nodeFromJSON(doc))
}

/** The conversation's written questions not yet in the quiz. */
export function pendingQuizDraftItemIds(
  items: readonly Pick<AiDraftItem, 'id' | 'addedToQuizId' | 'question'>[],
  quizId: string,
): string[] {
  return items
    .filter((item) => item.addedToQuizId !== quizId && !item.question.failed && item.question.text?.trim())
    .map((item) => item.id)
}
