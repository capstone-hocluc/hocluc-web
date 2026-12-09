import { useEffect, useRef } from 'react'
import { useAui, useAuiState } from '@assistant-ui/react'
import type { Editor } from '@tiptap/react'
import AiSelectionMenu, { type SheetSelection } from '../exam-doc/ai-selection-menu'
import { aiSuggestions, quoteAiEdit, unquoteAiEdit } from '../exam-doc/nodes/ai-suggestions'

/** The quote a piece of the sheet goes into the chat as; the chat takes no other quotes. */
export const SHEET_QUOTE = 'exam-sheet'

/** The chat's message box, wherever the chat is shown (beside the sheet, under it, or as a sheet of its own). */
function focusComposer() {
  const focus = () =>
    document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Tin nhắn cho trợ lý AI"]')?.focus()
  // A chat opened just now mounts its box on the next frames.
  requestAnimationFrame(() => requestAnimationFrame(focus))
}

/**
 * "Nhờ AI sửa" on the sheet, tied to the chat: the selection goes into the message box as a quote and stays marked on
 * the sheet, and the teacher's next message says what to change. Dropping the quote unmarks the piece; a piece edited
 * inside, or gone with its sheet, leaves the message box.
 */
export default function SheetQuoteBridge({
  editor,
  enabled,
  onOpenChat,
  onError,
}: {
  editor: Editor | null
  enabled: boolean
  onOpenChat: () => void
  onError: (message: string) => void
}) {
  const aui = useAui()
  const quote = useAuiState(({ composer }) => composer.quote)
  const words = useAuiState(({ composer }) => composer.text)
  const last = useRef({ quote, words })

  // A quote dropped with its ✕ leaves the words as they were; a send takes the words with it, and the piece to the AI.
  useEffect(() => {
    const before = last.current
    last.current = { quote, words }
    if (editor && before.quote?.messageId === SHEET_QUOTE && !quote && words === before.words) unquoteAiEdit(editor)
  }, [editor, quote, words])

  useEffect(() => {
    if (!editor) return
    const check = () => {
      const composer = aui.composer()
      if (composer.getState().quote?.messageId === SHEET_QUOTE && !aiSuggestions(editor.state).quoted) {
        composer.setQuote(undefined)
      }
    }
    check()
    editor.on('transaction', check)
    return () => {
      editor.off('transaction', check)
    }
  }, [aui, editor, quote])

  function ask({ from, to, text }: SheetSelection) {
    if (!editor) return
    if (!quoteAiEdit(editor, from, to)) {
      onError('Đoạn này đang chờ hoặc đang có gợi ý của AI. Hãy xử lý gợi ý đó trước.')
      return
    }
    aui.composer().setQuote({ text, messageId: SHEET_QUOTE })
    // The caret leaves the piece, so its mark shows and the teacher may go on writing elsewhere.
    editor.commands.setTextSelection(to)
    onOpenChat()
    focusComposer()
  }

  return <AiSelectionMenu editor={editor} enabled={enabled} onAsk={ask} />
}
