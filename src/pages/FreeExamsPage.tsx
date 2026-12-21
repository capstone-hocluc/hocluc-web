import { useMemo, useState } from 'react'
import { PublicFooter, PublicHeader } from '../components/landing-page/PublicChrome'
import AppLink from '../components/landing-page/AppLink'
import CourseExamCard from '../components/student/course/CourseExamCard'
import examStyles from '../components/student/course/CourseExams.module.css'
import MascotState from '../components/common/MascotState'
import ResourceState from '../components/student/common/ResourceState'
import Button from '../components/ui/Button'
import DropdownField from '../components/ui/DropdownField'
import Skeleton from '../components/ui/Skeleton'
import { Tabs, TabsList, TabsTrigger } from '../components/ui/Tabs'
import { BookOpen, BookOpenCheck, FileText, ChevronLeft, ChevronRight } from '../components/console/icons'
import { usePageResource } from '../hooks/usePageResource'
import { getFreeExams, competencyPath } from '../services/freeExamService'
import { studentRoutes } from '../lib/studentRoutes'
import { hasCompletedExam } from '../components/student/course/courseExamState'
import styles from './FreeExamsPage.module.css'

type StatusFilter = 'all' | 'todo' | 'done'

export default function FreeExamsPage() {
  const resource = usePageResource(() => getFreeExams(), [])
  const [search, setSearch] = useState('')
  const [course, setCourse] = useState(() => new URLSearchParams(window.location.search).get('courseId') ?? '')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [page, setPage] = useState(1)
  const courses = useMemo(() => [...new Map((resource.data ?? []).filter(exam => exam.courseId)
    .map(exam => [exam.courseId!, exam.courseTitle ?? 'Khóa học'])).entries()], [resource.data])
  const scoped = (resource.data ?? []).filter(exam => (!course || exam.courseId === course)
    && exam.title.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi')))
  const done = scoped.filter(hasCompletedExam).length
  const exams = scoped.filter(exam => status === 'all' || (status === 'done' ? hasCompletedExam(exam) : !hasCompletedExam(exam)))
  const pages = Math.max(1, Math.ceil(exams.length / 6))
  const current = Math.min(page, pages)
  const changeCourse = (id: string) => {
    setCourse(id); setPage(1)
    const query = new URLSearchParams(window.location.search)
    if (id) query.set('courseId', id); else query.delete('courseId')
    window.history.replaceState(window.history.state, '', `/free-exams${query.size ? `?${query}` : ''}`)
  }
  const openQuiz = (id: string) => window.dispatchEvent(new CustomEvent('hl-navigate', {
    detail: { path: `${studentRoutes.quiz(id)}?from=free-exams` },
  }))

  return <><PublicHeader /><main className={styles.page}>
    <div className={styles.container}>
      <header className={styles.heading}>
        <div className={styles.decoration} aria-hidden="true"><BookOpen size={58} /><FileText size={50} /><BookOpenCheck size={60} /></div>
        <span className={styles.eyebrow}><FileText size={16} /> Luyện đề miễn phí</span>
        <h1>Đề thi thử miễn phí</h1>
        <p>Chọn đề để thử sức và theo dõi kết quả của bạn. Không cần mua khóa học.</p>
      </header>
      <section className={styles.catalog} aria-label="Danh sách đề thi thử miễn phí">
        <div className={styles.filters}>
          <label>Tìm kiếm đề thi<input type="search" value={search} placeholder="Nhập tên đề thi…" onChange={event => { setSearch(event.target.value); setPage(1) }} /></label>
          <div className={styles.filterField}><span>Khóa học</span><DropdownField ariaLabel="Khóa học" value={course}
            onChange={value => changeCourse(value ?? '')} isSearchable options={[
              { id: '', label: 'Tất cả khóa học' },
              ...(course && !courses.some(([id]) => id === course) ? [{ id: course, label: 'Khóa đang chọn' }] : []),
              ...courses.map(([id, label]) => ({ id, label })),
            ]} /></div>
        </div>
        {resource.status !== 'ready' && <div className={resource.status === 'loading' ? undefined : styles.state}><ResourceState imageSrc="/mascot/03.png" status={resource.status} errorMessage={resource.errorMessage} onRetry={resource.reload}
          loading={<div className={examStyles.grid}><Skeleton className="h-56" /><Skeleton className="h-56" /><Skeleton className="h-56" /></div>}
          error={{ title: 'Chưa tải được đề thi miễn phí' }} /></div>}
        {resource.status === 'ready' && <>
          <div className={examStyles.toolbar}>
            <Tabs value={status} onValueChange={value => { setStatus(value as StatusFilter); setPage(1) }}>
              <TabsList data-pill-tabs="" className={examStyles.filters} aria-label="Lọc đề thi">
                <TabsTrigger value="all">Tất cả <span>{scoped.length}</span></TabsTrigger>
                <TabsTrigger value="todo">Chưa làm <span>{scoped.length - done}</span></TabsTrigger>
                <TabsTrigger value="done">Đã làm <span>{done}</span></TabsTrigger>
              </TabsList>
            </Tabs>
            <p className={styles.count} aria-live="polite">{exams.length} đề thi · Mới nhất trước</p>
          </div>
          {exams.length ? <div className={examStyles.grid} role="list" aria-label="Đề thi miễn phí">
            {exams.slice((current - 1) * 6, current * 6).map(exam => <CourseExamCard key={exam.id} exam={exam}
              contextLabel={['Miễn phí', exam.courseTitle].filter(Boolean).join(' · ')} onOpenQuiz={openQuiz}
              footerExtra={exam.bestPercentage != null && exam.courseId
                ? <AppLink href={competencyPath(exam.courseId)} className={styles.analysis}>Xem đánh giá năng lực</AppLink> : undefined} />)}
          </div> : <div className={styles.state}><MascotState imageSrc="/mascot/03.png" title="Chưa có đề thi phù hợp" message="Thử đổi bộ lọc hoặc quay lại sau để xem đề mới." /></div>}
          {pages > 1 && <nav aria-label="Phân trang đề thi" className={examStyles.pagination}>
            <span>Trang {current}/{pages}</span>
            <Button appearance="outline" size="icon" disabled={current === 1} onClick={() => setPage(current - 1)} aria-label="Trang trước"><ChevronLeft size={18} /></Button>
            <Button appearance="outline" size="icon" disabled={current === pages} onClick={() => setPage(current + 1)} aria-label="Trang sau"><ChevronRight size={18} /></Button>
          </nav>}
        </>}
      </section>
    </div>
  </main><PublicFooter /></>
}
