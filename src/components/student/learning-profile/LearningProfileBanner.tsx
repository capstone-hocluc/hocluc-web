import { Pencil } from '../../console/icons'
import Button from '../../ui/Button'
import Card from '../../ui/Card'
import { formatTargetExam } from '../../../lib/courseFormat'
import { getUserDisplayName } from '../../../lib/userDisplay'
import { useLearningProfileDialog } from '../../../hooks/useLearningProfileDialog'
import type { CurrentUserStatus } from '../../../hooks/useCurrentUser'
import type { UserProfile } from '../../../services/userService'
import styles from './LearningProfileBanner.module.css'

interface Props {
  profile: UserProfile | null
  status: CurrentUserStatus
  onRetry: () => void
}

/** The greeting and everything the student set as a goal, edited through the goals dialog. */
export default function LearningProfileBanner({ profile, status, onRetry }: Props) {
  const openGoals = useLearningProfileDialog()
  const saved = profile?.studentProfile
  const empty = profile ? 'Chưa xác định' : 'Đang tải…'
  const goals = [
    ['Kỳ thi', formatTargetExam(saved?.targetExam, saved?.targetExamYear) || empty],
    ['Điểm mục tiêu', saved?.targetScore == null ? empty : `${saved.targetScore} / 1200`],
    ['Trường đại học', saved?.targetUniversity || empty],
    ['Ngành học', saved?.targetMajor || empty],
  ]
  const subjects = saved?.subjectAssessments ?? []
  const name = getUserDisplayName(profile) || 'bạn'
  return <Card as="section" className={`${styles.banner} p-5 max-[640px]:p-4`}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-1 items-start gap-4 max-[640px]:basis-full max-[640px]:gap-3">
        <div className={styles.ribbon}>
          <img src="/mascot/01.png" width="56" height="56" alt="Linh vật HOCLUC" className="size-14 object-contain max-[640px]:size-12" />
        </div>
        <div className="min-w-0 pt-1">
          <h2 className={`${styles.greeting} text-[28px] leading-tight font-bold break-words max-[640px]:text-2xl`}>Xin chào, {name}</h2>
          <p className="mt-1 text-sm leading-relaxed text-text-heading">Mỗi bài học là một bước tiến gần hơn tới mục tiêu của bạn.</p>
        </div>
      </div>
      <Button appearance="outline" shape="pill" disabled={!profile} className={`${styles.editButton} ml-auto`} onClick={openGoals}><Pencil size={16} />Chỉnh sửa mục tiêu</Button>
    </div>
    <section className="mt-4 min-w-0 rounded-3xl bg-surface p-4" aria-labelledby="profile-goal-heading">
      <h3 id="profile-goal-heading" className="mb-2 text-base font-bold text-text-heading">Mục tiêu học tập của bạn</h3>
      {!profile && status === 'error'
        ? <Button size="sm" appearance="outline" onClick={onRetry}>Thử tải lại hồ sơ</Button>
        : <>
          <dl className={styles.metrics}>
            {goals.map(([label, value]) => <div key={label} className={styles.metric}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-sm font-semibold text-text-heading">Môn tự đánh giá</span>
            {subjects.length
              ? subjects.map((item) => <span key={item.categoryId} className={`rounded-full border-2 bg-surface px-2.5 py-0.5 text-sm text-text-heading ${item.level === 'STRONG' ? 'border-[#a7dfb5]' : 'border-[#f8dc91]'}`}>
                  {item.categoryName || 'Môn học đã chọn'} · {item.level === 'STRONG' ? 'Tự tin' : 'Cần cải thiện'}
                </span>)
              : <span className="text-sm text-text-body">{profile ? 'Chưa tự đánh giá' : 'Đang tải…'}</span>}
          </div>
        </>}
    </section>
  </Card>
}
