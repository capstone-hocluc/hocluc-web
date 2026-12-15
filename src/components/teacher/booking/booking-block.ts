import type { TeacherWeek } from '../../../services/liveWeekService'

/**
 * The one reason this week takes no claims, told in the backend's own words when it gives them:
 * a published week, or the priority wait window. Null while the week is open to this teacher.
 */
export function bookingBlockReason(board: TeacherWeek): string | null {
  const published = board.week.status !== 'OPEN'
  if (!published && board.canClaimNow) return null
  if (board.waitReason) return board.waitReason
  return published
    ? 'Tuần này đã công bố nên không thể nhận hay bỏ ca.'
    : 'Bạn chưa đến lượt nhận ca của tuần này.'
}
