import { lazy, Suspense } from 'react'
import { DashboardActions, RoleDashboardWelcome } from '../common/DashboardWelcome'
import MentorChatScreen from './screens/MentorChatScreen'
import MentorAssignedStudentsScreen from './screens/MentorAssignedStudentsScreen'
import ChatAssignmentScreen from './screens/ChatAssignmentScreen'
import ChatFeatureGate from '../chat-feature-gate'
import ConsoleShell from '../console/console-shell'
import ProfilePage from '../console/profile-page'
import { ComingSoonPage, ForbiddenPage, NotFoundPage } from '../console/access-states'
import AdminOverview from '../admin/AdminOverview'
import UserManagement from '../admin/UserManagement'
import ManagementCourseList from './ManagementCourseList'
import MasterDataManagement from './master-data/master-data-management'
import ExamYearManagement from './crud/exam-year-management'
import CourseLabelManagement from './crud/course-label-management'
import CourseTrackManagement from './crud/course-track-management'
import TeacherDocumentsManagement from './teacher-documents/TeacherDocumentsManagement'
import VideoLibraryScreen from './video-library/video-library-screen'
import LearningGoalManagement from './learning-goals/learning-goal-management'
import OrderManagement from './crud/order-management'
import CreditManagement from './crud/credit-management'
import RevenueManagement from './revenue/revenue-management'
import EnrollmentManagement from './crud/enrollment-management'
import ManagerOverview from './ManagerOverview'
import MentorOverview from './MentorOverview'
import SchedulingPageFallback from '../console/schedule/scheduling-page-fallback'
import type { ManagementRole } from './ManagementRouteGuard'
import { AdminAuditLog, MentorSolutionQueue } from './role-screens'
import QuizConsoleScreen from './quiz/QuizConsoleScreen'
import QuestionBankScreen from './question-bank/QuestionBankScreen'
import AiAssistantWorkspace from './ai-assistant/AiAssistantWorkspace'
import { UserProfileButton } from '../console/layout/user-profile'
import AiSettingsScreen from './ai-settings/AiSettingsScreen'
import SePaySettingsScreen from './system-settings/SePaySettingsScreen'
import EmailSettingsScreen from './system-settings/EmailSettingsScreen'
import ZoomSettingsScreen from './system-settings/ZoomSettingsScreen'
import CreditSettingsScreen from './system-settings/CreditSettingsScreen'
import LiveClassSettingsScreen from './system-settings/LiveClassSettingsScreen'
import LiveQuotaScreen from './live-quota/LiveQuotaScreen'
import LiveKpiScreen from './live-kpi/LiveKpiScreen'
import ManagerWeekBoard from './live-grid/ManagerWeekBoard'
import SlotTemplatesScreen from './live-grid/SlotTemplatesScreen'
import PageHeading from '../console/page-heading'
import ConfidenceSettingsScreen from './system-settings/ConfidenceSettingsScreen'
import { isQuizPage, quizMenuPage } from '../../lib/console-routes'
import {
  buildNavSections,
  canAccessPage,
  canWrite,
  findNavItem,
  isKnownPage,
  navLabel,
  pageTabs,
  sidebarPage,
} from '../../lib/console-nav'
import { PageTabs, PageTabsList } from '../console/page-tabs'
import { roleHome } from '../../lib/role-home'

const SchedulingPage = lazy(() => import('../../pages/management/SchedulingPage'))

interface ManagementScreenProps {
  role: ManagementRole
  page: string
  onNavigate: (page: string) => void
  conversationId?: string
  onSelectConversation?: (id?: string) => void
}

/**
 * The screen for one console page. Pages the role has no menu entry for render the
 * shared 403 page, or the 404 page when no role has one; entries without a screen yet render "Đang phát triển".
 * TeacherDashboard renders the pages it shares with other roles through this too.
 */
