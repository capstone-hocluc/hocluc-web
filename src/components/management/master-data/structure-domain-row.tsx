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
import StructureSkillChain from './structure-skill-chain'
import StructureTreeBranch from './structure-tree-branch'
import StructureTreeKid from './structure-tree-kid'
import StructureTreeNode from './structure-tree-node'

/**
 * One domain on the structure tree with its question types, each carried on to the skills it needs, the micro-skill
 * under each skill and the mistake that micro-skill points to. The question type that is open has its chains drawn
 * in the brand colour. A click on any record opens it.
 */
export default function StructureDomainRow({
  content,
  domain,
  patterns,
  errors,
  selected,
  onOpen,
}: {
  content: MasterDataContent
  domain: MdDomain
  /** The domain's question types to show: all of them, or those a search found. */
  patterns: MdPattern[]
  errors: MdErrorCode[]
  selected: Selection | null
  onOpen: (selection: Selection) => void
}) {
  const isOn = (kind: RecordKind, code: string) => selected?.kind === kind && selected.code === code
  const extraErrors = errorsOutsideChains(content, patterns, errors)

  const kids = patterns.map((pattern) => {
    const lit = isOn('patterns', pattern.code)
    const chains = patternChains(content, pattern.code)
    return (
      <StructureTreeKid key={pattern.code} lit={lit}>
        <StructureTreeBranch
          level="pattern"
          lit={lit}
          node={
            <StructureTreeNode
              kind="patterns"
              name={pattern.nameVi}
              selected={lit}
              onClick={() => onOpen({ kind: 'patterns', code: pattern.code })}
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
                <StructureSkillChain chain={chain} lit={lit} isOn={isOn} onOpen={onOpen} />
              </StructureTreeKid>
            ))}
        </StructureTreeBranch>
      </StructureTreeKid>
    )
  })

  return (
    <div className={cn('grid items-start', HEAD_COLUMNS)}>
      <div className="col-span-4 col-start-1 row-start-1 min-w-0">
        <StructureTreeBranch
          level="domain"
          node={
            <StructureTreeNode
              kind="domains"
              name={domain.nameVi}
              selected={isOn('domains', domain.code)}
              onClick={() => onOpen({ kind: 'domains', code: domain.code })}
            />
          }
        >
          {kids.length > 0 && kids}
        </StructureTreeBranch>
      </div>
      {extraErrors.length > 0 && (
        <div className="col-start-4 row-start-2 flex min-w-0 flex-col items-start">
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
