import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Editor } from '@tiptap/react'
import Button from '../../console/button'
import { Sparkles } from '../../console/icons'
import { selectedText } from './sheet-rewrite'

/** What the teacher selected: where, and its words (formulas as $…$) for the AI and as the sheet reads them. */
export interface SheetSelection {
  from: number
  to: number
  text: string
}

/**
 * "Nhờ AI sửa" beside a selection on the sheet: the selection goes to the chat, where the teacher says what to change.
 */
export default function AiSelectionMenu({
  editor,
  enabled,
  onAsk,
}: {
  editor: Editor | null
  enabled: boolean
  onAsk: (selection: SheetSelection) => void
}) {
  const [selected, setSelected] = useState<(SheetSelection & { left: number; top: number }) | null>(null)

  useEffect(() => {
    if (!editor || !enabled) return
    const update = () => {
      const { from, to, empty } = editor.state.selection
      const text = empty || !editor.isEditable ? '' : selectedText(editor, from, to)
      if (!text) {
        setSelected(null)
        return
      }
      const end = editor.view.coordsAtPos(to)
      setSelected({ from, to, text, left: end.left, top: end.bottom + 6 })
    }
    const close = () => setSelected(null)
    editor.on('selectionUpdate', update)
    const scroller = editor.view.dom.closest('main')
    scroller?.addEventListener('scroll', close, { passive: true })
    return () => {
      editor.off('selectionUpdate', update)
      scroller?.removeEventListener('scroll', close)
    }
  }, [editor, enabled])

  if (!editor || !enabled || !selected) return null

  return createPortal(
    <div
      className="exam-doc-ui fixed z-50 flex items-center rounded-lg border border-card-border bg-card-background p-1 shadow-lg"
      style={{ left: selected.left, top: selected.top }}
      // Pressing here must not move the caret off the selection.
      onMouseDown={(event) => event.preventDefault()}
    >
      <Button
        size="sm"
        appearance="ghost"
        onClick={() => {
          const { from, to, text } = selected
          setSelected(null)
          onAsk({ from, to, text })
        }}
      >
        <Sparkles size={15} aria-hidden />
        Nhờ AI sửa
      </Button>
    </div>,
    document.body
  )
}
