import { useState } from 'react'
import { cn } from '../../../lib/cn'
import type { MasterDataContent } from '../../../services/masterDataService'
import type { Selection } from './master-data-tables'
import StructureDomainRow from './structure-domain-row'
import { HEAD_COLUMNS, TREE_WIDTHS } from './structure-tree-columns'

/**
 * The version as a tree in a table: Domain → Dạng câu always on show, and the expanded domain carried on to
 * Kỹ năng → Lỗi sai. Each record's colour sits on its node, so the heads are plain column names with their counts.
 * A record's text opens in the detail sheet, like a row of the other tables.
 */
export default function MasterDataStructure({
  content,
  selected,
  onOpen,
}: {
  content: MasterDataContent
  /** The record the detail sheet shows, marked on the tree. */
  selected: Selection | null
  onOpen: (selection: Selection) => void
}) {
  const [expanded, setExpanded] = useState(content.domains[0]?.code ?? null)

  if (!content.domains.length) {
    return (
      <div className="rounded-xl border border-dashed border-card-border px-5 py-10 text-center text-sm text-text-tertiary">
        Phiên bản này chưa có domain.
      </div>
    )
  }

  const heads: [string, number][] = [
    ['Domain', content.domains.length],
    ['Dạng câu', content.patterns.length],
    ['Kỹ năng', content.skills.length],
    ['Lỗi sai thường gặp', content.errorCodes.length],
  ]

  return (
    <div
      className={cn(
        'overflow-x-auto rounded-xl border border-card-border bg-card-background',
        TREE_WIDTHS
      )}
    >
      <div className="min-w-[40rem]">
        <div
          className={cn(
            'grid border-b border-card-border bg-background-gray-secondary px-4 py-3 text-xs font-semibold text-text-secondary',
            HEAD_COLUMNS
          )}
        >
          {heads.map(([label, count]) => (
            <span key={label} className="flex items-baseline gap-1.5 pl-2.5">
              {label}
              <span className="font-medium text-text-tertiary tabular-nums">{count}</span>
            </span>
          ))}
        </div>
        <ul className="divide-y divide-card-border">
          {content.domains.map((domain) => (
            <li key={domain.code} className="px-4 py-2">
              <StructureDomainRow
                content={content}
                domain={domain}
                expanded={expanded === domain.code}
                selected={selected}
                onExpand={() => setExpanded(domain.code)}
                onOpen={onOpen}
              />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
