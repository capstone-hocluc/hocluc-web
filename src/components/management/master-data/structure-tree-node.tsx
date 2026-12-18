import type { ReactNode } from 'react'
import { cn } from '../../../lib/cn'
import type { RecordKind } from './master-data-tables'
import { RECORD_KIND } from './record-kind-colors'

/**
 * One record on the structure tree, by name. Every kind but the domain carries its colour as a small square, so
 * the tree needs no key above it. A micro-skill sits as a smaller line under its skill.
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
  /** The smaller line under a skill. */
  sub?: boolean
  selected: boolean
  /** Only on a domain: whether its question types are carried on to skills and mistakes. */
  expanded?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onClick}
      className={cn(
        'flex max-w-full items-start gap-2 rounded-lg px-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500',
        sub
          ? '-mt-1.5 pt-0.5 pb-1.5 text-[13px] leading-[18px] font-medium text-text-secondary'
          : 'py-2 text-sm leading-5 text-text-primary',
        kind === 'domains' && 'text-[15px] font-bold',
        (kind === 'patterns' || kind === 'skills') && !sub && 'font-semibold',
        kind === 'errorCodes' && 'font-medium',
        selected ? 'bg-brand-500/10 text-brand-500' : 'hover:bg-background-gray-secondary'
      )}
    >
      {kind !== 'domains' && (
        <span
          aria-hidden
          className={cn('size-2 shrink-0 rounded-[3px]', sub ? 'mt-[5px]' : 'mt-1.5', RECORD_KIND[kind].dot)}
        />
      )}
      <span className="min-w-0 break-words">
        {name}
        {tag && <span className="ml-2 text-xs font-semibold text-text-tertiary">{tag}</span>}
      </span>
    </button>
  )
}
