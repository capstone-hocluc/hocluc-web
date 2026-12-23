import { useRef, useState } from 'react'
import { Download1, FileFormatPdf, FileText, Printer } from '@tailgrids/icons'
import { ArrowLeft, Clock3, Send, Settings } from '../../console/icons'
import { useExamDoc } from '../exam-doc/exam-doc-context'
import { downloadDocument, downloadPdf, usePdfJob } from '../exam-doc/export'
import MenubarShell from '../exam-doc/menubar/MenubarShell'
import WordCountDialog from '../exam-doc/menubar/WordCountDialog'
import { MenuCheckboxItem, MenuItem, MenuSeparator, MenuSub } from '../exam-doc/menubar/menu-ui'
import { EditMenu, FormatMenu, InsertMenu, ZoomMenuSub, type RunCommand } from '../exam-doc/menubar/menus'
import LinkDialog from '../exam-doc/menubar/LinkDialog'
import { insertPickedImage } from '../exam-doc/insert-image'
import { CheckCircle2, Plus } from '../../console/icons'
import { useEditorLayout } from './editor-layout'
import type { EditorCommand } from './quiz-editor-commands'

const MENUS = [
  { id: 'file', label: 'Tệp' },
  { id: 'view', label: 'Xem' },
  { id: 'tools', label: 'Công cụ' },
] as const

/** A quiz written freely on the sheet has the AI assistant's whole set of menus. */
const DOCUMENT_MENUS = [
  { id: 'file', label: 'Tệp' },
  { id: 'edit', label: 'Chỉnh sửa' },
  { id: 'view', label: 'Xem' },
  { id: 'insert', label: 'Chèn' },
  { id: 'format', label: 'Định dạng' },
  { id: 'tools', label: 'Công cụ' },
] as const

type MenuId = (typeof DOCUMENT_MENUS)[number]['id']

/** What a quiz written on the sheet adds to the Chèn menu. */
export interface SheetInsertCommands {
  question: () => void
  part: () => void
  passage: () => void
}

/**
 * The quiz and exam editors' menus, in the place and the look of the AI assistant's: saving, the files to download,
 * the view, and the editor's own tools. Rendered under the sheet's document context, which the zoom, the files and the
 * word count read.
 */
