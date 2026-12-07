import type { ReactNode } from 'react'
import { cn } from '../../../lib/cn'
import type { RecordKind, Selection } from './master-data-tables'

export type Open = (selection: Selection) => void

const KIND: Record<Exclude<RecordKind, 'domains'>, { label: string; dot: string }> = {
  patterns: { label: 'Dạng câu', dot: 'bg-badge-blue-text' },
  skills: { label: 'Kỹ năng', dot: 'bg-badge-cyan-text' },
  microSkills: { label: 'Micro-skill', dot: 'bg-badge-orange-text' },
  errorCodes: { label: 'Lỗi sai thường gặp', dot: 'bg-badge-rose-text' },
}

/** One kind of record under a domain: its heading, then its records set apart by rules, not boxes. */
export function Section({
  kind,
  count,
  empty,
  className,
  children,
}: {
  kind: Exclude<RecordKind, 'domains'>
  count: number
  /** Shown in place of the list when there are no records. */
  empty: string
  className?: string
  children: ReactNode
}) {
  return (
    <section className={cn('min-w-0', className)}>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-text-primary">
        <span aria-hidden className={cn('size-2 shrink-0 rounded-[3px]', KIND[kind].dot)} />
        {KIND[kind].label}
        <span className="text-xs font-medium text-text-tertiary tabular-nums">{count}</span>
      </h3>
      {count ? (
        <ul className="mt-2 divide-y divide-card-border border-t border-card-border">{children}</ul>
      ) : (
        <p className="mt-2 border-t border-card-border py-3 text-sm text-text-tertiary">{empty}</p>
      )}
    </section>
  )
}

/** A record's name, opening its detail, with its code beside it. */
export function RecordTitle({
  kind,
  code,
  name,
  onOpen,
  strong = true,
}: {
  kind: RecordKind
  code: string
  name: string
  onOpen: Open
  strong?: boolean
}) {
  return (
    <span className="inline-flex max-w-full flex-wrap items-baseline gap-x-2">
      <button
        type="button"
        onClick={() => onOpen({ kind, code })}
        className={cn(
          'max-w-full text-left text-sm break-words text-text-primary underline-offset-2 hover:text-brand-500 hover:underline focus-visible:outline-2 focus-visible:outline-brand-500',
          strong && 'font-semibold'
        )}
      >
        {name}
      </button>
      <span className="text-xs break-all text-text-tertiary">{code}</span>
    </span>
  )
}

/** "Label: value" on one line of a record; nothing when the value is missing. */
export function Detail({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === '' || children === false) return null
  return (
    <p className="text-sm leading-6 break-words text-text-secondary">
      <span className="text-text-tertiary">{label}: </span>
      {children}
    </p>
  )
}

/** A related record named inside a line of text; plain text when the version does not hold it. */
export function RecordLink({
  kind,
  code,
  name,
  onOpen,
}: {
  kind: RecordKind
  code: string
  name: string | undefined
  onOpen: Open
}) {
  if (!name) return <span title={code}>{code}</span>
  return (
    <button
      type="button"
      title={code}
      onClick={() => onOpen({ kind, code })}
      className="inline text-left break-words text-text-primary underline-offset-2 hover:text-brand-500 hover:underline focus-visible:outline-2 focus-visible:outline-brand-500"
    >
      {name}
    </button>
  )
}
