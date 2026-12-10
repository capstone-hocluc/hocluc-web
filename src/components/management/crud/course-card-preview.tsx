import LandingCourseCard from '../../landing-page/LandingCourseCard'
import SubjectCourseCard from '../../landing-page/SubjectCourseCard'
import { subjectFor } from '../../landing-page/course-subjects'
import type { CourseType } from '../../../services/courseAdminService'
import '../../../styles/landing/landing-page.css'

export interface CoursePreviewFields {
  courseType: CourseType
  title: string
  shortIntroduction: string
  description: string
  imageUrl: string
  /** 0 for a free course. */
  price: number
  categoryName: string | null
  labelName: string | null
  startDate: string
  endDate: string
}

// The course as a student will see its card, drawn by the same card the public pages use and
// redrawn on every keystroke. `inert` keeps its links from leaving the form.
export default function CourseCardPreview({ course }: { course: CoursePreviewFields }) {
  const title = course.title.trim() || 'Tên khóa học'
  return (
    <div className="landing-page pointer-events-none rounded-xl bg-transparent!" inert>
      {course.courseType === 'MAIN' ? (
        <LandingCourseCard
          preview
          course={{
            id: 'preview',
            title,
            description: course.shortIntroduction.trim() || course.description.trim() || undefined,
            imageUrl: course.imageUrl || undefined,
            price: course.price > 0 ? course.price : undefined,
            startDate: course.startDate || undefined,
            endDate: course.endDate || undefined,
            courseType: 'MAIN',
            labelName: course.labelName,
          }}
        />
      ) : (
        <SubjectCourseCard
          course={{
            id: 'preview',
            title,
            description: course.description,
            chapterCount: 0,
            lessonCount: 0,
            labelName: course.labelName,
            roadmapIds: [],
          }}
          subject={subjectFor(course.categoryName)}
          detail={{
            id: 'preview',
            title,
            imageUrl: course.imageUrl || undefined,
            shortIntroduction: course.shortIntroduction,
            paid: course.price > 0,
            price: course.price,
            giftCount: 0,
          }}
        />
      )}
    </div>
  )
}
