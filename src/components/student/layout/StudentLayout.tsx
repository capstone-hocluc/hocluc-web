import LearningProfileFlow from '../onboarding/LearningProfileFlow'
import { type ReactNode, useEffect, useState } from 'react'
import StudentSidebar from './StudentSidebar'
import StudentTopbar from './StudentTopbar'
import { useCurrentUser, useHydrateCurrentUser } from '../../../hooks/useCurrentUser'
import { useLearnerTheme } from '../../../hooks/useLearnerTheme'
import { useTransientMessage } from '../../../hooks/useTransientMessage'
import StudentToast from '../common/StudentToast'
import CourseTutorMascot from '../course/CourseTutorMascot'
import { useCredits } from '../../../lib/credits'
import { getAccessToken } from '../../../lib/api'
import { getStudentNavKeyForPath } from '../../../lib/studentNav'
import { isStudentAssessmentsPath, studentRoutes } from '../../../lib/studentRoutes'
import { cn } from '../../../lib/cn'
import styles from './StudentLayout.module.css'

interface StudentLayoutProps {
  currentPath: string
  onNavigate: (path: string) => void
  onOpenTutor?: () => void
  onLogout?: () => void
  logoutLoading?: boolean
  children: ReactNode
}

// The one shell every /student/... screen renders inside (learning, courses,
// lessons, quizzes, results, review...): sticky topbar, icon-rail sidebar and
// the page area (`children` is the routed page). Pages never render their own
// header/sidebar; the sidebar highlight is derived from the current URL.
// While mounted it opts into the learner token set (student-theme.css), which
// also reaches portals such as menus and dialogs.
function StudentLayout({
  currentPath,
  onNavigate,
  onOpenTutor,
  onLogout,
  logoutLoading = false,
  children,
}: StudentLayoutProps) {
  const workspacePath = currentPath.split('?')[0]
  const isAccount = /^\/student\/(profile|wallet)\/?$/.test(workspacePath)
  const isChat = /^\/student\/chat(\/[^/]+)?\/?$/.test(workspacePath)
  // Taking a quiz: the page alone on screen, no topbar or sidebar to wander off through.
  const isExamRoom = /^\/student\/assessments\/quizzes\/[^/]+\/attempts\/[^/]+\/?$/.test(workspacePath)
  const isLesson = /^\/student\/courses\/[^/]+\/study\/lessons\/[^/]+\/?$/.test(workspacePath)
    || /^\/student\/assessments\/attempts\/[^/]+\/review\/?$/.test(workspacePath)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(max-width: 760px)')
    const onChange = () => {
      if (!query.matches) setMobileNavigationOpen(false)
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])
  const { message, show: notify } = useTransientMessage()
  // The one place that restores the signed-in user after F5; the topbar only reads it.
  useHydrateCurrentUser()
  const { profile, status } = useCurrentUser()
  const credits = useCredits()

  useLearnerTheme()

  if (isExamRoom) {
    return (
      <div className={cn('dashboard-layout student-layout bg-app-bg text-text-heading', styles.examLayout)}>
        <main id="student-content" tabIndex={-1} className={styles.examMain}>{children}</main>
        <StudentToast message={message} />
      </div>
    )
  }

  return (
    <div
      className={cn(
        'dashboard-layout student-layout grid min-h-screen grid-rows-[72px_minmax(0,1fr)] bg-app-bg text-text-heading transition-[grid-template-columns] duration-250',
        sidebarCollapsed ? 'grid-cols-[80px_minmax(0,1fr)]' : 'grid-cols-[248px_minmax(0,1fr)]',
        'max-[1180px]:grid-cols-[80px_minmax(0,1fr)] max-[760px]:block',
        (isLesson || isAccount) && styles.lessonLayout
      )}
    >
      <a
        href="#student-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-90 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-3 focus:text-white"
      >
        Đến nội dung học tập
      </a>
      <StudentTopbar
        profile={profile}
        streak={credits.streak?.current ?? 0}
        balance={credits.balance?.available ?? null}
        onOpenWallet={() => onNavigate(studentRoutes.profile('wallet'))}
        profileLoading={status === 'loading' || (status === 'idle' && Boolean(getAccessToken()))}
        onToggleSidebar={() => setSidebarCollapsed((current) => !current)}
        sidebarCollapsed={sidebarCollapsed}
        onOpenNavigation={() => setMobileNavigationOpen(true)}
        mobileNavigationOpen={mobileNavigationOpen}
        onNavigateHome={() => onNavigate('/')}
        onNavigateLearningProfile={() => onNavigate(studentRoutes.learningProfile())}
        onNavigateProfile={() => onNavigate(studentRoutes.profile())}
        onLogout={onLogout}
        logoutLoading={logoutLoading}
        onNotify={notify}
      />
      <StudentSidebar
        activeKey={isStudentAssessmentsPath(window.history.state?.quizReturnTo) && /^\/student\/assessments\/(quizzes|attempts)\//.test(currentPath) ? 'assessments' : getStudentNavKeyForPath(currentPath)}
        onNavigate={onNavigate}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileNavigationOpen}
        onCloseMobile={() => setMobileNavigationOpen(false)}
      />
      <main
        id="student-content"
        tabIndex={-1}
        className={cn('col-start-2 row-start-2 min-w-0 px-8 pt-8 pb-12 max-[760px]:px-4 max-[760px]:pt-6 max-[760px]:pb-8', isLesson && styles.lessonMain, isAccount && styles.accountMain)}
      >
        <LearningProfileFlow currentPath={currentPath} onNavigate={onNavigate}>{children}</LearningProfileFlow>
      </main>
      {/* The tutor launcher floats over the bottom-right corner. The account pages and the Mentor chat fill the
          screen and keep their own controls there (the order pager, the send button), so it stays off them; a
          lesson places its own, and the tutor page is the tutor. */}
      {!/^\/student\/courses\/[^/]+\/study\/lessons\/[^/]+\/?$/.test(workspacePath) && workspacePath !== studentRoutes.tutor()
        && !isAccount && !isChat && onOpenTutor && (
        <CourseTutorMascot onOpenTutor={onOpenTutor} />
      )}
      <StudentToast message={message} />
    </div>
  )
}

export default StudentLayout
