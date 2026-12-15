import TeachersCarousel from './TeachersCarousel'
import TeachersSectionSkeleton from './TeachersSectionSkeleton'
import { useFeaturedTeachers } from './use-featured-teachers'

export default function TeachersSection() {
  const { teachers, status } = useFeaturedTeachers()

  if (status === 'error' || (status === 'ready' && teachers.length === 0)) {
    return null
  }

  return (
    <section
      className="section teachers-section"
      id="giao-vien"
      aria-labelledby="teachers-title"
      aria-busy={status === 'loading'}
    >
      <div className="container flex flex-col gap-8">
        <div className="section-heading mb-0!">
          <h2 id="teachers-title">Đội ngũ giáo viên</h2>
        </div>

        {status === 'loading' ? (
          <>
            <p className="sr-only" role="status">
              Đang tải danh sách giáo viên
            </p>
            <TeachersSectionSkeleton />
          </>
        ) : (
          <TeachersCarousel teachers={teachers} />
        )}
      </div>
    </section>
  )
}
