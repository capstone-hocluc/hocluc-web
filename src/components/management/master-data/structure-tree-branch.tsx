import type { ReactNode } from 'react'
import { cn } from '../../../lib/cn'
import { LEVEL_COLUMN } from './structure-tree-columns'

/**
 * A record on the structure tree with what hangs off it: the record in its level's column, a line running on to
 * the next column, and its children there. With no children it is the record alone.
 */
export default function StructureTreeBranch({
  level,
  node,
  lit = false,
  children,
}: {
  level: keyof typeof LEVEL_COLUMN
  node: ReactNode
  /** The line on to the children in the brand colour: this record is the one opened. */
  lit?: boolean
  children?: ReactNode
}) {
  if (!children) return <div className="flex min-w-0 items-start">{node}</div>
  return (
    <div className={cn('grid items-start', LEVEL_COLUMN[level])}>
      <div className="flex min-w-0 items-start">
        {node}
        <span
          aria-hidden
          className={cn(
            'mt-[18px] min-w-2.5 flex-1 border-t',
            lit ? 'border-brand-500' : 'border-card-border'
          )}
        />
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  )
}
