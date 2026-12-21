import type {
  MasterDataContent,
  MdErrorCode,
  MdMicroSkill,
  MdPattern,
  MdSkill,
} from '../../../services/masterDataService'

export interface PatternSkill {
  skillCode: string
  role: 'PRIMARY' | 'SUPPORTING'
  /** The micro-skill and weight a mapping names; absent where only the primary skill is known. */
  microSkillCode: string | null
  weight: number | null
}

/** The skills a question type needs, primary first; only its primary skill where mappings are not loaded. */
export function patternSkills(content: MasterDataContent, code: string): PatternSkill[] {
  const rows = content.mappings.filter((m) => m.patternCode === code)
  if (rows.length)
    return [...rows]
      .sort((a, b) => Number(a.role === 'SUPPORTING') - Number(b.role === 'SUPPORTING'))
      .map((m) => ({
        skillCode: m.skillCode,
        role: m.role === 'SUPPORTING' ? 'SUPPORTING' : 'PRIMARY',
        microSkillCode: m.microSkillCode,
        weight: m.weight,
      }))
  const primary = content.patterns.find((p) => p.code === code)?.primarySkillCode
  return primary
    ? [{ skillCode: primary, role: 'PRIMARY', microSkillCode: null, weight: null }]
    : []
}

/** One line of what a question type leads to: a skill it needs, the micro-skill named, and that one's usual mistake. */
export interface PatternChain {
  skillCode: string
  /** Null when the label set names a skill it does not hold. */
  skill: MdSkill | null
  supporting: boolean
  micro: MdMicroSkill | null
  mistake: MdErrorCode | null
}

/** Every mistake that applies to a domain, including those no micro-skill points to. */
export function domainErrors(content: MasterDataContent, code: string): MdErrorCode[] {
  return content.errorCodes.filter((error) => error.allDomains || error.domainCodes.includes(code))
}

/** Applicable mistakes still to show below the visible question types' chains. */
export function errorsOutsideChains(
  content: MasterDataContent,
  patterns: MdPattern[],
  errors: MdErrorCode[]
): MdErrorCode[] {
  const chained = new Set(
    patterns.flatMap((pattern) =>
      patternChains(content, pattern.code).flatMap((chain) =>
        chain.mistake ? [chain.mistake.code] : []
      )
    )
  )
  return errors.filter((error) => !chained.has(error.code))
}

/** What a search can find a question type by: its own name and code, and every record on its chains. */
export function patternSearchText(content: MasterDataContent, pattern: MdPattern): string {
  const chains = patternChains(content, pattern.code).flatMap((chain) => [
    chain.skillCode,
    chain.skill?.nameVi,
    chain.micro?.code,
    chain.micro?.nameVi,
    chain.mistake?.code,
    chain.mistake?.nameVi,
  ])
  return [pattern.code, pattern.nameVi, ...chains].filter(Boolean).join(' ')
}

/** The skills a question type needs, each carried on to its micro-skill and the mistake that micro-skill points to. */
export function patternChains(content: MasterDataContent, code: string): PatternChain[] {
  return patternSkills(content, code).map((link) => {
    const micro = link.microSkillCode
      ? (content.microSkills.find((m) => m.code === link.microSkillCode) ?? null)
      : null
    const mistakeCode = micro?.defaultErrorCode
    return {
      skillCode: link.skillCode,
      skill: content.skills.find((s) => s.code === link.skillCode) ?? null,
      supporting: link.role === 'SUPPORTING',
      micro,
      mistake: mistakeCode
        ? (content.errorCodes.find((e) => e.code === mistakeCode) ?? null)
        : null,
    }
  })
}
