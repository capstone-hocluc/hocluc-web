import {
  putCourseInstructor,
  removeCourseInstructor,
  saveAdminCourse,
  type CourseAdmin,
  type SaveCourseRequest,
} from '../../../services/courseAdminService'
import {
  isVideoLink,
  saveCourseContent,
  type CourseContentDraft,
  type SavedContent,
} from '../../../services/courseContentImportService'
import { uploadLessonVideo } from '../../../services/fileService'
import type { PickedTeacher } from './course-teachers-field'
import { videoKey, type VideoFiles } from './course-content-draft'

export type SaveStep = 'course' | 'teachers' | 'videos' | 'content'

export interface SaveInput {
  course: CourseAdmin | null
  request: SaveCourseRequest
  teachers: PickedTeacher[]
  draft: CourseContentDraft | null
  files: VideoFiles
  /** Storage keys of videos already uploaded, by file name, so a retry does not send them again. */
  uploaded: Map<string, string>
  /** Called with the course after every step that changed it, so a failed later step can be retried as an edit. */
  onCourse: (course: CourseAdmin) => void
  onStep: (step: SaveStep, detail?: string) => void
}

/** Makes the course's teachers the picked ones, in their order, with the picked main teacher. */
async function syncTeachers(
  course: CourseAdmin,
  teachers: PickedTeacher[],
  onCourse: (course: CourseAdmin) => void
) {
  let latest = course
  for (const old of course.instructors) {
    if (!teachers.some((picked) => picked.id === old.instructorId)) {
      latest = await removeCourseInstructor(latest.id, old.instructorId)
      onCourse(latest)
    }
  }
  for (const [order, picked] of teachers.entries()) {
    const now = latest.instructors.find((teacher) => teacher.instructorId === picked.id)
    if (now && now.primaryInstructor === picked.primary && now.displayOrder === order) continue
    latest = await putCourseInstructor(latest.id, picked.id, picked.primary, order)
    onCourse(latest)
  }
  return latest
}

/** Uploads the picked videos the draft names and puts their storage keys in place of the file names. */
async function withUploadedVideos(input: SaveInput): Promise<CourseContentDraft> {
  const draft = input.draft as CourseContentDraft
  const chapters = []
  for (const chapter of draft.chapters) {
    const lessons = []
    for (const lesson of chapter.lessons) {
      const name = lesson.video?.trim()
      const file =
        lesson.type === 'VIDEO' && name && !isVideoLink(name)
          ? input.files.get(videoKey(name))
          : undefined
      if (!file) {
        lessons.push(lesson)
        continue
      }
      let key = input.uploaded.get(videoKey(name as string))
      if (!key) {
        input.onStep('videos', file.name)
        key = await uploadLessonVideo(file)
        input.uploaded.set(videoKey(name as string), key)
      }
      lessons.push({ ...lesson, video: key })
    }
    chapters.push({ ...chapter, lessons })
  }
  return { ...draft, chapters }
}

/**
 * Saves the course, then its teachers, then the imported content with its videos. Each step runs
 * only after the one before it succeeded; the caller keeps the course it was told about.
 */
export async function saveCourseAndExtras(
  input: SaveInput
): Promise<{ course: CourseAdmin; content: SavedContent | null }> {
  input.onStep('course')
  let course = await saveAdminCourse(input.course?.id ?? null, input.request)
  input.onCourse(course)
  input.onStep('teachers')
  course = await syncTeachers(course, input.teachers, input.onCourse)
  if (!input.draft) return { course, content: null }
  const draft = await withUploadedVideos(input)
  input.onStep('content')
  const content = await saveCourseContent(course.id, draft)
  return { course, content }
}
