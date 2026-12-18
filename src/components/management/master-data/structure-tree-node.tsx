import type { ReactNode } from 'react'
import { cn } from '../../../lib/cn'
import type { RecordKind } from './master-data-tables'
import { RECORD_KIND } from './record-kind-colors'

/**
 * One record on the structure tree, by name. Every kind but the domain is a box tinted in its kind's colour, so
 * the tree needs no key above it. A micro-skill is a smaller box under its skill.
 */
export default function StructureTreeNode({
  kind,
  name,
  tag,
  sub = false,
  selected,
  expanded,
  onClick,
}: {
  kind: RecordKind
  name: string
  /** A quiet word after the name, such as "hỗ trợ" on a supporting skill. */
  tag?: ReactNode
  /** The smaller box under a skill. */
  sub?: boolean
  selected: boolean
  /** Only on a domain: whether its question types are carried on to skills and mistakes. */
  expanded?: boolean
  onClick: () => void
}) {
  const domain = kind === 'domains'
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onClick}
      className={cn(
        'max-w-full rounded-lg text-left break-words transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
        domain
          ? 'px-2.5 py-2 text-[15px] leading-5 font-bold text-text-primary hover:bg-background-gray-secondary'
          : cn(
              RECORD_KIND[kind].box,
              // A box sits level with the line that comes into it: 18px down to the middle of its first line.
              sub
                ? 'mt-1 rounded-md px-2 py-0.5 text-xs leading-4 font-medium'
                : 'my-1 px-2.5 py-1 text-sm leading-5 font-semibold',
              'hover:brightness-95 dark:hover:brightness-125'
            ),
        selected && (domain ? 'bg-brand-500/10 text-brand-500' : 'ring-2 ring-brand-500')
      )}
    >
      {name}
      {tag && <span className="ml-2 text-xs font-medium opacity-75">{tag}</span>}
    </button>
  )
}
