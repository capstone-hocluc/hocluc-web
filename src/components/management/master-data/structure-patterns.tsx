import type { MasterDataContent, MdPattern } from '../../../services/masterDataService'
import { BANDS, MAPPING_ROLE_LABELS, NONE, STIMULUS_KINDS } from './master-data-labels'
import { Detail, RecordLink, RecordTitle, Section, type Open } from './structure-parts'
import { patternSkills } from './structure-pattern-skills'

function difficulty(pattern: MdPattern) {
  const band = BANDS.find(
    (b) => b.id !== NONE && b.min === (pattern.difficultyMin ?? null) && b.max === (pattern.difficultyMax ?? null)
  )
  return band?.label ?? pattern.difficultyBand
}

const stimulus = (pattern: MdPattern) =>
  pattern.stimulusKind ? STIMULUS_KINDS.find((kind) => kind.id === `KIND_${pattern.stimulusKind}`)?.label : undefined

/** A domain's question types: the sample prompt, the passage it comes with, its difficulty and the skills it needs. */
export default function StructurePatterns({
  content,
  patterns,
  onOpen,
}: {
  content: MasterDataContent
  patterns: MdPattern[]
  onOpen: Open
}) {
  return (
    <Section kind="patterns" count={patterns.length} empty="Chưa có dạng câu.">
      {patterns.map((pattern) => {
        const skills = patternSkills(content, pattern.code)
        return (
          <li key={pattern.code} className="py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <RecordTitle kind="patterns" code={pattern.code} name={pattern.nameVi} onOpen={onOpen} />
              <span className="text-xs text-text-tertiary">{difficulty(pattern)}</span>
            </div>
            <Detail label="Câu hỏi mẫu">{pattern.canonicalPrompt}</Detail>
            <Detail label="Ngữ liệu">{stimulus(pattern)}</Detail>
            {skills.length ? (
              <ul className="mt-1 flex flex-col gap-0.5" aria-label={`Kỹ năng cần cho ${pattern.nameVi}`}>
                {skills.map((skill) => (
                  <li
                    key={`${skill.skillCode}-${skill.microSkillCode}-${skill.role}`}
                    className="flex flex-wrap gap-x-1.5 text-sm leading-6 break-words text-text-secondary"
                  >
                    <span>
                      <span className={skill.role === 'PRIMARY' ? 'font-medium text-brand-500' : 'text-text-tertiary'}>
                        {MAPPING_ROLE_LABELS[skill.role]}
                      </span>
                      {' · '}
                      <RecordLink
                        kind="skills"
                        code={skill.skillCode}
                        name={content.skills.find((s) => s.code === skill.skillCode)?.nameVi}
                        onOpen={onOpen}
                      />
                    </span>
                    {/* The micro-skill and its weight move to the next line together, arrow first. */}
                    {(skill.microSkillCode || skill.weight !== null) && (
                      <span>
                        {skill.microSkillCode && (
                          <>
                            <span aria-hidden>› </span>
                            <RecordLink
                              kind="microSkills"
                              code={skill.microSkillCode}
                              name={content.microSkills.find((m) => m.code === skill.microSkillCode)?.nameVi}
                              onOpen={onOpen}
                            />
                          </>
                        )}
                        {skill.weight !== null && (
                          <span className="text-text-tertiary tabular-nums"> · trọng số {skill.weight}</span>
                        )}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-text-tertiary">Chưa thêm kỹ năng.</p>
            )}
          </li>
        )
      })}
    </Section>
  )
}
