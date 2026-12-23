import type { Editor } from '@tiptap/react'
import type { QuestionStatus } from './exam-draft'

/** The dot at the end of a question's row for what it still needs; a finished question has none. */
export const STATUS_DOT: Record<Exclude<QuestionStatus, 'ok'>, string> = {
  'missing-answer': 'bg-warning-500',
  'needs-review': 'bg-brand-500',
}

/** Scrolls the panel a row is listed in, and nothing around it, until the row is in view. */
export function revealRow(row: Element | null | undefined) {
  const panel = row?.closest('.app-scroll')
  if (!row || !panel) return
  const viewport = panel.getBoundingClientRect()
  const box = row.getBoundingClientRect()
  if (box.top < viewport.top) panel.scrollTop += box.top - viewport.top - 8
  else if (box.bottom > viewport.bottom) panel.scrollTop += box.bottom - viewport.bottom + 8
}

/** The question (or the part's heading) of the sheet the caret is in: the last one starting before it. */
export function taggedAtCaret(editor: Editor): string | null {
  const { doc, selection } = editor.state
  let tagged: string | null = null
  doc.forEach((node, pos) => {
    if (pos < selection.from) tagged = node.attrs.examItem ?? node.attrs.examPart ?? tagged
  })
  return tagged
}
