import type { PlacementBundle, PlacementLevel, PlacementPlanQuiz } from '../../../../services/placementPlanService'

export function formatVnd(amount: number) {
  return `${Math.round(amount).toLocaleString('vi-VN')} ₫`
}

export function formatPercent(value: number) {
  return `${Math.round(value)}%`
}

export const levelLabel: Record<PlacementLevel, string> = {
  BEGINNER: 'Cơ bản',
  INTERMEDIATE: 'Trung bình',
  ADVANCED: 'Khá tốt',
}

/** The bundle against buying the same courses one by one; a saving is only claimed when there is one. */
export function bundleComparison(bundle: PlacementBundle) {
  if (bundle.difference < 0) return { tone: 'saving' as const, text: `Rẻ hơn ${formatVnd(-bundle.difference)} so với mua lẻ các khóa này` }
  if (bundle.difference === 0) return { tone: 'even' as const, text: 'Bằng giá mua lẻ các khóa này' }
  return { tone: 'extra' as const, text: `Đắt hơn ${formatVnd(bundle.difference)} so với mua lẻ các khóa này` }
}

/** What the placement-test button does now, from the quiz's own gate. */
export function placementAction(quiz: PlacementPlanQuiz, hasResult: boolean) {
  if (quiz.inProgressAttemptId) return { label: 'Tiếp tục bài kiểm tra', disabled: false }
  if (quiz.lockReason === 'NO_ATTEMPTS_LEFT' || quiz.attemptsUsed >= quiz.maxAttempts) return { label: 'Đã hết lượt làm bài', disabled: true }
  if (quiz.locked) return { label: 'Chưa thể làm bài', disabled: true }
  return { label: hasResult ? 'Làm lại bài kiểm tra đầu vào' : 'Làm bài kiểm tra đầu vào', disabled: false }
}
