import type { Editor } from '@tiptap/react'
import { blockText, inlineText, sheetQuestions } from './doc-snapshot'
import { pendQuotedAiEdit, type AiSuggestionShape } from './nodes/ai-suggestions'

/** The selection's words: within one paragraph its runs side by side, across blocks one block a line. */
export function selectedText(editor: Editor, from: number, to: number) {
  const { doc } = editor.state
  const $from = doc.resolve(from)
  if ($from.sameParent(doc.resolve(to)) && $from.parent.isTextblock) {
    // The selected part of one paragraph: its runs and formulas, read as the paragraph would be.
    return inlineText($from.parent.cut($from.parentOffset, $from.parentOffset + (to - from))).trim()
  }
  const parts: string[] = []
  doc.slice(from, to).content.forEach((node) => {
    parts.push(node.isTextblock ? inlineText(node) : blockText(node))
  })
  return parts.join('\n').trim()
}

/** The question around a place on the sheet (its passage, stem and options), so a rewrite of a piece still fits it. */
function contextOf(editor: Editor, from: number) {
  const question = sheetQuestions(editor.state.doc).find((entry) => from >= entry.from && from < entry.to)
  if (question) return [question.context, question.text].filter(Boolean).join('\n\n')
  return editor.state.doc.resolve(from).parent.textContent
}

/** The piece put in the chat, now with the AI: what to ask it, and how its answer goes back in. */
export interface SheetRewrite {
  id: string
  selection: string
  context: string
  /** Words within one line, or whole lines: fixed when the piece is sent. */
  shape: AiSuggestionShape
}

/**
 * Sends the piece the teacher put in the chat to the AI: it stays marked, as the sheet's words being written are, until
 * its answer comes back as a suggestion. Null when there is none (it was taken out, or edited inside).
 */
export function sendQuotedPiece(editor: Editor): SheetRewrite | null {
  const range = pendQuotedAiEdit(editor)
  if (!range) return null
  const { doc } = editor.state
  const $from = doc.resolve(range.from)
  const inline = $from.sameParent(doc.resolve(range.to)) && $from.parent.isTextblock
  return {
    id: range.id,
    selection: selectedText(editor, range.from, range.to),
    context: contextOf(editor, range.from),
    shape: inline ? 'inline' : 'blocks',
  }
}
