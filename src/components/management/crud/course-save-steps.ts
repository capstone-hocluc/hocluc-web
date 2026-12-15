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
import { uploadLibraryVideo } from '../../../services/fileService'
import type { PickedTeacher } from './course-teachers-field'
import { videoKey, type VideoFiles } from './course-content-draft'

export type SaveStep = 'course' | 'teachers' | 'videos' | 'content'

/** One video's place in the run, so the page can show "Đang tải video x/y · NN%". */
export interface VideoUploadProgress {
  index: number
  total: number
  percent: number
}

/** The one line both the save button and the progress block say. */
export const videoUploadLabel = (progress: VideoUploadProgress) =>
  `Đang tải video ${progress.index}/${progress.total} · ${progress.percent}%`

export interface SaveInput {
  course: CourseAdmin | null
  request: SaveCourseRequest
  teachers: PickedTeacher[]
  draft: CourseContentDraft | null
  files: VideoFiles
  /** Storage keys of videos already uploaded, so a retry skips the same files. */
  uploaded: Map<File, string>
  /** Called with the course after every step that changed it, so a failed later step can be retried as an edit. */
  onCourse: (course: CourseAdmin) => void
  onStep: (step: SaveStep, detail?: string, progress?: VideoUploadProgress) => void
}

type ContentInput = Pick<SaveInput, 'files' | 'uploaded' | 'onStep'> & {
  draft: CourseContentDraft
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

/** The picked files the draft names, one entry per distinct file, minus the ones already uploaded. */
function pendingVideos({ draft, files, uploaded }: ContentInput): File[] {
  const pending = new Set<File>()
  for (const chapter of draft.chapters) {
    for (const lesson of chapter.lessons) {
      const name = lesson.video?.trim()
      const file =
        lesson.type === 'VIDEO' && name && !isVideoLink(name)
          ? files.get(videoKey(name))
          : undefined
      if (file && !uploaded.has(file)) pending.add(file)
    }
  }
  return [...pending]
}

/** Uploads the picked videos into the library and puts their storage keys in place of the file names. */
async function withUploadedVideos(input: ContentInput): Promise<CourseContentDraft> {
  const { draft, files, uploaded } = input
  const pending = pendingVideos(input)
  for (const [index, file] of pending.entries()) {
    const at = (percent: number) =>
      input.onStep('videos', file.name, { index: index + 1, total: pending.length, percent })
    at(0)
    const stored = await uploadLibraryVideo(file, (fraction) => at(Math.round(fraction * 100)))
    uploaded.set(file, stored.storageKey)
  }
  const chapters = draft.chapters.map((chapter) => ({
    ...chapter,
    lessons: chapter.lessons.map((lesson) => {
      const name = lesson.video?.trim()
      if (lesson.type !== 'VIDEO' || !name || isVideoLink(name)) return lesson
      const file = files.get(videoKey(name))
      const key = file && uploaded.get(file)
      return key ? { ...lesson, video: key } : lesson
    }),
  }))
  return { ...draft, chapters }
}

export async function appendCourseContent(courseId: string, input: ContentInput) {
  const draft = await withUploadedVideos(input)
  input.onStep('content')
  return saveCourseContent(courseId, draft)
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
  // A roadmap uses its section courses' teachers and lessons; do not mutate its own extras.
  if (input.request.courseType === 'MAIN') return { course, content: null }
  input.onStep('teachers')
  course = await syncTeachers(course, input.teachers, input.onCourse)
  if (!input.draft) return { course, content: null }
  const content = await appendCourseContent(course.id, { ...input, draft: input.draft })
  return { course, content }
}
