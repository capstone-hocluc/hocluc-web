import { ApiError } from '../../lib/api'
import { ERROR_MESSAGES_BY_CODE } from '../../lib/errors'
import type { UserStatus, UserSummary } from '../../services/userService'

export { ROLE_LABELS, PERSONNEL_ROLES } from '../../lib/role-home'

export const STATUS_LABELS: Record<UserStatus, string> = {
  ACTIVE: 'Đang hoạt động',
  INACTIVE: 'Ngừng hoạt động',
  SUSPENDED: 'Tạm khóa',
  PENDING: 'Chờ xác minh',
}

export function getStatusTone(status: UserStatus) {
  if (status === 'ACTIVE') return 'success' as const
  if (status === 'SUSPENDED') return 'danger' as const
  if (status === 'PENDING') return 'warning' as const
  return 'neutral' as const
}

type UserNameSource = Pick<UserSummary, 'displayName' | 'email'> &
  Partial<Pick<UserSummary, 'firstName' | 'lastName'>>

export function getUserName(user: UserNameSource) {
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim()
  // The admin form edits these fields directly; keep its title and list in sync
  // even when an older displayName still contains a previous full name.
  return fullName || user.displayName || user.email
}

export function getInitials(user: Pick<UserSummary, 'firstName' | 'lastName' | 'email'>) {
  const initials = `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.trim()
  return initials || user.email.slice(0, 2).toUpperCase()
}

export function formatDate(value?: string, emptyLabel = 'Chưa cập nhật') {
  if (!value) return emptyLabel
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Không xác định'
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export function getErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.code && ERROR_MESSAGES_BY_CODE[error.code]) {
    return ERROR_MESSAGES_BY_CODE[error.code]
  }
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi. Vui lòng thử lại.'
}
