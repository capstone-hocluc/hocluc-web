import type { SearchSelectPage } from '../../console/search-select-field'
import { getAdminCourses } from '../../../services/courseAdminService'
import { getAdminChapters } from '../../../services/chapterAdminService'
import { getAdminLessons } from '../../../services/lessonAdminService'

const PAGE_SIZE = 20

const matches = (title: string, term: string) =>
  !term || title.toLocaleLowerCase('vi').includes(term.toLocaleLowerCase('vi'))

/** Courses searched on the server, a page at a time. */
export async function loadCourseOptions(term: string, page: number): Promise<SearchSelectPage> {
  const result = await getAdminCourses({ query: term || undefined, page, size: PAGE_SIZE })
  return {
    options: result.content.map((course) => ({ id: course.id, label: course.title })),
    last: result.last,
  }
}

/** A course's chapters in their order, filtered by the term. */
export async function loadChapterOptions(
  courseId: string,
  term: string
): Promise<SearchSelectPage> {
  const chapters = await getAdminChapters(courseId)
  return {
    options: [...chapters]
      .sort((a, b) => a.sequence - b.sequence)
      .filter((chapter) => matches(chapter.title, term))
      .map((chapter) => ({ id: chapter.id, label: chapter.title })),
    last: true,
  }
}

/** A chapter's video lessons in their order, filtered by the term; lessons already using the video say so. */
export async function loadVideoLessonOptions(
  chapterId: string,
  term: string,
  usedLessonIds: Set<string>
): Promise<SearchSelectPage> {
  const lessons = await getAdminLessons(chapterId)
  return {
    options: [...lessons]
      .filter((lesson) => lesson.contentType === 'VIDEO' && matches(lesson.title, term))
      .sort((a, b) => a.sequence - b.sequence)
      .map((lesson) => ({
        id: lesson.id,
        label: usedLessonIds.has(lesson.id) ? `${lesson.title} (đã thêm)` : lesson.title,
        selectedLabel: lesson.title,
        marked: usedLessonIds.has(lesson.id),
      })),
    last: true,
  }
}
