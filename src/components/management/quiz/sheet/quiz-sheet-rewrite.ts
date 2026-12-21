import type { Editor } from '@tiptap/react'
import type { SheetRewrite } from '../../../../hooks/useAiAssistant'
import { buildPaper } from '../../ai-assistant/exam-format'
import { sheetQuestion, sheetQuestions } from '../../exam-doc/doc-snapshot'
import { questionsToBlocks } from '../../exam-doc/draft-to-doc'
import { replaceSheetRange } from '../../exam-doc/replace-question'
import { markChoices } from './quiz-sheet-doc'

/**
 * A question of the quiz the assistant rewrote ("làm câu 3 khó hơn"), written over it where it stands with its number,
 * its right option marked. Its line keeps the quiz question's tag, so the save changes that question instead of making
 * a new one. The passage above it stays; the rewrite brings its own only when it had none. Returns the question's tag
 * (null before its first save) and where it starts, or null when the sheet prints no such number.
 */
export function rewriteOnQuizSheet(editor: Editor, rewrite: SheetRewrite): { ref: string | null; pos: number } | null {
  const target = sheetQuestion(sheetQuestions(editor.state.doc), rewrite.number)
  if (!target) return null
  const ref = target.itemId
  const question = target.context
    ? { ...rewrite.question, passage: null, passageImageUrl: null, passageChart: null }
    : rewrite.question
  const paper = buildPaper(null, [{
    id: ref ?? `sheet-${rewrite.seq}`, sectionCode: 'SHEET', groupKey: null, position: rewrite.number, question,
    source: 'AI', kept: true, checkResult: null,
  }], '')
  const correct = paper.questions[0]?.options.map((option) => option.correct) ?? []
  const blocks = markChoices(questionsToBlocks(paper, paper.questions, { complete: true }), () => correct)
  replaceSheetRange(editor, target.from, target.to, rewrite.number, blocks, ref)
  return { ref, pos: target.from }
}
