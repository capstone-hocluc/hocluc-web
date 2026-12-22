import { useState } from 'react'
import { ChevronLeft, ChevronRight } from '../../console/icons'
import MascotState from '../../common/MascotState'
import Button from '../../ui/Button'
import { useCurrentUser } from '../../../hooks/useCurrentUser'
import { useLearningProfileDialog } from '../../../hooks/useLearningProfileDialog'
import { usePageResource } from '../../../hooks/usePageResource'
import { getSuggestedCourses, type Course } from '../../../services/courseService'
import { formatExamLabel } from '../../../lib/courseFormat'
import { matchesSearch } from '../../../lib/search'
import SuggestedCourseCard from './SuggestedCourseCard'
import SuggestedCoursesSkeleton from './SuggestedCoursesSkeleton'
import styles from './SuggestedCourses.module.css'

export default function SuggestedCourses({ onOpen, query = '', compact = false, embedded = false, cart }: {
  onOpen: (course: Course) => void; query?: string; compact?: boolean; embedded?: boolean
  /** Lets each course not bought yet go straight into the cart. */
  cart?: { adding: string | null; onAdd: (course: Course) => void }
}) {
  const { profile, status: profileStatus, loadCurrentUser } = useCurrentUser()
  const editGoals = useLearningProfileDialog()
  const saved = profile?.studentProfile
  const targetExam = saved?.targetExam
  const targetYear = saved?.targetExamYear
  const resource = usePageResource(
    async () => targetExam ? (await getSuggestedCourses()).data ?? [] : [],
    [
      targetExam,
      targetYear,
      saved?.targetScore,
      saved?.targetUniversityId,
      saved?.targetMajorId,
      saved?.targetUniversity,
      saved?.targetMajor,
    ],
    { forbidden: false, notFound: false }
  )
  const [page, setPage] = useState(1)
  const courses = (resource.data ?? []).filter(course => matchesSearch(query, course.title))
  const pages = Math.max(1, Math.ceil(courses.length / 6))
  const current = Math.min(page, pages)
  const className = [styles.section, compact && styles.compact, embedded && styles.embedded].filter(Boolean).join(' ')

  return <section className={className} aria-label="Khóa học đề xuất cho bạn">
    {!embedded && <div className={styles.heading}><p>Đề xuất khóa học phù hợp với kỳ thi mục tiêu và năm thi trong hồ sơ của bạn.</p>
      {targetExam && <span className={styles.goal}>{formatExamLabel(targetExam)}{targetYear ? ` · ${targetYear}` : ''}</span>}
    </div>}
    {profileStatus === 'error' ? (embedded ? null : <MascotState imageSrc="/mascot/03.png" title="Chưa tải được mục tiêu học tập" actionLabel="Thử lại" onAction={() => void loadCurrentUser().catch(() => {})} />)
      : !profile || resource.status === 'loading' ? <SuggestedCoursesSkeleton />
      : !targetExam ? (embedded ? null : <MascotState imageSrc="/mascot/03.png" title="Thêm mục tiêu để nhận đề xuất" message="Chọn kỳ thi và năm thi để tìm khóa học phù hợp với bạn." actionLabel="Cập nhật mục tiêu" onAction={editGoals} />)
      : resource.status === 'error' ? <MascotState imageSrc="/mascot/03.png" title="Chưa tải được khóa học đề xuất" message={resource.errorMessage} actionLabel="Thử lại" onAction={resource.reload} />
      : courses.length === 0 ? <MascotState imageSrc="/mascot/03.png" title={query ? 'Không tìm thấy khóa học' : 'Chưa có khóa học phù hợp'} message={query ? 'Thử thay đổi từ khóa tìm kiếm.' : 'Bạn có thể cập nhật mục tiêu hoặc quay lại khi có khóa học mới.'} />
      : <>
        <div className={styles.grid}>{courses.slice((current - 1) * 6, current * 6).map(course => (
          <SuggestedCourseCard key={course.id} course={course} compact={compact} onOpen={onOpen} cart={cart} />
        ))}</div>
        {pages > 1 && <nav className={styles.pagination} aria-label="Phân trang khóa học đề xuất"><span>Trang {current}/{pages}</span><Button appearance="outline" size="sm" aria-label="Trang đề xuất trước" disabled={current === 1} onClick={() => setPage(current - 1)}><ChevronLeft size={18} /></Button><Button appearance="outline" size="sm" aria-label="Trang đề xuất tiếp theo" disabled={current === pages} onClick={() => setPage(current + 1)}><ChevronRight size={18} /></Button></nav>}
      </>}
  </section>
}
