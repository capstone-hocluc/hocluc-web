import { lazy, Suspense, useEffect, useState } from 'react'
import Button from '../console/button'
import ConsoleShell from '../console/console-shell'
import { RefreshCw } from '../console/icons'
import Notice from '../console/notice'
import ProfilePage, { type ProfileTab } from '../console/profile-page'
import SchedulingPageFallback from '../console/schedule/scheduling-page-fallback'
import TeacherDocumentsLockScreen from '../console/teacher-documents/TeacherDocumentsLockScreen'
import TeacherLockCheckSkeleton from '../console/teacher-documents/TeacherLockCheckSkeleton'
import { useTeacherDocuments } from '../../hooks/useTeacherDocuments'
import { buildNavSections, canAccessPage, sidebarPage } from '../../lib/console-nav'
import type { CourseAdmin } from '../../services/courseAdminService'
import { DashboardActions, RoleDashboardWelcome } from '../common/DashboardWelcome'
import TeacherCourses from './TeacherCourses'
import TeacherDashboardOverview from './TeacherDashboardOverview'

const TeacherSchedulePage = lazy(() => import('../../pages/teacher/TeacherSchedulePage'))
const TeacherLiveBookingPage = lazy(() => import('../../pages/teacher/TeacherLiveBookingPage'))
const TeacherKpiPage = lazy(() => import('../../pages/teacher/TeacherKpiPage'))

interface TeacherDashboardProps {
  page?: string
  onNavigate?: (page: string) => void
  onRedirectHome?: () => void
  onLogout?: () => void
  logoutLoading?: boolean
}

function TeacherDashboard({
  page = 'dashboard',
  onNavigate,
  onRedirectHome,
  onLogout,
  logoutLoading = false,
}: TeacherDashboardProps) {
  const linkedCourseId =
    page === 'courses' ? new URLSearchParams(window.location.search).get('courseId') : null
  const [view, setView] = useState(page)
  const [profileTab, setProfileTab] = useState<ProfileTab | undefined>(() =>
    new URLSearchParams(window.location.search).get('tab') === 'documents' ? 'documents' : undefined
  )
  const [selectedCourse, setSelectedCourse] = useState<Pick<CourseAdmin, 'id' | 'title'> | null>(
    () => (linkedCourseId ? { id: linkedCourseId, title: 'Khóa học' } : null)
  )
  const docs = useTeacherDocuments()

  const activePage = onNavigate ? page : view
  const allowed = activePage === 'profile' || canAccessPage('TEACHER', activePage)

  useEffect(() => {
    if (!allowed) onRedirectHome?.()
  }, [allowed, onRedirectHome])

  if (!allowed) return null

  const openCourses = () => {
    setSelectedCourse(null)
    if (onNavigate) onNavigate('courses')
    else setView('courses')
  }

  const openCourse = (course: CourseAdmin) => {
    setSelectedCourse(course)
    setView('courses')
  }

  const navigate = (key: string) => {
    if (key === 'profile') setProfileTab(undefined)
    if (onNavigate) {
      onNavigate(key)
    } else {
      setView(key)
      if (key === 'dashboard') setSelectedCourse(null)
    }
  }

  const openDocuments = () => {
    setProfileTab('documents')
    if (onNavigate) {
      window.dispatchEvent(
        new CustomEvent('hl-navigate', { detail: { path: '/console/teacher/profile?tab=documents' } })
      )
    } else {
      setView('profile')
    }
  }

  const sections = buildNavSections('TEACHER')

  const renderContent = () => {
    if (activePage === 'profile') {
      return <ProfilePage key={profileTab ?? 'default'} initialTab={profileTab} />
    }
    if (docs.status === 'idle' || docs.status === 'loading') {
      return <TeacherLockCheckSkeleton />
    }
    if (docs.status === 'error' || !docs.overview) {
      return (
        <Notice tone="danger">
          <span>{docs.errorMessage || 'Không kiểm tra được trạng thái giấy tờ giảng viên.'}</span>
          <Button size="sm" appearance="outline" onClick={() => void docs.reload()}>
            <RefreshCw size={14} />
            Thử lại
          </Button>
        </Notice>
      )
    }
    if (!docs.overview.complete) {
      return (
        <TeacherDocumentsLockScreen
          missingTypes={docs.overview.missingTypes}
          onOpenDocuments={openDocuments}
        />
      )
    }

    if (activePage === 'schedule') {
      return (
        <Suspense fallback={<SchedulingPageFallback title="Lịch dạy" />}>
          <TeacherSchedulePage />
        </Suspense>
      )
    }
    if (activePage === 'live-booking') {
      return (
        <Suspense fallback={<SchedulingPageFallback title="Nhận ca" />}>
          <TeacherLiveBookingPage />
        </Suspense>
      )
    }
    if (activePage === 'kpi') {
      return (
        <Suspense fallback={<SchedulingPageFallback title="Chỉ số dạy" />}>
          <TeacherKpiPage />
        </Suspense>
      )
    }
    if (activePage === 'dashboard') {
      return (
        <>
          <RoleDashboardWelcome role="TEACHER" />
          <TeacherDashboardOverview onNavigate={navigate} />
          <DashboardActions role="TEACHER" onNavigate={navigate} />
        </>
      )
    }
    return (
      <TeacherCourses
        selectedCourse={selectedCourse}
        onOpenCourse={openCourse}
        onBack={openCourses}
      />
    )
  }

  return (
    <ConsoleShell
      sections={sections}
      activeKey={sidebarPage('TEACHER', activePage)}
      onNavigate={navigate}
      onOpenProfile={() => navigate('profile')}
      onLogout={() => onLogout?.()}
      logoutLoading={logoutLoading}
    >
      <div className="flex flex-col gap-5">{renderContent()}</div>
    </ConsoleShell>
  )
}

export default TeacherDashboard
