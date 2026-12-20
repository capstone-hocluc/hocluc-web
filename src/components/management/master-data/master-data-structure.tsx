import { useMemo, useState } from 'react'
import { cn } from '../../../lib/cn'
import { matchesSearch, normalizeSearchText } from '../../../lib/search'
import type { MasterDataContent } from '../../../services/masterDataService'
import { FilterToolbar, SearchInput } from '../../console/filter-toolbar'
import type { Selection } from './master-data-tables'
import StructureDomainRow from './structure-domain-row'
import { domainErrors, patternSearchText } from './structure-pattern-skills'
import { HEAD_COLUMNS, TREE_WIDTHS } from './structure-tree-columns'

/**
 * The version as a tree in a table: Domain → Dạng câu always on show, and the expanded domain carried on to
 * Kỹ năng → Lỗi sai. Each record's colour is on its node, so the heads are plain column names with their counts.
 * A search keeps the domains it finds whole, and elsewhere the question types whose chain it finds, all carried
 * on. A record's text opens in the detail pop-up, like a row of the other tables.
 */
export default function MasterDataStructure({
  content,
  selected,
  onOpen,
}: {
  content: MasterDataContent
  /** The record the detail pop-up shows, marked on the tree. */
  selected: Selection | null
  onOpen: (selection: Selection) => void
}) {
  const [expanded, setExpanded] = useState(content.domains[0]?.code ?? null)
  const [query, setQuery] = useState('')
  const searching = normalizeSearchText(query) !== ''

  const rows = useMemo(() => {
    const all = content.domains.map((domain) => ({
      domain,
      patterns: content.patterns.filter((pattern) => pattern.domainCode === domain.code),
      errors: domainErrors(content, domain.code),
    }))
    if (!searching) return all
    return all.flatMap(({ domain, patterns, errors }) => {
      if (
        matchesSearch(query, domain.code, domain.nameVi) ||
        errors.some((error) => matchesSearch(query, error.code, error.nameVi))
      )
        return [{ domain, patterns, errors }]
      const found = patterns.filter((pattern) =>
        matchesSearch(query, patternSearchText(content, pattern))
      )
      return found.length ? [{ domain, patterns: found, errors }] : []
    })
  }, [content, query, searching])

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
    <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
      <FilterToolbar>
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Tìm domain, dạng câu, kỹ năng, lỗi sai..."
        />
      </FilterToolbar>
      <div className={cn('overflow-x-auto', TREE_WIDTHS)}>
        <div className="min-w-[48rem]">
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
          {rows.length === 0 ? (
            <p className="px-4 py-7 text-center text-sm text-text-tertiary">
              Không có mục nào khớp.
            </p>
          ) : (
            <ul className="divide-y divide-card-border">
              {rows.map(({ domain, patterns, errors }) => (
                <li key={domain.code} className="px-4 py-2">
                  <StructureDomainRow
                    content={content}
                    domain={domain}
                    patterns={patterns}
                    errors={errors}
                    expanded={searching || expanded === domain.code}
                    selected={selected}
                    onExpand={() => setExpanded(domain.code)}
                    onOpen={onOpen}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