export function ManagementScreen({
  role,
  page,
  onNavigate,
  conversationId,
  onSelectConversation = () => undefined,
}: ManagementScreenProps) {
  const item = findNavItem(role, quizMenuPage(page))
  if (!item) return isKnownPage(quizMenuPage(page)) ? <ForbiddenPage /> : <NotFoundPage />
  if (item.soon) return <ComingSoonPage title={navLabel(role, item)} />
  const readOnly = !canWrite(role, page)

  if (isQuizPage(page)) return <QuizConsoleScreen role={role} page={page} onNavigate={onNavigate} />

  // Pages that share a sidebar entry carry its name and show a tab row under the heading.
  const tabs = pageTabs(role, page)
  const title = navLabel(role, (tabs.length > 0 && findNavItem(role, tabs[0].page)) || item)
  const navigation = tabs.length > 0 ? <PageTabsList tabs={tabs} label={title} /> : undefined
  const screen = renderScreen()
  if (!tabs.length) return screen
  return (
    <PageTabs
      value={tabs.some((tab) => tab.page === page) ? page : tabs[0].page}
      onNavigate={onNavigate}
    >
      {screen}
    </PageTabs>
  )

  function renderScreen() {
    switch (page) {
      case 'confidence-settings':
        return <ConfidenceSettingsScreen />
      case 'credit-settings':
        return <CreditSettingsScreen />
      case 'live-class-settings':
        return <LiveClassSettingsScreen />
      case 'zoom-settings':
        return <ZoomSettingsScreen />
      case 'email-settings':
        return <EmailSettingsScreen />
      case 'sepay-settings':
        return <SePaySettingsScreen />
      case 'ai-settings':
        return <AiSettingsScreen />
      case 'dashboard':
        return (
          <>
            <RoleDashboardWelcome role={role} />
            {role === 'MANAGER' ? (
              <ManagerOverview onNavigate={onNavigate} />
            ) : role !== 'MENTOR' ? (
              <AdminOverview
                onNavigate={onNavigate}
                areaLabel={role === 'ADMINISTRATOR' ? 'quản trị' : 'vận hành'}
              />
            ) : (
              <MentorOverview />
            )}
            <DashboardActions role={role} onNavigate={onNavigate} />
          </>
        )
      case 'users':
        return (
          <UserManagement
            audience="staff"
            title={title}
            readOnly={readOnly}
            canCreateUsers={role === 'ADMINISTRATOR' || role === 'MANAGER'}
          />
        )
      case 'teacher-documents':
        return <TeacherDocumentsManagement title={title} canManageTypes={role === 'ADMINISTRATOR' || role === 'MANAGER'} />
      case 'learners':
        return (
          <UserManagement
            audience="students"
            title={title}
            navigation={navigation}
            readOnly={readOnly}
            canCreateUsers={role === 'ADMINISTRATOR' || role === 'MANAGER'}
          />
        )
      case 'audit-log':
        return <AdminAuditLog />
      case 'question-bank':
        return <QuestionBankScreen title={title} readOnly={readOnly} onNavigate={onNavigate} />
      case 'taxonomy':
        return (
          <MasterDataManagement
            title={title}
            reader={readOnly}
            role={role}
            onBack={
              canAccessPage(role, 'question-bank') ? () => onNavigate('question-bank') : undefined
            }
          />
        )
      case 'exam-years':
        return <ExamYearManagement readOnly={readOnly} title={title} navigation={navigation} />
      case 'course-labels':
        return <CourseLabelManagement readOnly={readOnly} title={title} navigation={navigation} />
      case 'course-tracks':
        return <CourseTrackManagement readOnly={readOnly} title={title} navigation={navigation} />
      case 'video-library':
        return <VideoLibraryScreen readOnly={readOnly} title={title} navigation={navigation} />
      case 'learning-goals':
        return <LearningGoalManagement />
      // The old subject page is the same merged screen; its URL keeps working.
      case 'categories':
      case 'courses':
        return <ManagementCourseList readOnly={readOnly} title={title} navigation={navigation} />
      case 'schedules':
        return (
          <Suspense fallback={<SchedulingPageFallback title={title} />}>
            <SchedulingPage
              role={role === 'ADMINISTRATOR' || role === 'MANAGER' ? role : 'STAFF'}
              navigation={navigation}
            />
          </Suspense>
        )
      case 'live-weeks':
        if (role === 'ADMINISTRATOR') {
          return (
            <Suspense fallback={<SchedulingPageFallback title={title} />}>
              <SchedulingPage role={role} navigation={navigation} />
            </Suspense>
          )
        }
        return (
          <>
            <PageHeading title={title} />
            {navigation}
            <ManagerWeekBoard
              readOnly={readOnly}
              quotasHref={roleHome(role).replace('/dashboard', '/live-quotas')}
              slotsHref={roleHome(role).replace('/dashboard', '/live-slots')}
            />
          </>
        )
      case 'live-slots':
        return (
          <>
            <PageHeading title={title} />
            {navigation}
            <SlotTemplatesScreen readOnly={readOnly} />
          </>
        )
      case 'live-quotas':
        return <LiveQuotaScreen title={title} navigation={navigation} readOnly={readOnly} />
      case 'live-kpi':
        return <LiveKpiScreen title={title} navigation={navigation} />
      case 'students':
        return <MentorAssignedStudentsScreen />
      case 'enrollments':
        return <EnrollmentManagement readOnly={readOnly} title={title} navigation={navigation} />
      case 'orders':
        return (
          // Confirming a payment by hand is for an administrator or a manager, as on the backend.
          <OrderManagement
            readOnly={readOnly}
            canConfirm={role === 'ADMINISTRATOR' || role === 'MANAGER'}
            title={title}
            navigation={navigation}
          />
        )
      case 'revenue':
        return <RevenueManagement title={title} />
      case 'credits':
        return (
          // Staff reads this screen; administrators and managers change everything on it, as on the backend.
          <CreditManagement
            title={title}
            navigation={navigation}
            canEditPacks={role === 'ADMINISTRATOR' || role === 'MANAGER'}
            canAdjust={role === 'ADMINISTRATOR' || role === 'MANAGER'}
            canGrant={role === 'ADMINISTRATOR' || role === 'MANAGER'}
            canEditStreak={role === 'ADMINISTRATOR' || role === 'MANAGER'}
          />
        )
      case 'solution-queue':
        return <MentorSolutionQueue />
      case 'chat':
        return (
          <ChatFeatureGate console>
            <MentorChatScreen
              conversationId={conversationId}
              onSelectConversation={onSelectConversation}
            />
          </ChatFeatureGate>
        )
      case 'chat-queue':
      case 'chat-monitoring':
        return (
          <ChatFeatureGate console>
            <ChatAssignmentScreen
              role={role}
              conversationId={conversationId}
              onSelectConversation={onSelectConversation}
            />
          </ChatFeatureGate>
        )
      default:
        return <ComingSoonPage title={title} />
    }
  }
}

