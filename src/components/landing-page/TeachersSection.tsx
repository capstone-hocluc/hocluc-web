import { useState } from 'react'
import type { FeaturedTeacher } from '../../services/teacherService'
import { parseTeacherVariant, type TeacherShowcaseVariant } from './teacher-showcase-helpers'
import TeachersAvatarWallVariant from './TeachersAvatarWallVariant'
import TeachersBySubjectVariant from './TeachersBySubjectVariant'
import TeachersCarouselVariant from './TeachersCarouselVariant'
import TeachersSectionSkeleton from './TeachersSectionSkeleton'
import TeachersSpotlightVariant from './TeachersSpotlightVariant'
import TeachersSubjectGridVariant from './TeachersSubjectGridVariant'
import { useFeaturedTeachers } from './use-featured-teachers'

// Ghi chú nghiệm thu: sau khi chọn một phương án, bỏ tham số `?gv=` cùng bốn component phương án không dùng.
function renderVariant(variant: TeacherShowcaseVariant, teachers: FeaturedTeacher[]) {
  switch (variant) {
    case 1:
      return <TeachersCarouselVariant teachers={teachers} />
    case 2:
      return <TeachersSubjectGridVariant teachers={teachers} />
    case 3:
      return <TeachersSpotlightVariant teachers={teachers} />
    case 4:
      return <TeachersAvatarWallVariant teachers={teachers} />
    case 5:
      return <TeachersBySubjectVariant teachers={teachers} />
  }
}

export default function TeachersSection() {
  const [variant] = useState<TeacherShowcaseVariant>(() => parseTeacherVariant(window.location.search))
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
            <TeachersSectionSkeleton variant={variant} />
          </>
        ) : (
          renderVariant(variant, teachers)
        )}
      </div>
    </section>
  )
}
