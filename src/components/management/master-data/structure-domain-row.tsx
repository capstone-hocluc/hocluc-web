import { cn } from '../../../lib/cn'
import type {
  MasterDataContent,
  MdDomain,
  MdErrorCode,
  MdPattern,
} from '../../../services/masterDataService'
import type { RecordKind, Selection } from './master-data-tables'
import { errorsOutsideChains, patternChains } from './structure-pattern-skills'
import { HEAD_COLUMNS } from './structure-tree-columns'
import StructureTreeBranch from './structure-tree-branch'
import StructureTreeKid from './structure-tree-kid'
import StructureTreeNode from './structure-tree-node'

/**
 * One domain on the structure tree with its question types. Only the expanded domain carries each question type
 * on to the skills it needs, their micro-skills and the mistake each points to; the question type that is open
 * has that chain drawn in the brand colour. A closed domain expands on the first click, opens on the next.
 */
export default function StructureDomainRow({
  content,
  domain,
  patterns,
  errors,
  expanded,
  selected,
  onExpand,
  onOpen,
}: {
  content: MasterDataContent
  domain: MdDomain
  /** The domain's question types to show: all of them, or those a search found. */
  patterns: MdPattern[]
  errors: MdErrorCode[]
  expanded: boolean
  selected: Selection | null
  onExpand: () => void
  onOpen: (selection: Selection) => void
}) {
  const isOn = (kind: RecordKind, code: string) => selected?.kind === kind && selected.code === code
  const extraErrors = expanded ? errorsOutsideChains(content, patterns, errors) : errors

  const kids = patterns.map((pattern) => {
    const lit = expanded && isOn('patterns', pattern.code)
    const chains = expanded ? patternChains(content, pattern.code) : []
    return (
      <StructureTreeKid key={pattern.code} lit={lit}>
        <StructureTreeBranch
          level="pattern"
          lit={lit}
          node={
            <StructureTreeNode
              kind="patterns"
              name={pattern.nameVi}
              selected={isOn('patterns', pattern.code)}
              onClick={() => {
                onExpand()
                onOpen({ kind: 'patterns', code: pattern.code })
              }}
            />
          }
        >
          {chains.length > 0 &&
            chains.map((chain, index) => (
              <StructureTreeKid
                key={`${chain.skillCode}-${index}`}
                dashed={chain.supporting}
                trunkLit={lit}
              >
                <StructureTreeBranch
                  level="skill"
                  lit={lit}
                  node={
                    <div className="flex min-w-0 flex-col items-start">
                      <StructureTreeNode
                        kind="skills"
                        name={chain.skill?.nameVi ?? chain.skillCode}
                        tag={chain.supporting ? 'hỗ trợ' : undefined}
                        selected={isOn('skills', chain.skillCode)}
                        onClick={() =>
                          chain.skill && onOpen({ kind: 'skills', code: chain.skillCode })
                        }
                      />
                      {chain.micro && (
                        <StructureTreeNode
                          kind="microSkills"
                          sub
                          name={chain.micro.nameVi}
                          selected={isOn('microSkills', chain.micro.code)}
                          onClick={() =>
                            chain.micro && onOpen({ kind: 'microSkills', code: chain.micro.code })
                          }
                        />
                      )}
                    </div>
                  }
                >
                  {chain.mistake && (
                    <StructureTreeKid trunkLit={lit}>
                      <StructureTreeBranch
                        level="skill"
                        node={
                          <StructureTreeNode
                            kind="errorCodes"
                            name={chain.mistake.nameVi}
                            selected={isOn('errorCodes', chain.mistake.code)}
                            onClick={() =>
                              chain.mistake &&
                              onOpen({ kind: 'errorCodes', code: chain.mistake.code })
                            }
                          />
                        }
                      />
                    </StructureTreeKid>
                  )}
                </StructureTreeBranch>
              </StructureTreeKid>
            ))}
        </StructureTreeBranch>
      </StructureTreeKid>
    )
  })

  return (
    <div className={cn('grid items-start', HEAD_COLUMNS)}>
      <div
        className={cn('col-start-1 row-start-1 min-w-0', expanded ? 'col-span-4' : 'col-span-2')}
      >
        <StructureTreeBranch
          level="domain"
          node={
            <StructureTreeNode
              kind="domains"
              name={domain.nameVi}
              expanded={expanded}
              selected={isOn('domains', domain.code)}
              onClick={() =>
                expanded ? onOpen({ kind: 'domains', code: domain.code }) : onExpand()
              }
            />
          }
        >
          {kids.length > 0 && kids}
        </StructureTreeBranch>
      </div>
      {extraErrors.length > 0 && (
        <div
          className={cn(
            'col-start-4 flex min-w-0 flex-col items-start',
            expanded ? 'row-start-2' : 'row-start-1'
          )}
        >
          {extraErrors.map((error) => (
            <StructureTreeNode
              key={error.code}
              kind="errorCodes"
              name={error.nameVi}
              selected={isOn('errorCodes', error.code)}
              onClick={() => onOpen({ kind: 'errorCodes', code: error.code })}
            />
          ))}
        </div>
      )}
    </div>
  )
}
