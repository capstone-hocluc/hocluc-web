import type { CourseExamSummary } from '../services/courseService'

/**
 * The course's mock exams scored on the target exam's scale: the average of each exam's best graded sitting
 * (practice runs never count), turned into points the way the goal gap turns a percentage into points.
 */
export function summarizeMockExams(exams: CourseExamSummary[], scaleMax: number) {
  const mocks = [...new Map(exams.filter(exam => exam.type === 'EXAM').map(exam => [exam.id, exam])).values()]
  const best = mocks.flatMap(exam => exam.bestPercentage == null ? [] : [exam.bestPercentage])
  const score = best.length ? Math.round(best.reduce((sum, value) => sum + value, 0) / best.length * scaleMax / 100) : null
  return { total: mocks.length, taken: best.length, score }
}
