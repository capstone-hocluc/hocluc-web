import type { UserRole } from '../services/userService'

export const ROLE_LABELS: Record<UserRole, string> = {
  STUDENT: 'Học viên',
  MENTOR: 'Mentor',
  TEACHER: 'Giáo viên',
  STAFF: 'Nhân viên',
  MANAGER: 'Quản lý',
  ADMINISTRATOR: 'Quản trị viên',
}

const ROLE_HOME: Record<UserRole, string> = {
  STUDENT: '/student/learning-profile',
  MENTOR: '/console/mentor/dashboard',
  TEACHER: '/console/teacher/dashboard',
  STAFF: '/console/staff/dashboard',
  MANAGER: '/console/manager/dashboard',
  ADMINISTRATOR: '/console/admin/dashboard',
}

export function roleHome(role: UserRole) {
  return ROLE_HOME[role]
}

export const PERSONNEL_ROLES: readonly UserRole[] = ['ADMINISTRATOR', 'MANAGER', 'STAFF', 'TEACHER', 'MENTOR']

/** The roles a viewer may give: a manager runs every account below administrator, as the backend enforces. */
export function grantableRoles(viewerRole: UserRole | undefined): readonly UserRole[] {
  return viewerRole === 'MANAGER' ? PERSONNEL_ROLES.filter((role) => role !== 'ADMINISTRATOR') : PERSONNEL_ROLES
}

/** Whether the backend lets the viewer change an account of this role: a manager changes no administrator's. */
export function mayManageAccount(viewerRole: UserRole | undefined, accountRole: UserRole): boolean {
  return viewerRole !== 'MANAGER' || accountRole !== 'ADMINISTRATOR'
}

