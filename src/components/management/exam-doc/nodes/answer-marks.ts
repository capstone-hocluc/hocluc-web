import { Extension } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state'

/** An "A. …" / "B) …" line of options written as paragraphs. */
export const OPTION_LINE = /^\s*([A-H])\s*[.)]\s*/u

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    answerMarks: {
      /** Marks the option at the caret right (the other options of its question no longer are); again takes it off. */
      markAnswerAtCaret: () => ReturnType
    }
  }
}

interface Found {
  /** Where the option node starts. */
  pos: number
  node: ProseMirrorNode
  /** The other options of the same question, with where each starts. */
  siblings: Array<{ pos: number; node: ProseMirrorNode }>
}

/** The option at `pos`: a cell of a choice grid, or an "A. …" paragraph among the lines of options around it. */
function optionAt(state: EditorState, pos: number): Found | null {
  const $pos = state.doc.resolve(pos)
  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    const node = $pos.node(depth)
    if (node.type.name === 'choiceCell') {
      const grid = $pos.node(depth - 1)
      const gridStart = $pos.start(depth - 1)
      const siblings: Found['siblings'] = []
      grid.forEach((cell, offset) => siblings.push({ pos: gridStart + offset, node: cell }))
      return { pos: $pos.before(depth), node, siblings }
    }
  }
  const paragraph = $pos.parent
  if (paragraph.type.name !== 'paragraph' || !OPTION_LINE.test(paragraph.textContent) || $pos.depth !== 1) return null
  // The run of option lines this one is part of, at the top level of the document.
  const blocks: Array<{ pos: number; node: ProseMirrorNode }> = []
  state.doc.forEach((node, offset) => blocks.push({ pos: offset, node }))
  const index = blocks.findIndex((block) => block.pos === $pos.before(1))
  const isOption = (block: { node: ProseMirrorNode } | undefined) =>
    block !== undefined && block.node.type.name === 'paragraph' && OPTION_LINE.test(block.node.textContent)
  let first = index
  while (isOption(blocks[first - 1])) first -= 1
  let last = index
  while (isOption(blocks[last + 1])) last += 1
  return { pos: blocks[index].pos, node: paragraph, siblings: blocks.slice(first, last + 1) }
}

/** Marks `found` right and its siblings not; `toggle` keeps the siblings as they are and only flips this one. */
function mark(tr: Transaction, found: Found, toggle: boolean) {
  const right = !found.node.attrs.examCorrect
  for (const sibling of found.siblings) {
    const value = sibling.pos === found.pos ? right : toggle ? sibling.node.attrs.examCorrect : false
    if (Boolean(sibling.node.attrs.examCorrect) !== Boolean(value)) {
      tr.setNodeMarkup(sibling.pos, undefined, { ...sibling.node.attrs, examCorrect: value ? true : null })
    }
  }
  return tr
}

/**
 * On a quiz written on the sheet, the author marks an option right by clicking its letter (Ctrl or Shift click adds
 * one more right option), or with Ctrl+Shift+A at the caret. Off on every other sheet: the letters there are only text.
 */
export const AnswerMarks = Extension.create<{ enabled: boolean }>({
  name: 'answerMarks',

  addOptions() {
    return { enabled: false }
  },

  addCommands() {
    return {
      markAnswerAtCaret:
        () =>
        ({ state, tr, dispatch }) => {
          if (!this.options.enabled) return false
          const found = optionAt(state, state.selection.from)
          if (!found) return false
          if (dispatch) mark(tr, found, false)
          return true
        },
    }
  },

  addKeyboardShortcuts() {
    return this.options.enabled ? { 'Mod-Shift-a': () => this.editor.commands.markAnswerAtCaret() } : {}
  },

  addProseMirrorPlugins() {
    if (!this.options.enabled) return []
    return [
      new Plugin({
        key: new PluginKey('answerMarks'),
        props: {
          handleDOMEvents: {
            mousedown(view, event) {
              const label = (event.target as HTMLElement | null)?.closest?.('.exam-choice-label')
              const cell = label?.closest('[data-choice-cell]')
              if (!label || !cell || !view.editable || event.button !== 0) return false
              const body = cell.querySelector('[data-choice-body]') ?? cell
              const found = optionAt(view.state, view.posAtDOM(body, 0))
              if (!found) return false
              event.preventDefault()
              view.dispatch(mark(view.state.tr, found, event.ctrlKey || event.metaKey || event.shiftKey))
              return true
            },
          },
        },
      }),
    ]
  },
})
