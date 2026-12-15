import { useEffect, useRef, useState } from 'react'
import { Extension, Node } from '@tiptap/core'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Placeholder } from '@tiptap/extensions'
import { cn } from '../../../lib/cn'
import FormulaDialog, { type FormulaValue } from '../../ui/math/FormulaDialog'
import { inlineContent } from '../exam-doc/draft-to-doc'
import { MathNode } from '../exam-doc/extensions'
import { runText } from '../quiz/paper/sheet-words'
import './question-text-editor.css'

/** One paragraph: a question's text is a single run of words, formulas and line breaks. */
const OneParagraph = Node.create({ name: 'doc', topNode: true, content: 'paragraph' })

/** Enter: a line break in a long field, nothing in a one-line option. */
const LineKeys = (multiline: boolean) =>
  Extension.create({
    name: 'questionTextKeys',
    addKeyboardShortcuts: () => ({
      Enter: ({ editor }) => (multiline ? editor.commands.setHardBreak() : true),
      'Shift-Enter': ({ editor }) => (multiline ? editor.commands.setHardBreak() : true),
    }),
  })

const toDoc = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: inlineContent(text) }] })
const textOf = (editor: Editor) => (editor.state.doc.firstChild ? runText(editor.state.doc.firstChild) : '')

interface Target {
  /** The formula being edited; absent for a new one at the caret. */
  pos?: number
  initial: FormulaValue | null
}

interface Props {
  value: string
  onValueChange: (value: string) => void
  ariaLabel: string
  placeholder?: string
  disabled?: boolean
  /** A one-line field (an option): Enter adds nothing. */
  multiline?: boolean
  variant?: 'field' | 'paper'
  className?: string
}

/**
 * A small editor for a question's words: formulas shown as they print (double click to change one, Σ or Ctrl+M for a
 * new one), bold and underline. It reads and writes the same text a question stores: `$…$`, `<b>…</b>`, `<u>…</u>`.
 */
export default function QuestionTextEditor({
  value, onValueChange, ariaLabel, placeholder, disabled = false, multiline = true, variant = 'field', className,
}: Props) {
  const [target, setTarget] = useState<Target | null>(null)
  // the text this editor last wrote: a value equal to it is the editor's own echo, not a change from outside
  const written = useRef(value)
  const onChange = useRef(onValueChange)
  useEffect(() => {
    onChange.current = onValueChange
  })

  // Made once: a new extension list on a render would make Tiptap build the editor again and drop what was typed.
  const [extensions] = useState(() => [
    OneParagraph,
    StarterKit.configure({
      document: false, heading: false, blockquote: false, bulletList: false, orderedList: false, listItem: false,
      listKeymap: false, codeBlock: false, code: false, horizontalRule: false, strike: false, italic: false,
      link: false, dropcursor: false, gapcursor: false, trailingNode: false,
    }),
    Placeholder.configure({ placeholder: placeholder ?? '' }),
    MathNode.configure({
      onEdit: (pos, initial) => setTarget({ pos, initial }),
      onInsert: () => setTarget({ initial: null }),
    }),
    LineKeys(multiline),
  ])

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions,
    content: toDoc(value),
    editorProps: {
      attributes: {
        'aria-label': ariaLabel,
        role: 'textbox',
        'aria-multiline': String(multiline),
      },
    },
    onUpdate: ({ editor }) => {
      const text = textOf(editor)
      written.current = text
      onChange.current(text)
    },
  }, [])

  useEffect(() => {
    if (!editor) return
    if (value !== written.current) {
      written.current = value
      editor.commands.setContent(toDoc(value), { emitUpdate: false })
    }
    // The rendered document can normalize stored syntax such as Markdown bold.
    editor.view.dom.setAttribute('data-value', value)
  }, [editor, value])

  useEffect(() => {
    editor?.setEditable(!disabled, false)
  }, [editor, disabled])

  const marks = useEditorState({
    editor,
    selector: ({ editor }) => ({ bold: editor?.isActive('bold') ?? false, underline: editor?.isActive('underline') ?? false }),
  })

  function close() {
    setTarget(null)
    requestAnimationFrame(() => editor?.commands.focus())
  }

  function save(formula: FormulaValue) {
    if (!editor?.isEditable || !target) return
    const chain = editor.chain().focus()
    if (target.pos === undefined) {
      if (formula.latex) chain.insertMath(formula).run()
    } else if (formula.latex) {
      chain.updateMath(target.pos, formula).run()
    } else {
      chain.deleteRange({ from: target.pos, to: target.pos + 1 }).run()
    }
    setTarget(null)
  }

  const tool = (label: string, title: string, active: boolean, run: () => void, content: React.ReactNode) => (
    <button
      type="button"
      aria-label={label}
      title={title}
      aria-pressed={active}
      disabled={disabled}
      className={cn('question-text-tool', active && 'is-active')}
      onMouseDown={(event) => event.preventDefault()}
      onClick={run}
    >
      {content}
    </button>
  )

  return (
    <div className={cn('question-text-editor', multiline ? 'is-multiline' : 'is-single', disabled && 'is-disabled', variant === 'paper' && 'is-paper', className)}>
      <EditorContent editor={editor} className="question-text-content" />
      <div className="question-text-tools" role="toolbar" aria-label="Công cụ định dạng">
        {tool('In đậm', 'In đậm (Ctrl+B)', marks?.bold ?? false, () => editor?.chain().focus().toggleBold().run(), <strong>B</strong>)}
        {tool('Gạch chân', 'Gạch chân (Ctrl+U)', marks?.underline ?? false, () => editor?.chain().focus().toggleUnderline().run(), <u>U</u>)}
        {tool('Chèn công thức', 'Chèn công thức (Ctrl+M)', false, () => setTarget({ initial: null }), <span aria-hidden="true">Σ</span>)}
      </div>
      {target && (
        <FormulaDialog
          initial={target.initial}
          onClose={close}
          onSave={save}
          onDelete={target.pos === undefined ? undefined : () => save({ latex: '', display: false })}
        />
      )}
    </div>
  )
}
