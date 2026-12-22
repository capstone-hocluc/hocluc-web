export type SectionId = 'info' | 'schedule' | 'sale' | 'additional' | 'teachers' | 'content'
export type StageId = 'course' | 'teachers' | 'content'
export const STAGES: StageId[] = ['course', 'teachers', 'content']

// Three steps by priority: what the course needs to exist first, then who teaches it, then what it holds.
export const SECTION_STAGE: Record<SectionId, StageId> = {
  info: 'course',
  schedule: 'course',
  sale: 'course',
  additional: 'course',
  teachers: 'teachers',
  content: 'content',
}

// A section course on several subjects (mock exams, strategy) has no subject of its own.
export const MIXED = 'MIXED'
export const NO_TRACK = 'NONE'

// Which section holds a field, so a rejected save scrolls to the field the server named.
export const FIELD_SECTION: Record<string, SectionId> = {
  courseType: 'info',
  title: 'info',
  description: 'additional',
  shortIntroduction: 'info',
  categoryId: 'schedule',
  labelId: 'info',
  trackId: 'schedule',
  startDate: 'schedule',
  endDate: 'schedule',
  examSessionDate: 'schedule',
  examSessionId: 'schedule',
  entryLevel: 'schedule',
  targetScore: 'schedule',
  imageUrl: 'sale',
  videoUrl: 'additional',
  paid: 'sale',
  price: 'sale',
  estimatedDurationMinutes: 'schedule',
}

export const sectionAnchor = (id: SectionId) => `course-section-${id}`
