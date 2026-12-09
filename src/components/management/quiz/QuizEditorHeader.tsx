import type { TeacherQuizRecord } from '../../../services/teacherQuizService'
import Button from '../../console/button'
import StatusBadge from '../../console/status'
import AiToggleButton from '../exam-doc/ai-toggle-button'
import DocHeaderFrame from '../exam-doc/DocHeaderFrame'
import type { SaveState } from '../exam-doc/exam-doc-context'
import SaveIndicator from '../exam-doc/save-indicator'
import EditorLayoutToggle from './EditorLayoutToggle'
import type { EditorLayout } from './editor-layout'
import type { EditorCommand } from './quiz-editor-commands'

const STATUS: Record<TeacherQuizRecord['status'], { label: string; tone: 'success' | 'neutral' | 'warning' }> = {
  DRAFT: { label: 'Bản nháp', tone: 'warning' },
  PUBLISHED: { label: 'Đã xuất bản', tone: 'success' },
  ARCHIVED: { label: 'Đã lưu trữ', tone: 'neutral' },
}

/**
 * The header of every quiz and exam editor, in the AI assistant's frame: back, the quiz's name with its status and
 * whether it is saved, the menus under it, and on the right the assistant's mark that opens its panel. Saving,
 * publishing and the settings are in the menus.
 */
export default function QuizEditorHeader({ layout, title, status, saveState, back, menubarRef, chat, leave }: {
  layout: EditorLayout
  title: string
  status: TeacherQuizRecord['status'] | null
  /** Null where nothing can be saved: a published quiz. */
  saveState: SaveState | null
  back: EditorCommand
  /** Where the sheet puts the menus: they read its document, so the sheet renders them. */
  menubarRef: (node: HTMLDivElement | null) => void
  chat: { open: boolean; toggle: () => void; disabled: boolean } | null
  /** Shown as a button of its own when going back to the list is the one safe thing left to do. */
  leave: EditorCommand | null
}) {
  return (
    <DocHeaderFrame
      onBack={back.run}
      backLabel={back.label}
      className={layout === 'workspace' ? undefined : 'border-b border-card-border'}
      title={
        <>
          <h1 className="m-0 min-w-0 truncate px-2 text-[15px] leading-7 font-medium text-text-primary">{title}</h1>
          {status && <StatusBadge tone={STATUS[status].tone} className="px-2 py-0 text-xs">{STATUS[status].label}</StatusBadge>}
          {saveState && <SaveIndicator state={saveState} />}
        </>
      }
      // The row keeps its height before the sheet has put the menus in it.
      menubar={<div ref={menubarRef} className="min-h-6" />}
    >
      {leave && <Button appearance="ghost" onClick={leave.run} disabled={leave.disabled}>{leave.label}</Button>}
      {chat && <AiToggleButton label="Trợ lý AI" pressed={chat.open} onToggle={chat.toggle} disabled={chat.disabled} />}
      <EditorLayoutToggle />
    </DocHeaderFrame>
  )
}
