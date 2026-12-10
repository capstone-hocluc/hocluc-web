import {
  isVideoLink,
  type CourseContentDraft,
  type ImportedLesson,
} from '../../../services/courseContentImportService'

/** Video files picked in the preview, by file name as the workbook writes it. */
export type VideoFiles = Map<string, File>

export const videoKey = (name: string) => name.trim().toLowerCase()

/** Moves the item at `index` one place up (-1) or down (+1); the list is returned unchanged at the ends. */
export function moved<T>(list: T[], index: number, step: -1 | 1): T[] {
  const target = index + step
  if (target < 0 || target >= list.length) return list
  const next = [...list]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

export type VideoState = 'link' | 'file' | 'missing-file' | 'none'

/** Where a video lesson's video comes from: a link, a picked file, a file not picked yet, or nothing. */
export function videoState(lesson: ImportedLesson, files: VideoFiles): VideoState {
  const video = lesson.video?.trim()
  if (!video) return 'none'
  if (isVideoLink(video)) return 'link'
  return files.has(videoKey(video)) ? 'file' : 'missing-file'
}

/** A lesson is published on saving when it is ready: a reading with words, a video with its video. */
export function lessonReady(lesson: ImportedLesson, files: VideoFiles): boolean {
  if (lesson.type === 'TEXT') return !!lesson.content?.trim()
  const state = videoState(lesson, files)
  return state === 'link' || state === 'file'
}

export function draftCounts(draft: CourseContentDraft, files: VideoFiles) {
  const lessons = draft.chapters.flatMap((chapter) => chapter.lessons)
  return {
    outcomes: draft.outcomes.length,
    chapters: draft.chapters.length,
    lessons: lessons.length,
    drafts: lessons.filter((lesson) => !lessonReady(lesson, files)).length,
    missingFiles: lessons.filter(
      (lesson) => lesson.type === 'VIDEO' && videoState(lesson, files) === 'missing-file'
    ).length,
  }
}
