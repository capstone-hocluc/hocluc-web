import {
  changeCourseStatus,
  getAdminCourse,
  type CourseAdmin,
} from '../../../services/courseAdminService'

export type SaleAction = 'sell' | 'archive'

export const ACTION_COPY: Record<
  SaleAction,
  { title: string; body: string; confirm: string; done: string }
> = {
  sell: {
    title: 'Bán khóa học?',
    body: 'Khóa sẽ hiện ở trang chủ. Các chương và bài học đủ nội dung sẽ được xuất bản.',
    confirm: 'Bán khóa',
    done: 'Khóa đang được bán.',
  },
  archive: {
    title: 'Lưu trữ khóa học?',
    body: 'Khóa sẽ ngừng bán nhưng học viên đã mua vẫn học được.',
    confirm: 'Lưu trữ',
    done: 'Đã lưu trữ khóa học.',
  },
}

/** Puts the course on sale or takes it off, on its latest copy (content edits move its version). */
export async function runSaleAction(action: SaleAction, id: string): Promise<CourseAdmin> {
  const latest = await getAdminCourse(id)
  return changeCourseStatus(latest, action === 'sell' ? 'PUBLISHED' : 'ARCHIVED')
}
