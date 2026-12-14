import { useCallback, useEffect, useState } from 'react'
import useEmblaCarousel from 'embla-carousel-react'
import type { FeaturedTeacher } from '../../services/teacherService'
import TeacherAvatar from './TeacherAvatar'
import TeacherCourseLink from './TeacherCourseLink'
import { formatExperience, teacherPrimarySubject } from './teacher-showcase-helpers'

// Phương án 1 (?gv=1): Băng chuyền thẻ ảnh người tách nền đứng trên nền màu theo môn.
export default function TeachersCarouselVariant({ teachers }: { teachers: FeaturedTeacher[] }) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'start',
    containScroll: 'trimSnaps',
    dragFree: false,
  })
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [snapCount, setSnapCount] = useState(() => Math.max(1, Math.ceil(teachers.length / 3)))
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(() => teachers.length > 1)

  const sync = useCallback(() => {
    if (!emblaApi) return
    setSelectedIndex(emblaApi.selectedScrollSnap())
    setSnapCount(emblaApi.scrollSnapList().length)
    setCanPrev(emblaApi.canScrollPrev())
    setCanNext(emblaApi.canScrollNext())
  }, [emblaApi])

  useEffect(() => {
    if (!emblaApi) return
    emblaApi.on('init', sync).on('select', sync).on('reInit', sync)
    return () => {
      emblaApi.off('init', sync).off('select', sync).off('reInit', sync)
    }
  }, [emblaApi, sync])

  return (
    <div className="teacher-carousel" role="region" aria-roledescription="carousel" aria-label="Băng chuyền giáo viên">
      <div className="teacher-carousel-viewport" ref={emblaRef}>
        <div className="teacher-carousel-track">
          {teachers.map((teacher) => {
            const subject = teacherPrimarySubject(teacher)
            const exp = formatExperience(teacher.yearsOfExperience)
            return (
              <article key={teacher.id} className="teacher-carousel-card">
                <div
                  className="teacher-carousel-stage"
                  style={{ background: subject.soft, '--subject-tone': subject.tone } as React.CSSProperties}
                >
                  <span className="teacher-subject-pill" style={{ color: subject.tone }}>
                    {subject.short}
                  </span>
                  {exp && <span className="teacher-exp-pill">{exp}</span>}
                  <TeacherAvatar teacher={teacher} mode="portrait" className="teacher-carousel-portrait" />
                </div>
                <div className="teacher-carousel-body">
                  <div className="teacher-card-head">
                    <h3>{teacher.name}</h3>
                    {teacher.title && <p className="teacher-title">{teacher.title}</p>}
                  </div>
                  {teacher.bio && <p className="teacher-bio line-clamp-3">{teacher.bio}</p>}
                  {teacher.highlights.length > 0 && (
                    <ul className="teacher-highlights">
                      {teacher.highlights.slice(0, 3).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                  <div className="teacher-courses-block">
                    <span className="teacher-courses-heading">Khóa học đang dạy</span>
                    <div className="teacher-courses-list">
                      {teacher.courses.map((course) => (
                        <TeacherCourseLink key={course.id} course={course} compact />
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </div>

      <div className="teacher-carousel-controls">
        <button
          type="button"
          className="teacher-nav-btn"
          aria-label="Xem giáo viên trước"
          disabled={!canPrev}
          onClick={() => emblaApi?.scrollPrev()}
        >
          <svg viewBox="0 0 24 24" className="ui-icon" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <div className="teacher-carousel-dots" role="group" aria-label="Trang danh sách giáo viên">
          {Array.from({ length: snapCount }, (_, index) => (
            <button
              key={index}
              type="button"
              className="teacher-dot-btn"
              aria-label={`Trang ${index + 1}`}
              aria-current={index === selectedIndex ? 'true' : undefined}
              onClick={() => emblaApi?.scrollTo(index)}
            >
              <span />
            </button>
          ))}
        </div>
        <button
          type="button"
          className="teacher-nav-btn"
          aria-label="Xem giáo viên tiếp theo"
          disabled={!canNext}
          onClick={() => emblaApi?.scrollNext()}
        >
          <svg viewBox="0 0 24 24" className="ui-icon" aria-hidden="true">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </div>
    </div>
  )
}
