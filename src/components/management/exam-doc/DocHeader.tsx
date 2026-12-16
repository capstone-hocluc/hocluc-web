import type { ReactNode } from 'react'
import { useExamDoc } from './exam-doc-context'
import DocMenubar from './menubar/DocMenubar'
import AiToggleButton from './ai-toggle-button'
import DocHeaderFrame from './DocHeaderFrame'
import SaveIndicator from './save-indicator'

interface DocHeaderProps {
  title: string
  editable: boolean
  onTitleChange: (title: string) => void
  onBack: () => void
  backHref: string
  /** Names where the back control goes. */
  backLabel?: string
  chatOpen: boolean
  onToggleChat: () => void
  outlineOpen: boolean
  onToggleOutline: () => void
  onNew: () => void
  onSave?: () => void
  /** `paper`: a loaded paper is shown read-only: no save state and no menus. */
  variant?: 'compose' | 'paper'
  /** Buttons for the open paper, before the panel toggles. */
  actions?: ReactNode
  /** The signed-in person's menu, last on the right. */
  account?: ReactNode
}

/** Editor header: back link, logo, title with save state, the menubar, and the panel toggles. */
export default function DocHeader({
  title,
  editable,
  onTitleChange,
  onBack,
  backHref,
  backLabel = 'Về ngân hàng câu hỏi',
  chatOpen,
  onToggleChat,
  outlineOpen,
  onToggleOutline,
  onNew,
  onSave,
  variant = 'compose',
  actions,
  account,
}: DocHeaderProps) {
  const paper = variant === 'paper'
  const { saveState, saveError, loading } = useExamDoc()

  function commitTitle(value: string) {
    if (!editable) return
    const next = value.trim()
    if (!next || next === title) return
    onTitleChange(next)
  }

  return (
    <DocHeaderFrame
      backHref={backHref}
      onBack={onBack}
      backLabel={backLabel}
      title={
        <>
          <input
            key={title}
            defaultValue={title}
            disabled={!editable}
            onBlur={(event) => commitTitle(event.currentTarget.value)}
            onKeyDown={(event) => {
              // Enter or Escape that ends an IME composition (Vietnamese Telex…) belongs to the IME; Safari
              // reports that Enter with keyCode 229 only.
              if (event.nativeEvent.isComposing || event.keyCode === 229) return
              if (event.key === 'Enter') {
                event.preventDefault()
                event.currentTarget.blur()
              }
              if (event.key === 'Escape') {
                event.currentTarget.value = title
                event.currentTarget.blur()
              }
            }}
            aria-label="Tên đề thi"
            title="Tên đề thi"
            placeholder="Đề thi mới"
            className="h-7 max-w-[min(420px,100%)] min-w-[8ch] rounded-md border border-transparent bg-transparent px-2 text-[15px] font-medium text-text-primary outline-none field-sizing-content placeholder:text-text-tertiary hover:border-card-border focus:border-input-primary-focus-border focus:bg-input-background disabled:hover:border-transparent"
          />
          {!loading && !paper && <SaveIndicator state={saveState} error={saveError} />}
        </>
      }
      menubar={
        !paper && (
          <DocMenubar
            onNew={onNew}
            onSave={onSave}
            outlineOpen={outlineOpen}
            onToggleOutline={onToggleOutline}
            chatOpen={chatOpen}
            onToggleChat={onToggleChat}
          />
        )
      }
    >
      {actions}
      <AiToggleButton pressed={chatOpen} onToggle={onToggleChat} />
      {account && <div className="ml-1.5 hidden md:block">{account}</div>}
    </DocHeaderFrame>
  )
}
