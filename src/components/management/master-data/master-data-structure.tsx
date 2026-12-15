import { useMemo, useState } from 'react'
import { cn } from '../../../lib/cn'
import { ArrowUpRight, ChevronDown } from '../../console/icons'
import { Skeleton } from '../../tailgrids/core/skeleton'
import type { MasterDataContent } from '../../../services/masterDataService'
import type { Selection } from './master-data-tables'
import StructureErrors from './structure-errors'
import StructurePatterns from './structure-patterns'
import StructureSkills from './structure-skills'

/**
 * The version as a readable outline. A domain opens to what it covers, then its question types (sample prompt,
 * skills needed), its skills (micro-skills and the mistake each points to) and the mistakes seen in it.
 */
export default function MasterDataStructure({
  content,
  onOpen,
}: {
  content: MasterDataContent
  onOpen: (selection: Selection) => void
}) {
  const tree = useMemo(
    () =>
      content.domains.map((domain) => {
        const skills = content.skills.filter((s) => s.domainCodes.includes(domain.code))
        return {
          domain,
          patterns: content.patterns.filter((p) => p.domainCode === domain.code),
          skills,
          microSkills: content.microSkills.filter((m) => skills.some((s) => s.code === m.skillCode)).length,
          errorCodes: content.errorCodes.filter((e) => e.allDomains || e.domainCodes.includes(domain.code)),
        }
      }),
    [content]
  )
  const [open, setOpen] = useState<Set<string>>(
    () => new Set(content.domains[0] ? [content.domains[0].code] : [])
  )

  function toggle(code: string) {
    setOpen((current) => {
      const next = new Set(current)
      if (next.has(code)) next.delete(code)
      else next.add(code)
      return next
    })
  }

  if (!content.domains.length) {
    return (
      <div className="rounded-xl border border-dashed border-card-border px-5 py-10 text-center text-sm text-text-tertiary">
        Phiên bản này chưa có domain.
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border border-card-border bg-card-background">
      <ul className="divide-y divide-card-border">
        {tree.map(({ domain, patterns, skills, microSkills, errorCodes }, index) => {
          const expanded = open.has(domain.code)
          const bodyId = `structure-domain-${index}`
          return (
            <li key={domain.code}>
              <div className="flex items-center gap-1 pr-1">
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={expanded ? bodyId : undefined}
                  onClick={() => toggle(domain.code)}
                  className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left hover:bg-background-gray-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500"
                >
                  <ChevronDown
                    size={16}
                    aria-hidden
                    className={cn('shrink-0 text-text-tertiary transition-transform', !expanded && '-rotate-90')}
                  />
                  <span className="text-xs break-all text-text-tertiary">{domain.code}</span>
                  <span className="min-w-0 flex-1 text-sm font-medium break-words text-text-primary">
                    {domain.nameVi}
                  </span>
                  <span className="w-full pl-7 text-xs text-text-tertiary tabular-nums sm:w-auto sm:pl-0">
                    {patterns.length} dạng câu · {skills.length} kỹ năng · {microSkills} micro-skill ·{' '}
                    {errorCodes.length} lỗi sai
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Xem chi tiết ${domain.nameVi}`}
                  title={`Xem chi tiết ${domain.nameVi}`}
                  onClick={() => onOpen({ kind: 'domains', code: domain.code })}
                  className="shrink-0 rounded-lg p-2 text-text-tertiary hover:bg-background-gray-secondary hover:text-text-primary focus-visible:outline-2 focus-visible:outline-brand-500"
                >
                  <ArrowUpRight size={16} />
                </button>
              </div>
              {expanded && (
                <div id={bodyId} className="flex flex-col gap-6 border-t border-card-border px-4 pt-3 pb-5 sm:px-11">
                  {(domain.scope || domain.curriculumLevel) && (
                    <p className="text-sm leading-6 break-words text-text-secondary">
                      {domain.scope}
                      {domain.curriculumLevel && (
                        <span className="text-text-tertiary">
                          {domain.scope ? ' · ' : ''}
                          {domain.curriculumLevel}
                        </span>
                      )}
                    </p>
                  )}
                  <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
                    <StructurePatterns content={content} patterns={patterns} onOpen={onOpen} />
                    <StructureSkills content={content} skills={skills} onOpen={onOpen} />
                  </div>
                  <StructureErrors errorCodes={errorCodes} onOpen={onOpen} />
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Mirrors the outline: domain rows, the first one open to its scope line and two columns of records. */
export function MasterDataStructureSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải cấu trúc"
      className="overflow-hidden rounded-xl border border-card-border bg-card-background"
    >
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} className={cn('px-4 py-3', row > 0 && 'border-t border-card-border')}>
          <div className="flex items-center gap-3">
            <Skeleton className="size-4 shrink-0 rounded" />
            <Skeleton className="h-3.5 w-56 max-w-full" />
            <Skeleton className="ml-auto hidden h-3 w-64 sm:block" />
          </div>
          {row === 0 && (
            <div className="mt-5 flex flex-col gap-6 sm:pl-7">
              <Skeleton className="h-3.5 w-2/3" />
              <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
                {[0, 1].map((column) => (
                  <div key={column} className="flex flex-col gap-3">
                    <Skeleton className="h-3.5 w-24" />
                    {[0, 1].map((record) => (
                      <div key={record} className="flex flex-col gap-2 border-t border-card-border pt-3">
                        <Skeleton className="h-3.5 w-48 max-w-full" />
                        <Skeleton className="h-3 w-full" />
                        <Skeleton className="h-3 w-3/4" />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
