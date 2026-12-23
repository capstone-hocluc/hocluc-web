import { useState, type FormEvent, type ReactNode } from 'react'
import Button from '../console/button'
import { IconAction } from '../console/icon-action'
import { Pencil } from '../console/icons'
import type { UpdateUserRequest, UserProfile, UserRole } from '../../services/userService'
import { getAdminEnrollments } from '../../services/enrollmentAdminService'
import { can } from '../../lib/permissions'
import { useCurrentUser } from '../../hooks/useCurrentUser'
import { mayManageAccount } from '../../lib/role-home'
import { useScheduleResource } from '../../hooks/useScheduleResource'
import Status from '../console/status'
import RoleBadge from '../console/role-badge'
import RoleEditor from './role-editor'
import ConsoleDialog from '../console/dialog'
import { ConsoleTabs, ConsoleTabsContent, ConsoleTabsList, ConsoleTabsTrigger } from '../console/tabs'
import FormField, { fieldControlClass } from '../console/form-field'
import DateTime from '../console/detail/date-time'
import DetailSection from '../console/detail/detail-section'
import SystemInfo from '../console/detail/system-info'
import { getInitials } from '../console/profile-utils'
import { Avatar, AvatarFallback, AvatarImage } from '../tailgrids/core/avatar'
import SubjectScopeEditor from './subject-scope-editor'
import FactGrid from './fact-grid'
import MentorProfilePanel from './mentor-profile-panel'
import TeacherDocumentsPanel from './teacher-documents-panel'
import TeacherPortraitPanel from './teacher-portrait-panel'
import TeacherZoomPanel from './teacher-zoom-panel'
import StudentLearningDiagnosticPanel from '../console/student-diagnostic/StudentLearningDiagnosticPanel'
import UserDetailSkeleton from './UserDetailSkeleton'
import styles from './user-detail-layout.module.css'
import {
  STATUS_LABELS,
  getStatusTone,
  getUserName,
} from './user-labels'

interface UserDetailDialogProps {
  user: UserProfile | null
  loading: boolean
  canGrantRoles?: boolean
  grantingRoles?: boolean
  /** Administrators may edit the identity fields of any account. */
  canEditProfile?: boolean
  savingProfile?: boolean
  onClose: () => void
  onSaveRole?: (user: UserProfile, role: UserRole) => Promise<void>
  onSaveProfile?: (user: UserProfile, payload: UpdateUserRequest) => Promise<void>
  teacherView?: {
    courseId: string
    courseTitle: string
    courseProgress: ReactNode
    loadError?: ReactNode
  }
}

const LISTED_COURSES = 3

type UserTab = 'overview' | 'learning' | 'diagnostic' | 'profile' | 'mentor' | 'zoom' | 'documents' | 'portrait' | 'subjects' | 'system'

const GENDER_LABELS: Record<string, string> = { MALE: 'Nam', FEMALE: 'Nữ', OTHER: 'Khác' }
const TRACK_LABELS: Record<string, string> = {
  NATURAL_SCIENCES: 'Khoa học tự nhiên',
  SOCIAL_SCIENCES: 'Khoa học xã hội',
  COMBINED: 'Tổ hợp',
}

function UserDetailDialog(props: UserDetailDialogProps) {
  // Editing state belongs to one account: a different user starts in view mode.
  return <UserDetail key={props.user?.id ?? 'none'} {...props} />
}

