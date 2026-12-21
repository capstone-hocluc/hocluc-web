import { cn } from '../../../lib/cn'
import type { RecordKind, Selection } from './master-data-tables'
import type { PatternChain } from './structure-pattern-skills'
import StructureTreeBranch from './structure-tree-branch'
import StructureTreeKid from './structure-tree-kid'
import StructureTreeNode from './structure-tree-node'

/**
 * A skill a question type needs, with the micro-skill the mapping names hanging under it on an elbow. The line on
 * to the usual mistake leaves from that micro-skill, because the mistake is the micro-skill's.
 */
export default function StructureSkillChain({
  chain,
  lit,
  isOn,
  onOpen,
}: {
  chain: PatternChain
  /** The chain's lines in the brand colour: its question type is the one opened. */
  lit: boolean
  isOn: (kind: RecordKind, code: string) => boolean
  onOpen: (selection: Selection) => void
}) {
  const { micro, mistake } = chain
  const line = lit ? 'border-brand-500' : 'border-card-border'
  return (
    <div className="min-w-0">
      <div className="flex max-w-[var(--tree-skill)] min-w-0">
        <StructureTreeNode
          kind="skills"
          name={chain.skill?.nameVi ?? chain.skillCode}
          tag={chain.supporting ? 'hỗ trợ' : undefined}
          selected={isOn('skills', chain.skillCode)}
          onClick={() => chain.skill && onOpen({ kind: 'skills', code: chain.skillCode })}
        />
      </div>
      {micro && (
        <div className="relative pl-3">
          {/* The elbow: down from the skill's box, then across to the middle of the micro-skill's first line. */}
          <span aria-hidden className={cn('absolute -top-1 left-[5px] h-[22px] border-l', line)} />
          <span aria-hidden className={cn('absolute top-[18px] left-[5px] w-[7px] border-t', line)} />
          <StructureTreeBranch
            level="micro"
            lit={lit}
            node={
              <div className="min-w-0 pt-1">
                <StructureTreeNode
                  kind="microSkills"
                  sub
                  name={micro.nameVi}
                  selected={isOn('microSkills', micro.code)}
                  onClick={() => onOpen({ kind: 'microSkills', code: micro.code })}
                />
              </div>
            }
          >
            {mistake && (
              <StructureTreeKid trunkLit={lit}>
                <StructureTreeBranch
                  level="skill"
                  node={
                    <StructureTreeNode
                      kind="errorCodes"
                      name={mistake.nameVi}
                      selected={isOn('errorCodes', mistake.code)}
                      onClick={() => onOpen({ kind: 'errorCodes', code: mistake.code })}
                    />
                  }
                />
              </StructureTreeKid>
            )}
          </StructureTreeBranch>
        </div>
      )}
    </div>
  )
}
