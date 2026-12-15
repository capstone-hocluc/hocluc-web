import type { ReactNode } from 'react'
import { Check, FileText, Play } from '../../console/icons'

interface Props {
  title: string
  meta: string
  kind: 'VIDEO' | 'TEXT'
  current: boolean
  done: boolean
  nested?: boolean
  onClick: () => void
  children?: ReactNode
}

/** One row of the outline: a done tick or the kind's icon, the title, and what it is. */
export default function LessonOutlineItem({
  title,
  meta,
  kind,
  current,
  done,
  nested = false,
  onClick,
  children,
}: Props) {
  const Icon = kind === 'VIDEO' ? Play : FileText
  return (
    <li>
      <button
        type="button"
        aria-current={current ? (nested ? 'true' : 'page') : undefined}
        onClick={onClick}
        className={`relative flex w-full items-start gap-3 text-left transition-colors hover:bg-surface-brand focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring ${
          nested ? 'py-2.5 pr-4 pl-12' : 'py-3 pr-4 pl-5'
        } ${current ? 'bg-surface-brand' : ''}`}
      >
        {current && (
          <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-primary-bright" />
        )}
        <span className="mt-0.5 shrink-0">
          {done ? (
            <span className="grid size-5 place-items-center rounded-full bg-emerald-500 text-white shadow-[0_0_0_3px_rgb(16_185_129/0.12)]">
              <Check size={13} strokeWidth={3} aria-hidden="true" />
            </span>
          ) : (
            <Icon size={18} className={current ? 'text-primary-bright' : 'text-text-secondary'} />
          )}
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span
            className={`text-[15px] leading-snug break-words ${
              current ? 'font-semibold text-text-heading' : 'font-medium text-text-body'
            }`}
          >
            {title}
          </span>
          <span className="text-sm text-text-secondary">{done ? `${meta} · Đã xong` : meta}</span>
        </span>
      </button>
      {children}
    </li>
  )
}
