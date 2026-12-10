import { useState, type ReactNode } from 'react'
import { ChevronDown } from '../../console/icons'

interface Props {
  index: number
  title: string
  done: number
  total: number
  defaultOpen: boolean
  children: ReactNode
}

/** A chapter of the outline that folds open and shut, with how many of its lessons are done. */
export default function LessonOutlineChapter({
  index,
  title,
  done,
  total,
  defaultOpen,
  children,
}: Props) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="border-b border-line-soft last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-start gap-3 px-5 py-4 text-left hover:bg-surface-brand focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-sm font-semibold text-text-secondary">Chương {index}</span>
          <span className="text-base leading-snug font-bold break-words text-text-heading">
            {title}
          </span>
          <span className="text-sm text-text-secondary">
            {done}/{total} bài đã xong
          </span>
        </span>
        <ChevronDown
          size={18}
          className={`mt-1 shrink-0 text-text-secondary transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && <ul className="m-0 list-none p-0 pb-2">{children}</ul>}
    </section>
  )
}
