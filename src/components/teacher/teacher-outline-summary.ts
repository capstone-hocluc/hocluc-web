import type { CourseAdmin } from '../../services/courseAdminService'
import type { ChapterAdmin } from '../../services/chapterAdminService'

export function teacherOutlineSummary(course: CourseAdmin, chapters: ChapterAdmin[] | null) {
  const phases = course.phases?.length ?? 0
  const linkedCourses = course.sections?.length ?? 0
  const isRoadmap = course.courseType === 'MAIN' && (phases > 0 || linkedCourses > 0)
  const chapterCount = chapters?.length ?? 0
  const lessonCount = chapters?.reduce((total, chapter) => total + (chapter.lessonCount ?? 0), 0) ?? 0
  const counts: [number, string][] = isRoadmap
    ? [[phases, 'giai đoạn'], [linkedCourses, 'khóa học']]
    : [[chapterCount, 'chương'], [lessonCount, 'bài học']]
  return counts.filter(([count]) => count > 0).map(([count, label]) => `${count} ${label}`).join(' · ') || undefined
}
