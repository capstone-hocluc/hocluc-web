import type { ReactNode } from 'react'
import { cn } from '../../../lib/cn'
import { ArrowLeft } from '../../console/icons'

const BACK_CLASS =
  'inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-icon-tertiary transition-colors hover:bg-background-gray-secondary hover:text-text-primary focus-visible:ring-2 focus-visible:ring-input-primary-focus-border'

/**
 * The header every exam workspace shares (the AI assistant, a paper being read, the quiz and exam editors): the way
 * back, the HocLuc mark, the name of what is open with its state, the menus under it, and the screen's buttons on the
 * right.
 */
export default function DocHeaderFrame({ backHref, onBack, backLabel, title, menubar, children, className, actionsClassName }: {
  /** Where the way back leads, when it is a page of its own; without it the control is a button. */
  backHref?: string
  onBack: () => void
  backLabel: string
  /** First line: the name and, after it, its state. */
  title: ReactNode
  /** Second line: the menus. */
  menubar?: ReactNode
  /** On the right: the screen's buttons. */
  children?: ReactNode
  className?: string
  /** For a screen with more buttons than a phone is wide: lets them take a second row. */
  actionsClassName?: string
}) {
  const arrow = <ArrowLeft size={17} strokeWidth={1.7} className="shrink-0" />
  return (
    <header className={cn('exam-doc-ui flex h-14 shrink-0 items-center gap-1.5 bg-card-background px-2 sm:gap-2 sm:px-3', className)}>
      {backHref ? (
        <a
          href={backHref}
          onClick={(event) => {
            event.preventDefault()
            onBack()
          }}
          aria-label={backLabel}
          title={backLabel}
          className={BACK_CLASS}
        >
          {arrow}
        </a>
      ) : (
        <button type="button" onClick={onBack} aria-label={backLabel} title={backLabel} className={cn(BACK_CLASS, 'cursor-pointer border-0 bg-transparent outline-none')}>
          {arrow}
        </button>
      )}
      <span aria-hidden className="hidden h-6 w-px shrink-0 bg-card-border sm:block" />
      <img
        src="/hocluc-mark.svg"
        alt=""
        aria-hidden
        width={23}
        height={30}
        className="hidden shrink-0 sm:block"
      />

      <div className="flex min-w-0 flex-1 flex-col justify-center">
        <div className="flex min-w-0 items-center gap-2">{title}</div>
        {menubar}
      </div>

      <div className={cn('ml-auto flex shrink-0 items-center gap-1', actionsClassName)}>{children}</div>
    </header>
  )
}
