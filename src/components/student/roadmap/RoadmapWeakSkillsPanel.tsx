import { formatPercent, formatWeaknessSource } from '../../../lib/roadmapFormat'
import type { StudentWeakSkill } from '../../../services/roadmapService'

export default function RoadmapWeakSkillsPanel({ weakSkills }: { weakSkills: StudentWeakSkill[] }) {
  return <ul className="divide-y divide-line">
    {weakSkills.map(skill => {
      const prerequisites = [...skill.weakPrerequisiteCodes, ...skill.unassessedPrerequisiteCodes]
      const score = skill.source === 'SELF_ASSESSMENT' && skill.totalAttempts === 0
        ? formatWeaknessSource(skill.source) : formatPercent(skill.rawScore)
      return <li key={skill.skillCode} className="space-y-1 py-3 first:pt-1 last:pb-1">
        <div className="flex items-start justify-between gap-3">
          <strong className="text-sm text-text-heading">{skill.skillNameVi}</strong>
          <span className="shrink-0 rounded-full bg-[#FFE47E] px-2.5 py-1 text-xs font-semibold text-[#684d08]">{score}</span>
        </div>
        {skill.categoryName && <p className="text-xs text-text-secondary">{skill.categoryName}</p>}
        {skill.rootCause && <p className="text-xs text-text-secondary">Kỹ năng nền tảng{skill.blocksSkillCodes.length > 0 ? ` · Liên quan ${skill.blocksSkillCodes.length} kỹ năng` : ''}</p>}
        {skill.source === 'SELF_ASSESSMENT' && skill.totalAttempts > 0 && <p className="text-xs text-text-secondary">{formatWeaknessSource(skill.source)}</p>}
        {prerequisites.length > 0 && <p className="text-xs text-text-secondary">Kỹ năng nền: {prerequisites.join(', ')}</p>}
        {skill.reason && <p className="text-xs text-text-secondary">{skill.reason}</p>}
      </li>
    })}
  </ul>
}