function UserDetail({
  user,
  loading,
  canGrantRoles,
  grantingRoles = false,
  canEditProfile,
  savingProfile = false,
  onClose,
  onSaveRole,
  onSaveProfile,
  teacherView,
}: UserDetailDialogProps) {
  const { profile: viewer } = useCurrentUser()
  const showContacts = !teacherView
  const student = user?.studentProfile
  const isStudent = user?.role === 'STUDENT'
  // Subject permissions are granted by administrators and managers, to staff-side accounts only.
  const showSubjectTab = !!user && !isStudent && (viewer?.role === 'ADMINISTRATOR' || viewer?.role === 'MANAGER')
  // A teacher's live classes are hosted on the Zoom user the center gives them; only administrators change it.
  const showZoomTab =
    user?.role === 'TEACHER' && (viewer?.role === 'ADMINISTRATOR' || viewer?.role === 'MANAGER' || viewer?.role === 'STAFF')
  const showDocumentsTab = showZoomTab
  // Class thumbnails show the teacher's full-body cutout; administrators and managers set it, as the API allows.
  const showPortraitTab = showZoomTab && !teacherView
  const canEditPortrait = viewer?.role === 'ADMINISTRATOR' || viewer?.role === 'MANAGER'
  const showMentorTab =
    user?.role === 'MENTOR' && (viewer?.role === 'ADMINISTRATOR' || viewer?.role === 'MANAGER' || viewer?.role === 'STAFF')
  const showDiagnosticTab =
    isStudent && (Boolean(teacherView) || viewer?.role === 'ADMINISTRATOR' || viewer?.role === 'MANAGER' || viewer?.role === 'STAFF')
  const [tab, setTab] = useState<UserTab>('overview')
  const busy = grantingRoles || savingProfile
  const [editing, setEditing] = useState(false)
  const [editingRole, setEditingRole] = useState(false)
  // Changing the role sits beside the profile summary, not in a tab of its own.
  const manageable = !!user && mayManageAccount(viewer?.role, user.role)
  const canChangeRole = !teacherView && canGrantRoles && manageable && !!onSaveRole && !!user && !isStudent && !editing
  const [draft, setDraft] = useState({ firstName: '', lastName: '', email: '', phone: '' })
  const [error, setError] = useState('')

  // "Khóa học đang học" is a read on the enrollment console, so it needs that permission.
  const showEnrollments = !teacherView && user?.role === 'STUDENT' && !!viewer && can(viewer.role, 'ENROLLMENT_READ')
  const enrollments = useScheduleResource(showEnrollments && user ? `user-enrollments:${user.id}` : null, () =>
    getAdminEnrollments({ studentId: user!.id, status: 'ACTIVE', size: 20 })
  )

  const startEditing = () => {
    if (!user) return
    setDraft({
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
      email: user.email,
      phone: user.phone ?? '',
    })
    setError('')
    setEditingRole(false)
    setEditing(true)
  }

  const trimmed = {
    firstName: draft.firstName.trim(),
    lastName: draft.lastName.trim(),
    email: draft.email.trim(),
    phone: draft.phone.trim(),
  }
  const dirty =
    !!user &&
    (trimmed.firstName !== (user.firstName ?? '').trim() ||
      trimmed.lastName !== (user.lastName ?? '').trim() ||
      trimmed.email.toLowerCase() !== user.email.toLowerCase() ||
      trimmed.phone !== (user.phone ?? '').trim())
  const complete = Boolean(trimmed.firstName && trimmed.lastName && trimmed.email)

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!user || !onSaveProfile || !dirty || !complete || busy) return
    setError('')
    try {
      await onSaveProfile(user, trimmed)
      setEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu tài khoản.')
    }
  }

  const courseTitles = (enrollments.data?.content ?? []).map((item) => item.courseTitle)
  const learningCourses = teacherView?.courseTitle ?? (courseTitles.length
    ? courseTitles.slice(0, LISTED_COURSES).join(', ') +
      (courseTitles.length > LISTED_COURSES ? ` +${courseTitles.length - LISTED_COURSES}` : '')
    : null)

  const footer = editing ? (
    <>
      <Button appearance="outline" onClick={() => setEditing(false)} disabled={savingProfile}>
        Hủy
      </Button>
      <Button type="submit" disabled={!dirty || !complete || savingProfile}>
        {savingProfile ? 'Đang lưu...' : 'Lưu thông tin'}
      </Button>
    </>
  ) : (
    <Button appearance="outline" onClick={onClose} disabled={busy}>
      Đóng
    </Button>
  )

  return (
    <ConsoleDialog
      open={Boolean(user)}
      onClose={onClose}
      title={teacherView ? 'Hồ sơ học viên' : 'Chi tiết tài khoản'}
      maxWidth={1120}
      height={840}
      dismissable={!busy}
      onSubmit={editing ? (event) => void save(event) : undefined}
      footer={footer}
    >
      {loading ? <UserDetailSkeleton /> : teacherView?.loadError ?? (user ? (
        <div className={styles.layout}>
          <aside className={`${styles.sidebar} flex flex-col items-center gap-4 text-center`}>
            <Avatar className="size-28 text-3xl">
              {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt="" />}
              <AvatarFallback className="border border-border-secondary-alt bg-background-gray-secondary_alt">
                {getInitials(user)}
              </AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 max-w-full flex-col gap-1">
              <h3 className="text-lg leading-6 font-medium break-words text-text-primary">{getUserName(user)}</h3>
              {showContacts && <p className="text-sm break-all text-text-tertiary">{user.email}</p>}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {(!canChangeRole || !editingRole) && <RoleBadge role={user.role} />}
              {canChangeRole && !editingRole && (
                <IconAction label="Đổi vai trò" icon={Pencil} onClick={() => setEditingRole(true)} />
              )}
              <Status tone={getStatusTone(user.status ?? 'PENDING')}>{STATUS_LABELS[user.status ?? 'PENDING']}</Status>
            </div>
            {canChangeRole && editingRole && onSaveRole && (
              <RoleEditor key={`${user.id}:${user.role}`} user={user} saving={grantingRoles} onSave={onSaveRole}
                onClose={() => setEditingRole(false)} />
            )}
            {!teacherView && canEditProfile && manageable && onSaveProfile && !editing && (
              <Button appearance="outline" onClick={startEditing} disabled={busy} className="w-full">
                Sửa thông tin
              </Button>
            )}
            <dl className="w-full border-t border-card-border pt-4 text-left">
              <dt className="text-xs text-text-tertiary">Đăng nhập gần nhất</dt>
              <dd className="mt-1 text-sm font-medium text-text-primary">
                <DateTime value={user.lastLoginAt} />
              </dd>
              <dt className="mt-3 text-xs text-text-tertiary">Tham gia</dt>
              <dd className="mt-1 text-sm font-medium text-text-primary">
                <DateTime value={user.createdAt} absolute />
              </dd>
            </dl>
          </aside>

          <div className="min-w-0">
            {editing ? (
            <fieldset className="flex flex-col gap-4" disabled={savingProfile}>
              <legend className="sr-only">Sửa thông tin tài khoản</legend>
              <p className="text-xs leading-5 text-text-tertiary">
                Đổi email sẽ đặt lại xác thực và kết thúc các phiên đăng nhập của tài khoản này. Vai trò và trạng thái có mục riêng.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Họ">
                  <input
                    value={draft.firstName}
                    maxLength={100}
                    required
                    className={fieldControlClass}
                    onChange={(event) => setDraft((current) => ({ ...current, firstName: event.target.value }))}
                    placeholder="Nhập họ"
                  />
                </FormField>
                <FormField label="Tên">
                  <input
                    value={draft.lastName}
                    maxLength={100}
                    required
                    className={fieldControlClass}
                    onChange={(event) => setDraft((current) => ({ ...current, lastName: event.target.value }))}
                    placeholder="Nhập tên"
                  />
                </FormField>
                <FormField label="Email">
                  <input
                    type="email"
                    value={draft.email}
                    maxLength={255}
                    required
                    className={fieldControlClass}
                    onChange={(event) => setDraft((current) => ({ ...current, email: event.target.value }))}
                    placeholder="ten@email.com"
                  />
                </FormField>
              </div>
              <DetailSection title="Tùy chọn thêm">
                <FormField label="Số điện thoại" hint="Để trống nếu chưa có.">
                  <input
                    value={draft.phone}
                    maxLength={20}
                    className={fieldControlClass}
                    onChange={(event) => setDraft((current) => ({ ...current, phone: event.target.value }))}
                    placeholder="Ví dụ: 0912345678"
                  />
                </FormField>
              </DetailSection>
              {error && <p role="alert" className="text-sm text-badge-danger-text">{error}</p>}
            </fieldset>
            ) : (
              <ConsoleTabs value={tab} onValueChange={(value) => setTab(value as UserTab)}>
                <ConsoleTabsList aria-label="Thông tin tài khoản">
                  <ConsoleTabsTrigger value="overview">Tổng quan</ConsoleTabsTrigger>
                  {isStudent && <ConsoleTabsTrigger value="learning">Học tập</ConsoleTabsTrigger>}
                  {showDiagnosticTab && <ConsoleTabsTrigger value="diagnostic">Năng lực &amp; Lộ trình</ConsoleTabsTrigger>}
                  {isStudent && <ConsoleTabsTrigger value="profile">Hồ sơ</ConsoleTabsTrigger>}
                  {showMentorTab && <ConsoleTabsTrigger value="mentor">Hồ sơ Mentor</ConsoleTabsTrigger>}
                  {showZoomTab && <ConsoleTabsTrigger value="zoom">Zoom</ConsoleTabsTrigger>}
                  {showDocumentsTab && <ConsoleTabsTrigger value="documents">Giấy tờ</ConsoleTabsTrigger>}
                  {showPortraitTab && <ConsoleTabsTrigger value="portrait">Ảnh toàn thân</ConsoleTabsTrigger>}
                  {showSubjectTab && <ConsoleTabsTrigger value="subjects">Chuyên môn</ConsoleTabsTrigger>}
                  <ConsoleTabsTrigger value="system">Hệ thống</ConsoleTabsTrigger>
                </ConsoleTabsList>

                <div className="min-h-72">
                  <ConsoleTabsContent value="overview">
                    <FactGrid
                      facts={[
                        { label: 'Họ', value: user.firstName },
                        { label: 'Tên', value: user.lastName },
                        { label: 'Tên hiển thị', value: user.displayName },
                        ...(showContacts ? [
                          { label: 'Email', value: user.email },
                          { label: 'Số điện thoại', value: user.phone },
                          { label: 'Xác thực email', value: user.emailVerified ? 'Đã xác thực' : 'Chưa xác thực' },
                        ] : []),
                        { label: 'Giới thiệu', value: user.bio, wide: true },
                      ]}
                    />
                  </ConsoleTabsContent>

                  {isStudent && (
                    <ConsoleTabsContent value="learning">
                      <FactGrid
                        facts={[
                          { label: 'Khóa học đang học', value: learningCourses, wide: true },
                          { label: 'Kỳ thi mục tiêu', value: student?.targetExam },
                          { label: 'Điểm mục tiêu', value: student?.targetScore },
                          { label: 'Trường mục tiêu', value: student?.targetUniversity },
                          { label: 'Ngành mục tiêu', value: student?.targetMajor },
                          { label: 'Môn cần cải thiện', value: student?.selfReportedWeakCategoryName },
                          { label: 'Môn tự tin nhất', value: student?.selfReportedStrongCategoryName },
                        ]}
                      />
                      {teacherView && <div className="mt-6">{teacherView.courseProgress}</div>}
                    </ConsoleTabsContent>
                  )}

                  {showDiagnosticTab && (
                    <ConsoleTabsContent value="diagnostic">
                      <StudentLearningDiagnosticPanel studentId={user.id} active={tab === 'diagnostic'} teacherCourseId={teacherView?.courseId} />
                    </ConsoleTabsContent>
                  )}

                  {isStudent && (
                    <ConsoleTabsContent value="profile">
                      <FactGrid
                        facts={[
                          { label: 'Ngày sinh', value: student?.dateOfBirth && <DateTime value={student.dateOfBirth} absolute /> },
                          { label: 'Giới tính', value: student?.gender && (GENDER_LABELS[student.gender] ?? student.gender) },
                          { label: 'Tỉnh/thành', value: student?.province },
                          ...(showContacts ? [{ label: 'Địa chỉ', value: student?.address }] : []),
                          { label: 'Trường', value: student?.schoolName },
                          { label: 'Lớp', value: student?.grade },
                          { label: 'Khối/ban', value: student?.academicTrack && (TRACK_LABELS[student.academicTrack] ?? student.academicTrack) },
                          { label: 'Năm tốt nghiệp', value: student?.graduationYear },
                        ]}
                      />
                    </ConsoleTabsContent>
                  )}

                  {showZoomTab && (
                    <ConsoleTabsContent value="zoom">
                      <TeacherZoomPanel userId={user.id} />
                    </ConsoleTabsContent>
                  )}

                  {showDocumentsTab && (
                    <ConsoleTabsContent value="documents">
                      <TeacherDocumentsPanel teacherId={user.id} />
                    </ConsoleTabsContent>
                  )}

                  {showPortraitTab && (
                    <ConsoleTabsContent value="portrait">
                      <TeacherPortraitPanel teacherId={user.id} portraitUrl={user.portraitUrl} canEdit={canEditPortrait} />
                    </ConsoleTabsContent>
                  )}

                  {showMentorTab && (
                    <ConsoleTabsContent value="mentor">
                      <MentorProfilePanel userId={user.id} canEdit={viewer?.role === 'ADMINISTRATOR' || viewer?.role === 'MANAGER'} />
                    </ConsoleTabsContent>
                  )}

                  {showSubjectTab && (
                    <ConsoleTabsContent value="subjects">
                      <SubjectScopeEditor key={`${user.id}:${user.role}`} userId={user.id} role={user.role} />
                    </ConsoleTabsContent>
                  )}

                  <ConsoleTabsContent value="system">
                    <FactGrid
                      facts={[
                        { label: 'Múi giờ', value: user.timezone },
                        { label: 'Ngôn ngữ', value: user.language },
                      ]}
                    />
                    <SystemInfo id={user.id} createdAt={user.createdAt} updatedAt={user.updatedAt} />
                  </ConsoleTabsContent>
                </div>
              </ConsoleTabs>
            )}
          </div>
        </div>
      ) : null)}
    </ConsoleDialog>
  )
}

export default UserDetailDialog
