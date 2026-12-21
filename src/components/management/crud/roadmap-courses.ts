import { SUBJECTS, subjectFor, type SubjectStyle } from '../../landing-page/course-subjects'
import type { CourseAdmin, CourseAdminSection } from '../../../services/courseAdminService'

/** A roadmap's courses are grouped by phase; courses with no phase run across the whole roadmap. */
export const ACROSS = 'ACROSS'
export const ACROSS_NAME = 'Xuyên suốt lộ trình'

export interface PhaseGroup {
  /** The phase id, or {@link ACROSS}. */
  key: string
  phaseId: string | null
  name: string
  sections: CourseAdminSection[]
}

/** The roadmap's phases in order, then the courses that run across it, each with its courses in roadmap order. */
export function phaseGroups(course: CourseAdmin): PhaseGroup[] {
  return [
    ...course.phases.map((phase) => ({ key: phase.id, phaseId: phase.id, name: phase.name })),
    { key: ACROSS, phaseId: null, name: ACROSS_NAME },
  ].map((group) => ({
    ...group,
    sections: course.sections.filter((section) => section.phaseId === group.phaseId),
  }))
}

export const phaseName = (course: CourseAdmin, phaseId: string | null) =>
  course.phases.find((phase) => phase.id === phaseId)?.name ?? ACROSS_NAME

/** A phase by its place in the roadmap, short enough for a button: "GĐ 2", or "Xuyên suốt". */
export function phaseShort(course: CourseAdmin, phaseId: string | null) {
  const at = course.phases.findIndex((phase) => phase.id === phaseId)
  return at < 0 ? 'Xuyên suốt' : `GĐ ${at + 1}`
}

/** The subject a course shows on the landing page: its colour, icon and short name. */
export const sectionSubject = (section: Pick<CourseAdminSection, 'categoryName'>): SubjectStyle =>
  subjectFor(section.categoryName)

/** The exam subjects in exam order, then any other subject the roadmap's courses carry. */
export function coverageSubjects(sections: CourseAdminSection[]): SubjectStyle[] {
  const extra = new Map<string, SubjectStyle>()
  for (const section of sections) {
    const subject = sectionSubject(section)
    if (!SUBJECTS.some((known) => known.key === subject.key)) extra.set(subject.key, subject)
  }
  return [...SUBJECTS, ...extra.values()]
}

/**
 * The roadmap's course ids after moving one: next to the course it is dropped on, or one step up or down
 * among the courses of its own phase. The backend keeps one order for the whole roadmap.
 */
export function reorderedIds(sections: CourseAdminSection[], id: string, target: string): string[] {
  const ids = sections.map((section) => section.id).filter((other) => other !== id)
  const at = ids.indexOf(target)
  if (at < 0) return sections.map((section) => section.id)
  const from = sections.findIndex((section) => section.id === id)
  const to = sections.findIndex((section) => section.id === target)
  ids.splice(from < to ? at + 1 : at, 0, id)
  return ids
}

/** The roadmap's courses with one of them moved into a phase (null: across the roadmap). */
export const withPhase = (sections: CourseAdminSection[], id: string, phaseId: string | null) =>
  sections.map((section) => (section.id === id ? { ...section, phaseId } : section))

/** The roadmap's courses in the order of `ids`. */
export const inOrder = (sections: CourseAdminSection[], ids: string[]) =>
  ids.flatMap((id) => sections.filter((section) => section.id === id))

/** The neighbour of a course within its phase, one step up or down, or null at either end. */
export function phaseNeighbour(sections: CourseAdminSection[], id: string, step: -1 | 1) {
  const self = sections.find((section) => section.id === id)
  const same = sections.filter((section) => section.phaseId === (self?.phaseId ?? null))
  return same[same.findIndex((section) => section.id === id) + step]?.id ?? null
}
