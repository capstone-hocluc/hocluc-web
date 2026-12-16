import { ArrowRight } from '../../console/icons'
import Button from '../../ui/Button'
import Card, { CardTitle } from '../../ui/Card'
import Notice from '../../ui/Notice'
import StatusBadge from '../../ui/StatusBadge'
import SkillMasterySummarySkeleton from './SkillMasterySummarySkeleton'
import { useMySkillMastery } from '../../../hooks/useStudentRoadmap'
import { formatPercent, formatWeaknessSource } from '../../../lib/roadmapFormat'

interface SkillMasterySummaryCardProps {
  onOpenRoadmap: () => void
  embedded?: boolean
}

export default function SkillMasterySummaryCard({ onOpenRoadmap, embedded = false }: SkillMasterySummaryCardProps) {
  const { data, status, errorMessage, reload } = useMySkillMastery()
  const topWeakSkills = (data?.weakSkills ?? []).slice(0, 3)

  if (status === 'ready' && data && data.totalAssessedSkills === 0 &&
    data.masteredCount === 0 && data.developingCount === 0 && data.weakCount === 0 &&
    data.insufficientCount === 0 && topWeakSkills.length === 0) return null

  return (
    <Card as="section" aria-label="Mức độ nắm vững kỹ năng" padding={embedded ? 'none' : 'lg'} className={embedded ? 'min-w-0 space-y-4 border-0 border-t border-line bg-transparent pt-4' : 'min-w-0 space-y-4 rounded-3xl p-5 max-[640px]:p-4'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle className="mb-0 text-lg font-bold">Mức độ nắm vững kỹ năng</CardTitle>
        <Button
          size="sm"
          appearance="outline"
          className="border-primary-text text-primary-text"
          onClick={onOpenRoadmap}
        >
          Xem lộ trình học
          <ArrowRight size={16} />
        </Button>
      </div>

      {status === 'loading' && <SkillMasterySummarySkeleton />}

      {status === 'error' && (
        <Notice tone="danger">
          <span>{errorMessage || 'Không thể tải mức độ nắm vững kỹ năng.'}</span>
          <Button size="sm" appearance="outline" onClick={reload}>
            Thử lại
          </Button>
        </Notice>
      )}

      {status === 'ready' && data && (
        <>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Đã vững', value: data.masteredCount },
              { label: 'Đang cải thiện', value: data.developingCount },
              { label: 'Cần củng cố', value: data.weakCount },
              { label: 'Chưa đủ dữ liệu', value: data.insufficientCount },
            ].map((tile) => (
              <div key={tile.label} className="flex items-center justify-between gap-2 rounded-2xl bg-surface-brand px-3 py-2">
                <p className="text-sm text-text-secondary">{tile.label}</p>
                <strong className="text-base text-primary-text">{tile.value}</strong>
              </div>
            ))}
          </div>

          {data.totalAssessedSkills === 0 && topWeakSkills.length === 0 ? (
            <Notice tone="info">Chưa có dữ liệu kỹ năng từ bài thi đã chấm.</Notice>
          ) : topWeakSkills.length > 0 ? (
            <ul className="divide-y divide-line rounded-2xl border border-line-card px-3" aria-label="Kỹ năng cần củng cố hàng đầu">
              {topWeakSkills.map((skill) => (
                <li
                  key={skill.skillCode}
                  className="flex min-w-0 items-center justify-between gap-3 py-2"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    <strong className="text-sm font-semibold break-words text-text-heading">
                      {skill.skillNameVi}
                    </strong>
                    {skill.categoryName && <span className="text-xs text-text-secondary">{skill.categoryName}</span>}
                  </div>
                    <StatusBadge tone="danger" size="sm" className="shrink-0">
                      {skill.source === 'SELF_ASSESSMENT' && skill.totalAttempts === 0
                        ? formatWeaknessSource(skill.source)
                        : formatPercent(skill.rawScore)}
                    </StatusBadge>
                </li>
              ))}
            </ul>
          ) : (
            <Notice tone="info">Chưa phát hiện kỹ năng cần củng cố.</Notice>
          )}
        </>
      )}
    </Card>
  )
}