export default function QuizMenubar({ save, publish, settings, labelling, labels, importFile, back, chat, sheet }: {
  save: EditorCommand
  publish: EditorCommand | null
  settings: EditorCommand
  /** Labels the questions with skills, or stops the run. */
  labelling: EditorCommand
  /** Opens the questions' skills and micro skills to be set by hand. */
  labels: EditorCommand
  /** Null for a viewer who cannot write. */
  importFile: EditorCommand | null
  back: EditorCommand
  /** The assistant's panel, when this quiz can still take questions from it. */
  chat: { open: boolean; toggle: () => void; disabled: boolean } | null
  /** The quiz is written freely on the sheet: the editing menus are there too. */
  sheet?: SheetInsertCommands
}) {
  const { editor, pages } = useExamDoc()
  const pdfJob = usePdfJob()
  const [layout, setLayout] = useEditorLayout()
  const [counting, setCounting] = useState(false)
  const [linking, setLinking] = useState(false)
  const imageInput = useRef<HTMLInputElement>(null)
  // Set when a menu action has sent focus somewhere (a dialog), so the closing menu leaves it there.
  const focusMoved = useRef(false)

  const opening = (run: () => void) => () => {
    focusMoved.current = true
    run()
  }

  const run: RunCommand = (command) => {
    if (!editor || editor.isDestroyed) return
    focusMoved.current = true
    command(editor)
  }
  const editable = Boolean(editor?.isEditable)

  function renderMenu(id: MenuId) {
    switch (id) {
      case 'edit':
        return <EditMenu run={run} />
      case 'insert':
        return (
          <>
            {sheet && (
              <>
                <MenuItem label="Câu hỏi" icon={Plus} disabled={!editable} onSelect={() => run(sheet.question)} />
                <MenuItem label="Đoạn văn dùng chung" disabled={!editable} onSelect={() => run(sheet.passage)} />
                <MenuItem label="Phần thi" disabled={!editable} onSelect={() => run(sheet.part)} />
                <MenuSeparator />
              </>
            )}
            <InsertMenu run={run} onPickImage={opening(() => imageInput.current?.click())} onOpenLink={opening(() => setLinking(true))} />
          </>
        )
      case 'format':
        return <FormatMenu run={run} />
      case 'file':
        return (
          <>
            <MenuItem label={save.label} icon={Clock3} shortcut="Ctrl+S" keys="Control+S" disabled={save.disabled} onSelect={save.run} />
            {publish && (
              <MenuItem label={publish.label} icon={Send} disabled={publish.disabled} onSelect={opening(publish.run)} />
            )}
            <MenuSeparator />
            <MenuSub label="Tải xuống" icon={Download1} disabled={!editor}>
              <MenuItem
                label="Word (.docx)"
                icon={FileText}
                onSelect={() => {
                  if (editor) void downloadDocument(editor, 'docx')
                }}
              />
              <MenuItem
                label={pdfJob === 'full' ? 'Đang tạo PDF…' : 'PDF (.pdf)'}
                icon={FileFormatPdf}
                disabled={pdfJob !== null}
                onSelect={(event) => {
                  // The menu stays open to show the file being made.
                  event.preventDefault()
                  if (editor) void downloadPdf(editor)
                }}
              />
            </MenuSub>
            <MenuItem
              label="In"
              icon={Printer}
              shortcut="Ctrl+P"
              keys="Control+P"
              disabled={!editor}
              // Printing once the menu has closed keeps the menu out of the printout.
              onSelect={() => window.setTimeout(() => window.print(), 0)}
            />
            <MenuSeparator />
            <MenuItem label={back.label} icon={ArrowLeft} disabled={back.disabled} onSelect={back.run} />
          </>
        )
      case 'view':
        return (
          <>
            <ZoomMenuSub />
            <MenuSeparator />
            {chat && (
              <MenuCheckboxItem label="Trợ lý AI" checked={chat.open} disabled={chat.disabled} onCheckedChange={chat.toggle} />
            )}
            <MenuCheckboxItem
              label="Toàn màn hình"
              checked={layout === 'workspace'}
              onCheckedChange={(checked) => setLayout(checked === true ? 'workspace' : 'console')}
            />
          </>
        )
      case 'tools':
        return (
          <>
            <MenuItem label={`${settings.label}…`} icon={Settings} disabled={settings.disabled} onSelect={opening(settings.run)} />
            {sheet && (
              <MenuItem label="Đánh dấu đáp án đúng" icon={CheckCircle2} shortcut="Ctrl+Shift+A" disabled={!editable}
                title="Hoặc bấm vào chữ cái của lựa chọn đúng"
                onSelect={() => run((target) => target.chain().focus().markAnswerAtCaret().run())} />
            )}
            <MenuSeparator />
            <MenuItem label={labelling.label} disabled={labelling.disabled} onSelect={labelling.run} />
            <MenuItem label={`${labels.label}…`} disabled={labels.disabled} onSelect={opening(labels.run)} />
            {importFile && (
              <MenuItem label={`${importFile.label}…`} disabled={importFile.disabled} title={importFile.hint}
                onSelect={opening(importFile.run)} />
            )}
            <MenuSeparator />
            <MenuItem label="Đếm từ" disabled={!editor} onSelect={opening(() => setCounting(true))} />
          </>
        )
    }
  }

  return (
    <>
      <MenubarShell
        label={publish ? 'Menu đề thi' : 'Menu bài kiểm tra'}
        menus={sheet ? DOCUMENT_MENUS : MENUS}
        renderMenu={renderMenu}
        focusMoved={focusMoved}
      />
      {counting && editor && <WordCountDialog editor={editor} pages={pages} onClose={() => setCounting(false)} />}
      {sheet && (
        <input ref={imageInput} type="file" accept="image/*" hidden tabIndex={-1} aria-hidden
          onChange={(event) => void insertPickedImage(editor, event.currentTarget)} />
      )}
      {linking && editor && <LinkDialog editor={editor} onClose={() => { setLinking(false); editor.commands.focus() }} />}
    </>
  )
}
