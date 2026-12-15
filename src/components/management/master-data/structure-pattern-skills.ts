import type { MasterDataContent } from '../../../services/masterDataService'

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
  return primary ? [{ skillCode: primary, role: 'PRIMARY', microSkillCode: null, weight: null }] : []
}
