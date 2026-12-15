import type { ReactNode } from 'react'
import { cn } from '../../../lib/cn'
import type { EditorLayout } from './editor-layout'

/**
 * Where a quiz or exam editor's parts go, in either layout. `console`: one card inside the console page, the rail and
 * the work side by side. `workspace`: the whole window, laid out as the AI assistant is: a white header, the toolbar
 * across the top, the rail flush on the left, the sheet on the grey canvas, the side panels as cards on the right and
 * the status bar along the bottom.
 */
export default function EditorFrame({ layout, header, notices, toolbar, rail, railLabel, aside, footer, label, busy, children }: {
  layout: EditorLayout
  header: ReactNode
  /** Messages over the work (a save that failed). */
  notices?: ReactNode
  /** The row of tools over the sheet. */
  toolbar?: ReactNode
  /** The exam's parts and questions, on the left from a laptop's width; null while the author has put it away. */
  rail?: ReactNode
  railLabel?: string
  /** Beside the work, on the right: the settings card, or a drawer that places itself. */
  aside?: ReactNode
  /** Under the sheet: the page and word count. */
  footer?: ReactNode
  label?: string
  /** A placeholder while the quiz loads. */
  busy?: boolean
  children: ReactNode
}) {
  const railPanel = rail && (
    <aside aria-label={railLabel} className="hidden w-60 shrink-0 flex-col border-r border-card-border bg-card-background lg:flex xl:w-64">
      {rail}
    </aside>
  )

  if (layout === 'workspace') {
    return (
      <section
        aria-label={label}
        aria-busy={busy || undefined}
        className="flex h-dvh min-w-0 flex-col bg-background-gray-secondary_alt_2 dark:bg-background-gray-secondary [--console-docked-sheet-width:min(380px,30vw)]"
      >
        {header}
        {notices && <div className="flex shrink-0 flex-col gap-2 px-2 pb-2 sm:px-3">{notices}</div>}
        <div className="flex min-h-0 min-w-0 flex-1">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {toolbar && <div className="shrink-0 px-2 pb-1.5 sm:px-3">{toolbar}</div>}
            <div className="flex min-h-0 min-w-0 flex-1">
              {railPanel}
              <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background-gray-secondary">{children}</div>
            </div>
          </div>
          {/* The side panels are cards with the canvas around them; the gap is kept only while one is docked. */}
          <div className="hidden min-h-0 shrink-0 gap-2 py-2 pr-2 pl-1 has-[>aside]:flex">{aside}</div>
        </div>
        {footer}
      </section>
    )
  }

  return (
    <section
      aria-label={label}
      aria-busy={busy || undefined}
      // The console page's header and padding stay above and around it.
      className={cn(
        'flex h-[calc(100dvh-9rem)] min-h-[32rem] min-w-0 flex-col overflow-hidden rounded-2xl border border-card-border bg-card-surface-area lg:h-[calc(100dvh-11rem)]',
        '[--console-docked-sheet-width:min(380px,30vw)]'
      )}
    >
      {header}
      {notices && <div className="flex shrink-0 flex-col gap-3 px-4 pt-3 sm:px-6">{notices}</div>}
      <div className="flex min-h-0 flex-1">
        {railPanel}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {toolbar && <div className="shrink-0 border-b border-card-border px-3 py-1.5">{toolbar}</div>}
          {children}
          {footer}
        </div>
        {aside}
      </div>
    </section>
  )
}
