import { useCallback, useEffect, useRef, useState } from 'react'
import { useEditor, type Editor, type JSONContent } from '@tiptap/react'
import { Fragment, Slice } from '@tiptap/pm/model'
import { Plugin, PluginKey, Selection } from '@tiptap/pm/state'
import { inlineContent } from '../../exam-doc/draft-to-doc'
import { examDocExtensions } from '../../exam-doc/editor-extensions'
import type { MathOptions } from '../../exam-doc/extensions'
import { lockedSignature, readSheet, sameQuestion, sameWords, sheetEdit, stemStart, type SheetAccess, type SheetEdit, type SheetWords } from './sheet-words'

const guard = new PluginKey('quizSheetGuard')
const NO_ACCESS: SheetAccess = { stem: false, options: false }

export interface SheetEditing {
  /** The author may type on the sheet. */
  enabled: boolean
  /** Typing waits (a save is running); the sheet stays as it is. */
  paused: boolean
  /** Which of this question's words may be typed over on the sheet. */
  canEdit: (questionId: string) => SheetAccess
  /** Each question's words as the draft stores them, by question id. */
  stored: ReadonlyMap<string, SheetWords>
  /** Words of a question were typed over on the sheet: the draft takes the ones that changed. */
  onEdit: (questionId: string, change: SheetEdit) => void
  /** Typing fell on a part of the sheet that takes none: the screen says where that part is changed. */
  onRefused: () => void
  /** Open the formula dialog on a formula of the sheet, or for a new one (Ctrl+M). Both must be stable. */
  onEditFormula: MathOptions['onEdit']
  onInsertFormula: NonNullable<MathOptions['onInsert']>
}

/**
 * The quiz on the paged sheets, from the draft (`content`). The draft stays the one truth: it is written onto the
 * sheet whenever it changes elsewhere, and while `editing.enabled` the author may type over a question's stem and its
 * options on the sheet, which sends those words back to the draft. Everything else on the sheet refuses typing. A
 * draft change that only repeats what the sheet already says leaves the sheet, its caret and its undo alone.
 *
 * Only what was typed goes back, as it reads on the sheet. So a question whose stored words the sheet cannot say back
 * letter for letter (a formula inside an underline, bold written as **…**) takes no typing here: one letter typed
 * would rewrite the rest of its text in the sheet's own spelling. Such a question is changed in its panel.
 */
export function useSheetEditor(content: JSONContent | null, label: string, editing: SheetEditing): { editor: Editor | null; pages: number } {
  const [pages, setPages] = useState(1)
  const live = useRef(editing)
  useEffect(() => {
    live.current = editing
  })
  // What the sheet said after the last change, to tell which questions a new change touched.
  const lastWords = useRef(new Map<string, SheetWords>())
  // The questions whose stored words the sheet says back as they are.
  const faithful = useRef<ReadonlySet<string>>(new Set())
  const access = useCallback((id: string): SheetAccess => (faithful.current.has(id) ? live.current.canEdit(id) : NO_ACCESS), [])
  const editor = useEditor(
    {
      immediatelyRender: false,
      editable: false,
      extensions: examDocExtensions({
        // Both are stable, so the ones of the first render stay the right ones.
        onEditFormula: editing.onEditFormula,
        onInsertFormula: editing.onInsertFormula,
        onPages: setPages,
      }),
      editorProps: {
        attributes: { class: 'exam-doc-content', 'aria-label': label, spellcheck: 'false' },
      },
    },
    []
  )

  useEffect(() => {
    if (!editor) return
    editor.registerPlugin(new Plugin({
      key: guard,
      // Typing may change the words of a stem or an option and nothing else; the draft written onto the sheet passes.
      filterTransaction(transaction, state) {
        if (!transaction.docChanged || transaction.getMeta('preventUpdate') === true) return true
        const allowed = lockedSignature(state.doc, access) === lockedSignature(transaction.doc, access)
        if (!allowed) live.current.onRefused()
        return allowed
      },
      props: {
        // The caret goes where the click fell at once. The browser reports it a moment later, and by then choosing
        // the question has redrawn the sheet, which would put the caret back where it was.
        handleClick(view, pos, event) {
          if (!event.shiftKey) view.dispatch(view.state.tr.setSelection(Selection.near(view.state.doc.resolve(pos))))
          return false
        },
        // A stem is one line of the sheet: Enter breaks the line inside it. In an option the grid has its own Enter.
        handleKeyDown(view, event) {
          if (event.key !== 'Enter' || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return false
          const { state } = view
          if (stemStart(state.selection.$from.parent) === null) return false
          view.dispatch(state.tr.replaceSelectionWith(state.schema.nodes.hardBreak.create()).scrollIntoView())
          return true
        },
        // Pasted words come in as the text a question stores: formulas and line breaks kept, other dress left behind.
        handlePaste(view, event) {
          const text = event.clipboardData?.getData('text/plain').replace(/\r\n?/g, '\n').replace(/\n+$/, '')
          if (!text) return false
          const nodes = inlineContent(text).map((json) => view.state.schema.nodeFromJSON(json))
          view.dispatch(view.state.tr.replaceSelection(new Slice(Fragment.fromArray(nodes), 0, 0)).scrollIntoView())
          return true
        },
      },
      // Right after "Câu n. " the caret would take that label's bold: words typed there start plain.
      appendTransaction(_transactions, _old, state) {
        const { selection } = state
        if (!selection.empty || state.storedMarks) return null
        const start = stemStart(selection.$from.parent)
        return start !== null && selection.$from.parentOffset === start ? state.tr.setStoredMarks([]) : null
      },
    }), (plugin, plugins) => [plugin, ...plugins])
    const report = () => {
      const before = lastWords.current
      const now = readSheet(editor.state.doc)
      lastWords.current = now
      for (const [id, words] of now) {
        const old = before.get(id)
        const change = old && sheetEdit(old, words)
        if (change) live.current.onEdit(id, change)
      }
    }
    editor.on('update', report)
    return () => {
      editor.off('update', report)
      if (!editor.isDestroyed) editor.unregisterPlugin(guard)
    }
  }, [editor, access])

  const editable = editing.enabled && !editing.paused
  useEffect(() => {
    if (editor && !editor.isDestroyed && editor.isEditable !== editable) editor.setEditable(editable, false)
  }, [editor, editable])

  useEffect(() => {
    if (!editor || editor.isDestroyed || !content) return
    if (live.current.enabled) {
      const incoming = editor.schema.nodeFromJSON(content)
      const said = readSheet(incoming)
      const { stored } = live.current
      faithful.current = new Set([...said].filter(([id, words]) => {
        const kept = stored.get(id)
        return kept !== undefined && sameQuestion(words, kept, true)
      }).map(([id]) => id))
      const shown = editor.state.doc
      if (sameWords(said, readSheet(shown), true) && lockedSignature(incoming, access) === lockedSignature(shown, access)) return
    }
    // Not a step to undo: undo takes back what was typed on the sheet, never the draft itself.
    editor.chain().setMeta('addToHistory', false).setContent(content, { emitUpdate: false }).setTextSelection(0).run()
    lastWords.current = readSheet(editor.state.doc)
  }, [editor, content, access])

  return { editor, pages }
}
