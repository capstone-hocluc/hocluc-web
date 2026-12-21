import type { ReactNode } from 'react'
import { cn } from '../../../lib/cn'

/**
 * A child on the structure tree with the lines that tie it in: its part of the trunk coming down from the parent,
 * and the short stub across to it, level with the middle of its first line.
 */
export default function StructureTreeKid({
  dashed = false,
  lit = false,
  trunkLit = false,
  children,
}: {
  /** A stub drawn dashed, for a skill that only supports the question type. */
  dashed?: boolean
  /** The stub in the brand colour: this child is on the opened record's chain. */
  lit?: boolean
  /** This child's part of the trunk in the brand colour too, for children under an opened record. */
  trunkLit?: boolean
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'relative pl-6',
        'before:absolute before:inset-y-0 before:left-0 before:border-l first:before:top-[18px] last:before:bottom-auto last:before:h-[19px] only:before:hidden',
        'after:absolute after:top-[18px] after:left-0 after:w-[18px] after:border-t',
        trunkLit ? 'before:border-brand-500' : 'before:border-card-border',
        lit || trunkLit ? 'after:border-brand-500' : 'after:border-card-border',
        dashed && 'after:border-dashed'
      )}
    >
      {children}
    </div>
  )
}
