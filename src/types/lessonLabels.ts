/** Authoring labels from lessonlabel/dto; codes are from the subject's active label set. */
export interface LessonMicroSkillOption {
  code: string
  nameVi: string
  suggestedDrill: string | null
}

export interface LessonSkillLabel {
  code: string
  primary: boolean
  nameVi: string | null
  domainCodes: string[]
  prerequisiteSkillCode: string | null
  microSkills: LessonMicroSkillOption[]
  inActiveSet: boolean
}

export interface LessonVideoMicroSkill {
  code: string
  nameVi: string | null
  skillCode: string | null
  inActiveSet: boolean
}

export interface LessonVideoMarker {
  id: string
  second: number
  /** "m:ss", for display. */
  time: string
  title: string
  microSkillCode: string
}

export interface LessonVideoLabels {
  videoId: string
  /** The library file behind the video, to show its picture; null for an outside link. */
  fileId?: string | null
  title: string
  durationSeconds: number | null
  sequence: number
  microSkills: LessonVideoMicroSkill[]
  /** Points in this video worth jumping to, each practising one micro-skill. */
  markers: LessonVideoMarker[]
}

export interface LessonMarkerResponse {
  id: string
  /** Legacy markers on lesson.videoUrl may have no video ID or title. New writes require one. */
  videoId: string | null
  videoTitle: string | null
  second: number
  time: string
  title: string
  microSkillCode: string
}

export interface LessonLabelsResponse {
  lessonId: string
  lessonTitle: string
  chapterId: string
  chapterTitle: string
  subjectCategoryId: string | null
  subjectName: string | null
  labelSetVersion: string | null
  chapterDomainCodes: string[]
  skills: LessonSkillLabel[]
  videos: LessonVideoLabels[]
  /** Derived from videos and markers, never sent as lesson-level selections. */
  microSkillCodes: string[]
  domainCodes: string[]
  patternCodes: string[]
  prerequisiteSkillCodes: string[]
}

export interface LessonLabelsRequest {
  /** Replaces all skills (max 50). Empty clears; non-empty needs exactly one primary.
   * The backend automatically makes a single skill primary. */
  skills: { code: string; primary: boolean }[]
}

export interface LessonVideoMarkerRequest {
  /** Non-negative integer within the video's duration, when known. */
  second: number
  /** Non-blank, max 255 characters. */
  title: string
  /** A micro-skill of one of the lesson's skills. */
  microSkillCode: string
}

/** Replaces every label of one video at once: what is left out is taken off. */
export interface LessonVideoLabelsRequest {
  /** Micro-skills the whole video practises (max 50), each of a lesson skill. Empty clears. */
  microSkills: string[]
  /** Points in the video (max 200). Empty clears. */
  markers: LessonVideoMarkerRequest[]
}

export interface LessonSuggestionResponse {
  lessonId: string
  lessonTitle: string
  chapterId: string
  chapterTitle: string
  courseId: string
  courseTitle: string
  matchedBy: 'MARKER' | 'VIDEO' | 'SKILL'
  primary: boolean
  /** Null for a SKILL match; legacy MARKER matches can also have no video ID. */
  videoId: string | null
  videoTitle: string | null
  /** Marker offset, 0 for VIDEO, null for SKILL. */
  second: number | null
  marker: LessonMarkerResponse | null
}

/** Exactly one non-blank code. */
export type FindLessonsByLabelQuery =
  | { skillCode: string; microSkillCode?: never }
  | { microSkillCode: string; skillCode?: never }

/** At least one non-blank code; both are allowed for fallback to the question's skill. */
export type LessonSuggestionsQuery =
  | { microSkillCode: string; skillCode?: string }
  | { skillCode: string; microSkillCode?: string }

export type SkillSuggestionStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED'

/** A skill Jev or the model suggested for a lesson; accepting adds it to the lesson's skills. */
export interface LessonSkillSuggestion {
  id: string
  lessonId: string
  lessonTitle: string
  chapterId: string
  chapterTitle: string
  skillCode: string
  /** Null when the subject's active label set no longer has the code. */
  skillName: string | null
  masterDataVersionId: string
  /** 0..1 */
  confidence: number
  source: 'JEV' | 'LLM'
  status: SkillSuggestionStatus
  decidedById: string | null
  decidedAt: string | null
  createdAt: string
}

/** A course's suggestion run, as the AI job queue reports it. */
export interface SkillSuggestionRun {
  jobId: string
  status: 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED' | 'CANCELLED'
  progress: string | null
  error: string | null
  createdAt: string
  startedAt: string | null
  finishedAt: string | null
}

export interface CourseSkillSuggestions {
  courseId: string
  /** Null before the course's first run. */
  run: SkillSuggestionRun | null
  /** Course order: chapters, then lessons, the most likely first within a lesson. */
  suggestions: LessonSkillSuggestion[]
}
