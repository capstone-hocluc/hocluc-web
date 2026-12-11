import {
  isVideoLink,
  type CourseContentDraft,
  type DraftSkillSuggestions,
  type ImportedLesson,
  type SuggestedSkill,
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

/** A complete imported lesson has text or a video source. */
function lessonHasContent(lesson: ImportedLesson, files: VideoFiles): boolean {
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
    incompleteLessons: lessons.filter((lesson) => !lessonHasContent(lesson, files)).length,
    missingFiles: lessons.filter(
      (lesson) => lesson.type === 'VIDEO' && videoState(lesson, files) === 'missing-file'
    ).length,
  }
}

/** Picked at once: the most likely suggestion when it is at least this likely, and every other one past `PICK_AT`. */
const PICK_FIRST_AT = 0.3
const PICK_AT = 0.5

/** The picks an item starts with: what it has already, else its likely suggestions. */
function picked(current: string[] | undefined, suggested: SuggestedSkill[]): string[] {
  if (current?.length) return current
  return suggested
    .filter((skill, i) => skill.confidence >= (i === 0 ? PICK_FIRST_AT : PICK_AT))
    .map((skill) => skill.code)
}

/** Puts the AI's suggestions on the draft's outcomes and lessons, in the order the draft was sent. */
export function withSuggestions(draft: CourseContentDraft, result: DraftSkillSuggestions): CourseContentDraft {
  return {
    ...draft,
    outcomes: draft.outcomes.map((outcome, i) => {
      const suggested = result.outcomes[i] ?? []
      return { ...outcome, suggestedSkills: suggested, skillCodes: picked(outcome.skillCodes, suggested) }
    }),
    chapters: draft.chapters.map((chapter, c) => ({
      ...chapter,
      lessons: chapter.lessons.map((lesson, l) => {
        const suggested = result.lessons[c]?.[l] ?? []
        return { ...lesson, suggestedSkills: suggested, skillCodes: picked(lesson.skillCodes, suggested) }
      }),
    })),
  }
}

/**
 * Turns one skill on or off. Picks keep the suggestions' order, the most likely first, so the first stays the main
 * one; picks that were never suggested (typed in the workbook) stay after them.
 */
export function toggledSkill(current: string[], suggested: SuggestedSkill[], code: string): string[] {
  const next = new Set(current)
  if (next.has(code)) next.delete(code)
  else next.add(code)
  const order = suggested.map((skill) => skill.code)
  return [...order.filter((c) => next.has(c)), ...current.filter((c) => next.has(c) && !order.includes(c))]
}