interface ManagementDashboardProps {
  role: ManagementRole
  page: string
  onNavigate: (page: string) => void
  onLogout: () => void
  logoutLoading: boolean
  conversationId?: string
  onSelectConversation: (id?: string) => void
}

function ManagementDashboard({
  role,
  page,
  onNavigate,
  onLogout,
  logoutLoading,
  conversationId,
  onSelectConversation,
}: ManagementDashboardProps) {
  // The assistant is its own full-screen workspace, outside the console chrome.
  if (page === 'ai-assistant' && canAccessPage(role, page)) {
    return (
      <AiAssistantWorkspace
        onBack={() => onNavigate('question-bank')}
        // The backend lets staff and above load a paper (it costs tokens); a teacher only opens loaded ones.
        canImport={role === 'STAFF' || role === 'MANAGER' || role === 'ADMINISTRATOR'}
        backHref={roleHome(role).replace('/dashboard', '/question-bank')}
        // The exam editor is laid out as this workspace is: the list on the left opens an exam there.
        onOpenExam={
          canAccessPage(role, 'mock-exams') && role !== 'TEACHER'
            ? (id) => onNavigate(`mock-exams-edit-${id}`)
            : undefined
        }
        account={
          <UserProfileButton onOpenProfile={() => onNavigate('profile')} onLogout={onLogout} logoutLoading={logoutLoading} />
        }
      />
    )
  }

  return (
    <ConsoleShell
      sections={buildNavSections(role)}
      activeKey={sidebarPage(role, page)}
      onNavigate={onNavigate}
      onOpenProfile={() => onNavigate('profile')}
      onLogout={onLogout}
      logoutLoading={logoutLoading}
    >
      {page === 'profile' ? (
        <ProfilePage />
      ) : (
        <ManagementScreen
          role={role}
          page={page}
          onNavigate={onNavigate}
          conversationId={conversationId}
          onSelectConversation={onSelectConversation}
        />
      )}
    </ConsoleShell>
  )
}
export default ManagementDashboard
