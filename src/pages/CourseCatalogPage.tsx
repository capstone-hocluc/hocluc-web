import { useMemo, useState } from 'react'
import RoadmapCompare from '../components/course-catalog/RoadmapCompare'
import CatalogCourseCarousel from '../components/course-catalog/CatalogCourseCarousel'
import AuthLink from '../components/landing-page/AuthLink'
import Icon from '../components/landing-page/Icon'
import LandingCourseCard, { CourseGridSkeleton } from '../components/landing-page/LandingCourseCard'
import { parseCourseDate } from '../components/landing-page/landing-course-format'
import { PublicFooter, PublicHeader } from '../components/landing-page/PublicChrome'
import { useMainCourses } from '../components/landing-page/use-main-courses'
import { useCourseDetails } from '../components/landing-page/use-course-catalog'
import SubjectCourseCard from '../components/landing-page/SubjectCourseCard'
import { groupSubjectCourses } from '../components/landing-page/course-subjects'
import { getCourseDetail } from '../services/courseService'
import { usePageResource } from '../hooks/usePageResource'
import { matchesSearch } from '../lib/search'
import DropdownField from '../components/ui/DropdownField'
import { landingHero } from '../data/landing-content'
import '../styles/landing/landing-page.css'
import styles from './CourseCatalogPage.module.css'
// Public catalog: roadmaps and the individual courses exposed in their details.
function CourseCatalogPage() {
  const { courses, status, retry } = useMainCourses()
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const roadmapDetails = usePageResource(async () => {
    if (status !== 'ready') return { source: null, details: [], failed: 0 }
    const results = await Promise.allSettled(courses.map(async course => {
      const response = await getCourseDetail(course.id)
      if (!response.data) throw new Error('Thiếu chi tiết khóa học')
      return response.data
    }))
    return {
      source: courses,
      details: results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []),
      failed: results.filter(result => result.status === 'rejected').length,
    }
  }, [courses, status])
  const detailsCurrent = roadmapDetails.data?.source === courses
  const groups = useMemo(() => groupSubjectCourses(detailsCurrent ? roadmapDetails.data?.details ?? [] : []), [detailsCurrent, roadmapDetails.data])
  const mainIds = useMemo(() => new Set(courses.map(course => course.id)), [courses])
  const visibleGroups = groups.map(group => ({ ...group, courses: group.courses.filter(course =>
    !mainIds.has(course.id) && matchesSearch(search, course.title, course.description, group.subject.label)
  ) })).filter(group => group.courses.length && (filter === 'all' || filter === group.subject.key))
  const { details: courseDetails } = useCourseDetails(visibleGroups.flatMap(group => group.courses.map(course => course.id)))
  const sorted = useMemo(
    () =>
      [...courses].sort(
        (a, b) =>
          (parseCourseDate(a.startDate)?.getTime() ?? Infinity) -
          (parseCourseDate(b.startDate)?.getTime() ?? Infinity)
      ),
    [courses]
  )

  return (
    <>
      <PublicHeader />
      <div className={`landing-page catalog-page ${styles.page}`}>
        <main id="main">
          <section className="section catalog-intro" aria-labelledby="catalog-title">
            <div className="container">
              <header className={styles.banner}>
                <div>
                  <h1 id="catalog-title">
                    Khám phá khóa học<br />
                    <span className="accent">Chọn lộ trình hợp với bạn</span>
                  </h1>
                  <p>Mỗi lộ trình gồm đủ 4 phần của bài thi ĐGNL, khác nhau ở thời gian ôn và nhịp học.</p>
                </div>
              </header>
              <div className={styles.controls}>
                <label className="grid min-w-0 flex-1 gap-2 text-sm font-semibold">Tìm khóa học<input className="rounded-xl border border-(--line) bg-white px-3 py-2 font-normal" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Nhập tên khóa học…" /></label>
                <div className={styles.filterField}>
                  <span>Nhóm khóa học</span>
                  <DropdownField ariaLabel="Nhóm khóa học" value={filter} onChange={value => setFilter(value ?? 'all')}
                    mobileTouchTargets
                    triggerClassName="h-11 rounded-xl border-line-card bg-white px-3 text-base text-text-heading"
                    contentClassName="rounded-xl border-line-card shadow-lg"
                    optionClassName="min-h-9 rounded-lg px-3 aria-selected:bg-primary-soft"
                    options={[
                      { id: 'all', label: 'Tất cả khóa học' },
                      { id: 'roadmaps', label: 'Lộ trình trọn gói' },
                      ...groups.map(group => ({ id: group.subject.key, label: group.subject.label })),
                    ]} />
                </div>
              </div>
              <div aria-busy={status === 'loading'}>
                {status === 'loading' && <CourseGridSkeleton />}
                {status === 'error' && (
                  <div className="course-empty" role="status">
                    <Icon name="book-open" />
                    <div>
                      <h3>Chưa tải được khóa học</h3>
                      <p>Kiểm tra kết nối rồi thử lại.</p>
                    </div>
                    <button className="btn btn-secondary" type="button" onClick={retry}>
                      Thử lại <Icon name="rotate-ccw" />
                    </button>
                  </div>
                )}
                {status === 'ready' && sorted.length === 0 && (
                  <div className="course-empty" role="status">
                    <Icon name="book-open" />
                    <div>
                      <h3>Khóa học đang được cập nhật</h3>
                    </div>
                  </div>
                )}
                {status === 'ready' && (filter === 'all' || filter === 'roadmaps') && sorted.filter(course => matchesSearch(search, course.title, course.description)).length > 0 && (
                  <CatalogCourseCarousel key={`roadmaps:${search}`} title="Lộ trình trọn gói">
                    {sorted.filter(course => matchesSearch(search, course.title, course.description)).map((course) => (
                      <LandingCourseCard key={course.id} course={course} />
                    ))}
                  </CatalogCourseCarousel>
                )}
                {status === 'ready' && courses.length > 0 && filter !== 'roadmaps' && !detailsCurrent && <CourseGridSkeleton />}
                {status === 'ready' && filter !== 'roadmaps' && Boolean(roadmapDetails.data?.failed) && (
                  <p role="status">Chưa tải đủ khóa thành phần. <button type="button" className="text-link" onClick={roadmapDetails.reload}>Thử lại</button></p>
                )}
                {status === 'ready' && visibleGroups.map(group => (
                  <CatalogCourseCarousel key={`${group.subject.key}:${search}`} title={group.subject.label}>
                      {group.courses.map(course => <SubjectCourseCard key={course.id} course={course} subject={group.subject}
                        detail={courseDetails ? courseDetails.get(course.id) ?? null : undefined} />)}
                  </CatalogCourseCarousel>
                ))}
                {status === 'ready' && detailsCurrent && !visibleGroups.length &&
                  !((filter === 'all' || filter === 'roadmaps') && sorted.some(course => matchesSearch(search, course.title, course.description))) &&
                  sorted.length > 0 && <p role="status">Không có khóa học phù hợp. Hãy đổi bộ lọc hoặc từ khóa.</p>}
              </div>
            </div>
          </section>

          {status === 'ready' && sorted.length > 1 && (filter === 'all' || filter === 'roadmaps') && !search.trim() && <RoadmapCompare courses={sorted} />}

          <section className="closing-cta" aria-labelledby="catalog-help-title">
            <div className="container closing-cta-inner">
              <div>
                <h2 id="catalog-help-title">Chưa biết chọn lộ trình nào?</h2>
                <p>Làm bài đánh giá miễn phí để biết phần nào cần ôn trước, rồi chọn lộ trình vừa sức.</p>
              </div>
              <div className="closing-cta-actions grid-cols-1!">
                <AuthLink className="btn btn-primary" destination="/free-exams">
                  {landingHero.assessmentCta} <Icon name="arrow-right" />
                </AuthLink>
              </div>
            </div>
          </section>
        </main>
      </div>
      <PublicFooter />
    </>
  )
}

export default CourseCatalogPage
