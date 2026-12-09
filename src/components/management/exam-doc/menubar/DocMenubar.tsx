import { useRef, useState } from 'react'
import { useExamDoc } from '../exam-doc-context'
import { insertPickedImage } from '../insert-image'
import LinkDialog from './LinkDialog'
import MenubarShell from './MenubarShell'
import WordCountDialog from './WordCountDialog'
import {
  EditMenu,
  FileMenu,
  FormatMenu,
  InsertMenu,
  ToolsMenu,
  ViewMenu,
  type RunCommand,
} from './menus'

const MENUS = [
  { id: 'file', label: 'Tệp' },
  { id: 'edit', label: 'Chỉnh sửa' },
  { id: 'view', label: 'Xem' },
  { id: 'insert', label: 'Chèn' },
  { id: 'format', label: 'Định dạng' },
  { id: 'tools', label: 'Công cụ' },
] as const

type MenuId = (typeof MENUS)[number]['id']

interface DocMenubarProps {
  onNew: () => void
  onExportQuiz?: () => void
  outlineOpen: boolean
  onToggleOutline: () => void
  chatOpen: boolean
  onToggleChat: () => void
}

/** Tệp / Chỉnh sửa / Xem / Chèn / Định dạng / Công cụ, over the exam document the assistant has open. */
export default function DocMenubar({
  onNew,
  onExportQuiz,
  outlineOpen,
  onToggleOutline,
  chatOpen,
  onToggleChat,
}: DocMenubarProps) {
  const { editor, pages } = useExamDoc()
  // Set when a menu action has sent focus somewhere (editor, dialog, file picker).
  const focusMovedRef = useRef(false)
  const imageInput = useRef<HTMLInputElement>(null)
  const [dialog, setDialog] = useState<'link' | 'count' | null>(null)

  const run: RunCommand = (command) => {
    if (!editor || editor.isDestroyed) return
    focusMovedRef.current = true
    command(editor)
  }

  function openDialog(kind: 'link' | 'count') {
    focusMovedRef.current = true
    setDialog(kind)
  }

  function closeDialog() {
    setDialog(null)
    if (editor && !editor.isDestroyed) editor.commands.focus()
  }

  function pickImage() {
    focusMovedRef.current = true
    imageInput.current?.click()
  }

  function renderMenu(id: MenuId) {
    switch (id) {
      case 'file':
        return <FileMenu onNew={onNew} onExportQuiz={onExportQuiz} />
      case 'edit':
        return <EditMenu run={run} />
      case 'view':
        return (
          <ViewMenu
            outlineOpen={outlineOpen}
            onToggleOutline={onToggleOutline}
            chatOpen={chatOpen}
            onToggleChat={onToggleChat}
          />
        )
      case 'insert':
        return (
          <InsertMenu run={run} onPickImage={pickImage} onOpenLink={() => openDialog('link')} />
        )
      case 'format':
        return <FormatMenu run={run} />
      case 'tools':
        return <ToolsMenu onOpenWordCount={() => openDialog('count')} />
    }
  }

  return (
    <>
      <MenubarShell label="Menu đề thi" menus={MENUS} renderMenu={renderMenu} focusMoved={focusMovedRef} />

      <input
        ref={imageInput}
        type="file"
        accept="image/*"
        hidden
        tabIndex={-1}
        aria-hidden
        onChange={(event) => void insertPickedImage(editor, event.currentTarget)}
      />
      {dialog === 'link' && editor && <LinkDialog editor={editor} onClose={closeDialog} />}
      {dialog === 'count' && editor && (
        <WordCountDialog editor={editor} pages={pages} onClose={closeDialog} />
      )}
    </>
  )
}
