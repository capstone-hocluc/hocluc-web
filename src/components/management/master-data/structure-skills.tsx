import type { MasterDataContent, MdSkill } from '../../../services/masterDataService'
import { errorCodePresentation } from './error-code-presentation'
import { Detail, RecordLink, RecordTitle, Section, type Open } from './structure-parts'

/** A domain's skills: what each one is, then its micro-skills with the mistake each points to. */
export default function StructureSkills({
  content,
  skills,
  onOpen,
}: {
  content: MasterDataContent
  skills: MdSkill[]
  onOpen: Open
}) {
  return (
    <Section kind="skills" count={skills.length} empty="Chưa có kỹ năng.">
      {skills.map((skill) => {
        const microSkills = content.microSkills.filter((m) => m.skillCode === skill.code)
        return (
          <li key={skill.code} className="py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <RecordTitle kind="skills" code={skill.code} name={skill.nameVi} onOpen={onOpen} />
              <span className="text-xs text-text-tertiary">{skill.level}</span>
            </div>
            {skill.description && (
              <p className="text-sm leading-6 break-words text-text-secondary">{skill.description}</p>
            )}
            {microSkills.length ? (
              <ul
                className="mt-2 flex flex-col gap-2 border-l border-card-border pl-3"
                aria-label={`Micro-skill của ${skill.nameVi}`}
              >
                {microSkills.map((micro) => {
                  const error = content.errorCodes.find((e) => e.code === micro.defaultErrorCode)
                  return (
                    <li key={micro.code}>
                      <RecordTitle
                        kind="microSkills"
                        code={micro.code}
                        name={micro.nameVi}
                        onOpen={onOpen}
                        strong={false}
                      />
                      {micro.description && (
                        <p className="text-sm leading-6 break-words text-text-secondary">{micro.description}</p>
                      )}
                      <Detail label="Lỗi mặc định">
                        {micro.defaultErrorCode && (
                          <RecordLink
                            kind="errorCodes"
                            code={micro.defaultErrorCode}
                            name={error && errorCodePresentation(error).name}
                            onOpen={onOpen}
                          />
                        )}
                      </Detail>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-text-tertiary">Chưa có micro-skill.</p>
            )}
          </li>
        )
      })}
    </Section>
  )
}
