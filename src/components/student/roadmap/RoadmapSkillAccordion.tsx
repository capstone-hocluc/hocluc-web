import { useId, useMemo, useState } from 'react'
import { BookOpen, Calculator, FlaskConical, Languages, RotateCcw } from '../../console/icons'
import { ChevronDown } from '../../console/icons'
import Button from '../../ui/Button'
import { toPercentValue } from '../../../lib/roadmapFormat'
import type { RoadmapReviewItem, StudentWeakSkill } from '../../../services/roadmapService'

type SkillRow = {
  id: string
  name: string
  subjectId: string
  subject: string
  percent: number | null
  priority: boolean
  review?: RoadmapReviewItem
}

function subjectIcon(name: string) {
  const normalized = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase()
  if (/toan|dai so|hinh hoc/.test(normalized)) return Calculator
  if (/sinh|hoa|ly|khoa hoc/.test(normalized)) return FlaskConical
  if (/anh|ngoai ngu|tieng/.test(normalized)) return Languages
  return BookOpen
}

export default function RoadmapSkillAccordion({ mode, weakSkills, reviewQueue, onOpenLesson, onOpenQuiz }: {
  mode: 'weak' | 'review'
  weakSkills: StudentWeakSkill[]
  reviewQueue: RoadmapReviewItem[]
  onOpenLesson: (courseId: string, lessonId: string) => void
  onOpenQuiz: (quizId: string) => void
}) {
  const groups = useMemo(() => {
    const rows: SkillRow[] = mode === 'weak'
      ? weakSkills.map(skill => ({
        id: skill.skillCode, name: skill.skillNameVi, subjectId: skill.categoryId ?? skill.categoryName ?? 'unknown',
        subject: skill.categoryName ?? 'Chưa phân môn',
        percent: skill.source === 'SELF_ASSESSMENT' && skill.totalAttempts === 0 ? null : toPercentValue(skill.rawScore),
        priority: skill.rootCause,
      }))
      : reviewQueue.map(item => ({
        id: item.skillCode, name: item.skillNameVi, subjectId: item.categoryId ?? item.categoryName ?? 'unknown',
        subject: item.categoryName ?? 'Chưa phân môn', percent: toPercentValue(item.forgettingRisk),
        priority: false, review: item,
      }))
    const grouped = new Map<string, { id: string; name: string; rows: SkillRow[] }>()
    for (const row of rows) {
      const group = grouped.get(row.subjectId) ?? { id: row.subjectId, name: row.subject, rows: [] }
      group.rows.push(row)
      grouped.set(row.subjectId, group)
    }
    const rank = (a: SkillRow, b: SkillRow) => mode === 'review'
      ? (b.percent ?? 0) - (a.percent ?? 0)
      : (a.percent ?? Infinity) - (b.percent ?? Infinity)
    return [...grouped.values()].map(group => ({ ...group, rows: group.rows.sort(rank) }))
      .sort((a, b) => (mode === 'weak' ? Number(b.rows.some(row => row.priority)) - Number(a.rows.some(row => row.priority)) : 0) || rank(a.rows[0], b.rows[0]))
  }, [mode, weakSkills, reviewQueue])
  const [expanded, setExpanded] = useState(() => new Set(groups[0] ? [groups[0].id] : []))
  const id = useId()
  const toggle = (key: string) => setExpanded(previous => {
    const next = new Set(previous)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    return next
  })
  return <div className="space-y-2.5">
    {groups.map((group, index) => {
      const Icon = subjectIcon(group.name)
      const isOpen = expanded.has(group.id)
      const panelId = `${id}-panel-${index}`
      return <section key={group.id} className="overflow-hidden rounded-xl border border-line-card bg-surface">
        <button type="button" aria-expanded={isOpen} aria-controls={panelId} onClick={() => toggle(group.id)}
          className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-surface-brand focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus-ring">
          <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${mode === 'weak' ? 'bg-[#FFE47E] text-[#684d08]' : 'bg-[#e0f1ff] text-[#287bb9]'}`}><Icon size={19} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-text-heading">{group.name}</span>
            <span className="block text-xs text-text-secondary">{group.rows.length} kỹ năng</span>
          </span>
          <ChevronDown size={18} className={`shrink-0 text-text-secondary transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </button>
        <div id={panelId} aria-hidden={!isOpen} inert={!isOpen} className={`grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
          <div className="min-h-0 overflow-hidden">
            <ul className="divide-y divide-line bg-surface-brand/35 px-3">
              {group.rows.map(row => {
                const item = row.review
                const canReview = item && (item.quizId || (item.courseId && item.lessonId))
                const barColor = mode === 'review' ? '#72b8e8' : row.priority ? '#e99a9f' : '#e8bf49'
                return <li key={row.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5">
                  <span className="min-w-0 flex-1 basis-[150px] break-words text-sm font-medium text-text-heading">{row.name}</span>
                  <div className="flex shrink-0 items-center gap-2">
                    {row.percent === null
                      ? <span className="rounded-full bg-[#e0f1ff] px-2 py-1 text-xs font-semibold text-[#24699c]">Tự đánh giá</span>
                      : <div className="flex items-center gap-2" aria-label={`${mode === 'weak' ? 'Độ chính xác' : 'Nguy cơ quên'}: ${row.percent}%`}>
                        <span className="h-1.5 w-12 overflow-hidden rounded-full bg-line" aria-hidden="true"><span className="block h-full rounded-full" style={{ width: `${row.percent}%`, backgroundColor: barColor }} /></span>
                        <span className="w-9 text-right text-xs font-semibold text-text-heading">{row.percent}%</span>
                      </div>}
                    {canReview && <Button size="sm" shape="pill" appearance="outline" className="h-8 min-h-8 px-2 text-primary-text" onClick={() => {
                      if (item.quizId) onOpenQuiz(item.quizId)
                      else if (item.courseId && item.lessonId) onOpenLesson(item.courseId, item.lessonId)
                    }}><RotateCcw size={14} /> Ôn</Button>}
                  </div>
                </li>
              })}
            </ul>
          </div>
        </div>
      </section>
    })}
  </div>
}
