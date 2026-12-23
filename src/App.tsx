import { roleHome } from './lib/role-home'
import { useCallback, useEffect, useRef, useState } from 'react'
import LandingPage from './pages/LandingPage'
import CourseCatalogPage from './pages/CourseCatalogPage'
import FreeExamsPage from './pages/FreeExamsPage'
import LessonVideosMockPage from './pages/mock/LessonVideosMockPage'
import AlertsMockPage from './pages/mock/AlertsMockPage'
import CourseDetailPage from './pages/course/CourseDetailPage'
import TeacherProfilePage from './pages/TeacherProfilePage'
import CartPage from './pages/cart/CartPage'
import CheckoutPage from './pages/checkout/CheckoutPage'
import MyOrdersPage from './pages/orders/MyOrdersPage'
import OrderDetailPage from './pages/orders/OrderDetailPage'
import PaymentResultPage from './pages/payment/PaymentResultPage'
import PaymentInstructionsPage from './pages/payment/PaymentInstructionsPage'
import AuthPage from './components/auth/AuthPage'
import StudentRouteGuard from './components/student/StudentRouteGuard'
import StudentRoutes from './pages/student/StudentRoutes'
import LiveRoomPage from './pages/LiveRoomPage'
import AdminLoginPage from './pages/AdminLoginPage'
import ManagementDashboard from './components/management/ManagementDashboard'
import ManagementRouteGuard, {
  type ManagementRole,
} from './components/management/ManagementRouteGuard'
import TeacherDashboard from './components/teacher/TeacherDashboard'
import { useCurrentUser } from './hooks/useCurrentUser'
import { logout } from './services/authService.ts'
import { getErrorMessage } from './lib/errors'
import { accessTokenRole, restoreCookieSession } from './lib/api'
import { showErrorToast } from './lib/toastBus'
import type { UserProfile } from './services/userService'
import { parseStudentRoute, studentRoutes, toStudentPath } from './lib/studentRoutes'
import { CONSOLE_LOGIN_PATH, TEACHER_SCHEDULE_PATH, isConsoleLoginPath, isConsolePath, quizPagePath, stripConsolePrefix, teacherLiveRoomId, toConsolePath } from './lib/console-routes'
import { NotFoundStatusPage } from './components/console/status-page'
import { isKnownPage } from './lib/console-nav'
import ThemeProvider from './components/common/ThemeProvider'
import { runWithUnsavedActionGuard } from './hooks/useUnsavedActionGuard'
import PurchaseGuard from './components/purchase/PurchaseGuard'
import { loginPathFor, safeAuthReturnTo } from './lib/auth-return-to'
import { pendingAuthEmail, setPendingAuthEmail } from './lib/auth-email'

const APP_HISTORY_INDEX = '__hoclucNavigationIndex'

function getAppHistoryIndex(state: unknown): number | null {
  if (!state || typeof state !== 'object') return null
  const value = (state as Record<string, unknown>)[APP_HISTORY_INDEX]
  return typeof value === 'number' && Number.isInteger(value) ? value : null
}

function withAppHistoryIndex(state: unknown, index: number): Record<string, unknown> {
  const currentState =
    state && typeof state === 'object' ? (state as Record<string, unknown>) : {}
  return { ...currentState, [APP_HISTORY_INDEX]: index }
}

function replaceHistoryEntry(path: string) {
  const index = getAppHistoryIndex(window.history.state) ?? 0
  window.history.replaceState(withAppHistoryIndex(window.history.state, index), '', path)
}

function App() {
  const { clearCurrentUser, loadCurrentUser } = useCurrentUser()
  useEffect(() => {
    void restoreCookieSession().then(token => token ? loadCurrentUser() : null).catch(() => {})
  }, [loadCurrentUser])
  const getAuthMode = useCallback(() => {
    const rawPath = window.location.pathname.replace(/\/$/, '')
    if (isConsoleLoginPath(rawPath)) {
      if (rawPath !== CONSOLE_LOGIN_PATH) replaceHistoryEntry(`${CONSOLE_LOGIN_PATH}${window.location.search}`)
      return 'management-login'
    }
    const path = stripConsolePrefix(rawPath)
    if (teacherLiveRoomId(path)) return 'teacher-live-room'
    // Breadcrumb "Trang chủ" links to the bare area (/console/manager); it opens that area's dashboard.
    const areaRoot = path.match(/^\/(admin|staff|manager|mentor|teacher)$/)
    if (areaRoot) {
      replaceHistoryEntry(`/console/${areaRoot[1]}/dashboard${window.location.search}`)
      return `${areaRoot[1]}-dashboard`
    }
    const quizRoute = path.match(/^\/(admin|staff|manager|mentor)\/(quizzes|mock-exams|placements)(?:\/(new|[0-9a-f-]+)(?:\/(edit))?)?$/i)
    if (quizRoute) {
      const [, area, screen, target, edit] = quizRoute
      const page = !target ? screen : target === 'new' ? `${screen}-new` : `${screen}-${edit ? 'edit' : 'view'}-${target}`
      return `${area}-${page}`
    }
    const profileMatch = path.match(/^\/(admin|staff|manager|mentor|teacher)\/profile$/)
    if (profileMatch) return `${profileMatch[1]}-profile`
    if (path === '/staff/dashboard') return 'staff-dashboard'
    if (path === '/admin/users') return 'admin-users'
    if (path === '/admin/dashboard') return 'admin-dashboard'
    if (path === '/manager/dashboard') return 'manager-dashboard'
    if (path === '/manager/courses') return 'manager-courses'
    if (path === '/manager/students') return 'manager-students'
    if (path === '/manager/enrollments') return 'manager-enrollments'
    if (path === '/manager/schedules') return 'manager-schedules'
    if (path === '/manager/tuition') return 'manager-tuition'
    if (path === '/manager/invoices') return 'manager-invoices'
    if (path === '/manager/payments') return 'manager-payments'
    if (path === '/manager/batches') return 'manager-batches'
    if (path === '/mentor/dashboard') return 'mentor-dashboard'
  if (path === '/teacher/dashboard') return 'teacher-dashboard'
    if (path === '/teacher/schedule') return 'teacher-schedule'
    if (path === '/teacher/availability') return 'teacher-availability'
    if (path === '/staff/students') return 'staff-students'
    if (path === '/staff/enrollments') return 'staff-enrollments'
    if (path === '/staff/schedules') return 'staff-schedules'
    if (path === '/staff/tuition') return 'staff-tuition'
    if (path === '/staff/invoices') return 'staff-invoices'
    if (path === '/staff/payments') return 'staff-payments'
    if (path === '/staff/batches') return 'staff-batches'
    if (path === '/staff/users') return 'staff-users'
    const rolePage = path.match(/^\/(admin|staff|manager|mentor|teacher)\/([a-z-]+)$/)
    if (rolePage) {
      const [, area, page] = rolePage
      if (area === 'teacher' && (!isKnownPage(page) || ['quizzes', 'mock-exams', 'placements'].includes(page))) return null
      return `${area}-${page}`
    }
    if (path === '/onboarding') return null
    if (path === '/verify-email') return 'verify-email'
    if (path === '/forgot-password') return 'forgot-password'
    if (path === '/reset-password') return 'reset-password'
    if (path === '/courses') return 'courses'
    if (path === '/free-exams') return 'free-exams'
    if (import.meta.env.DEV && path === '/mock/lesson-videos') return 'mock-lesson-videos'
    if (import.meta.env.DEV && path === '/mock/alerts') return 'mock-alerts'
    if (path === '/cart') return 'cart'
    if (path === '/checkout') return 'checkout'
    if (path === '/orders') return 'orders'
    if (path === '/payment/result') return 'payment-result'
    return path === '/signup' ? 'signup' : path === '/login' ? 'login' : null
  }, [])

  const [authMode, setAuthMode] = useState(getAuthMode)
  const [currentPath, setCurrentPath] = useState(() => {
    const rawPath = window.location.pathname.replace(/\/$/, '') || '/'
    const path = rawPath === '/onboarding' ? studentRoutes.learningProfile() : rawPath
    const existingIndex = getAppHistoryIndex(window.history.state)
    const index = existingIndex ?? 0
    if (existingIndex === null) {
      window.history.replaceState(
        withAppHistoryIndex(window.history.state, index),
        '',
        window.location.href
      )
    }
    const target = toConsolePath(toStudentPath(path))
    if (target !== rawPath) {
      window.history.replaceState(
        withAppHistoryIndex(window.history.state, index),
        '',
        `${target}${window.location.search}`
      )
    }
    return target
  })
  const [currentSearch, setCurrentSearch] = useState(() => window.location.search)
  const historyIndexRef = useRef(getAppHistoryIndex(window.history.state) ?? 0)
  const historyRestoreInProgressRef = useRef(false)
  const ignoreNextHistoryGuardRef = useRef(false)
  const afterHistoryRestoreRef = useRef<(() => void) | null>(null)
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState(() =>
    pendingAuthEmail('verification')
  )
  const [logoutLoading, setLogoutLoading] = useState(false)
  const logoutInFlight = useRef(false)
  const pushHistoryEntry = useCallback((state: unknown, path: string) => {
    const index = historyIndexRef.current + 1
    window.history.pushState(withAppHistoryIndex(state, index), '', path)
    historyIndexRef.current = index
    setCurrentSearch(window.location.search)
  }, [])
  const replaceCurrentHistoryEntry = useCallback((state: unknown, path: string) => {
    window.history.replaceState(
      withAppHistoryIndex(state, historyIndexRef.current),
      '',
      path
    )
    setCurrentSearch(window.location.search)
  }, [])

  const navigateAuth = (mode) => {
    runWithUnsavedActionGuard(() => {
      if (mode === 'login') {
        setPendingAuthEmail('verification', '')
        setPendingVerificationEmail('')
      }
      const returnTo = safeAuthReturnTo(new URLSearchParams(window.location.search).get('returnTo'))
      pushHistoryEntry({}, `/${mode}${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`)
      setAuthMode(mode)
      setCurrentPath(`/${mode}`)
    })
  }

  // Generic route push used by components with no prop path back to App
  // (e.g. Navbar, nested deep inside LandingPage) via the `hl-navigate` event.
  // `state` is optional history state - used to hand data (e.g. SePay payment
  // instructions) to the next page without a prop path, since it's not
  // returned by GET endpoints and would otherwise be lost on navigation.
  // `replace` swaps the current entry instead, for a redirect that Back must skip.
  const navigateTo = useCallback((rawPath, state = {}, { replace = false } = {}) => {
    const path = toConsolePath(toStudentPath(rawPath === '/onboarding' ? studentRoutes.learningProfile() : rawPath))
    runWithUnsavedActionGuard(() => {
      const isRoom = (value: string) => /^\/(?:console\/teacher|student)\/live-classes\/[^/]+\/room\/?$/.test(value.split(/[?#]/, 1)[0])
      if (isRoom(path) || isRoom(window.location.pathname)) {
        if (replace) window.location.replace(path)
        else window.location.assign(path)
        return
      }
      const fromPathname = window.location.pathname
      if (replace) replaceCurrentHistoryEntry(state, path)
      else pushHistoryEntry(state, path)
      setAuthMode(getAuthMode())
      setCurrentPath(path.replace(/\/$/, '') || '/')
      // A new page opens at its top, not at the scroll position of the page it came from.
      // Query-only changes and links to a section (#...) keep their place.
      if (!path.includes('#') && window.location.pathname !== fromPathname) window.scrollTo(0, 0)
    })
  }, [getAuthMode, pushHistoryEntry, replaceCurrentHistoryEntry])

  const backToLanding = () => {
    runWithUnsavedActionGuard(() => {
      pushHistoryEntry({}, '/')
      setAuthMode(null)
      setCurrentPath('/')
    })
  }

  const goToEmailVerification = (email = '') => {
    runWithUnsavedActionGuard(() => {
      setPendingVerificationEmail(email)
      setPendingAuthEmail('verification', email)
      const returnTo = safeAuthReturnTo(new URLSearchParams(window.location.search).get('returnTo'))
      pushHistoryEntry({}, `/verify-email${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`)
      setAuthMode('verify-email')
      setCurrentPath('/verify-email')
    })
  }
  const navigateManagement = (scope: 'admin' | 'staff' | 'manager' | 'mentor', page: string) => {
    const paths = {
      admin: {
        profile: '/admin/profile',
        dashboard: '/admin/dashboard',
        users: '/admin/users',
      },
      staff: {
        profile: '/staff/profile',
        dashboard: '/staff/dashboard',
        users: '/staff/users',
        students: '/staff/students',
        enrollments: '/staff/enrollments',
        schedules: '/staff/schedules',
        tuition: '/staff/tuition',
        invoices: '/staff/invoices',
        payments: '/staff/payments',
        batches: '/staff/batches',
      },
      manager: {
        profile: '/manager/profile',
        dashboard: '/manager/dashboard',
        courses: '/manager/courses',
        students: '/manager/students',
        enrollments: '/manager/enrollments',
        schedules: '/manager/schedules',
        tuition: '/manager/tuition',
        invoices: '/manager/invoices',
        payments: '/manager/payments',
        batches: '/manager/batches',
      },
      mentor: {
        profile: '/mentor/profile',
        dashboard: '/mentor/dashboard',
      },
    } as const
    const path = toConsolePath(paths[scope][page as keyof (typeof paths)[typeof scope]] ?? `/${scope}/${quizPagePath(page)}`)
    runWithUnsavedActionGuard(() => {
      pushHistoryEntry({}, path)
      setAuthMode(`${scope}-${page}`)
      setCurrentPath(path)
    })
  }

  const navigateTeacher = (page: string) => {
    const paths: Record<string, string> = {
      dashboard: '/teacher/dashboard',
      profile: '/teacher/profile',
      schedule: '/teacher/schedule',
      availability: '/teacher/availability',
    }
    const path = toConsolePath(paths[page] ?? `/teacher/${page}`)
    runWithUnsavedActionGuard(() => {
      pushHistoryEntry({}, path)
      setAuthMode(`teacher-${page}`)
      setCurrentPath(path)
    })
  }
  const goAfterLogin = (profile: UserProfile) => {
    setPendingVerificationEmail('')
    setPendingAuthEmail('verification', '')
    const returnTo = safeAuthReturnTo(new URLSearchParams(window.location.search).get('returnTo'))
    navigateTo(profile.role === 'STUDENT' && returnTo ? returnTo : roleHome(profile.role))
  }

  const managementLoginPath = () => {
    const { pathname, search } = window.location
    return `${CONSOLE_LOGIN_PATH}?next=${encodeURIComponent(toConsolePath(pathname) + search)}`
  }

  const goAfterManagementLogin = (profile: UserProfile) => {
    // Resume the deep link that sent the visitor to login, but only inside their own area.
    const next = new URLSearchParams(window.location.search).get('next')
    const home = roleHome(profile.role)
    const area = home.split('/')[2]
    const resumable = !!next && next.startsWith(`/console/${area}/`) && !next.startsWith('//') && !next.includes('\\')
    navigateTo(resumable ? next : home)
  }

  const performLogout = useCallback(async () => {
    if (logoutInFlight.current) return
    logoutInFlight.current = true
    setLogoutLoading(true)
    const isManagementArea = isConsolePath(window.location.pathname)
    const loginPath = isManagementArea ? CONSOLE_LOGIN_PATH : '/login'
    try {
      await logout()
    } catch (error) {
      showErrorToast(getErrorMessage(error))
    } finally {
      clearCurrentUser()
      setPendingVerificationEmail('')
      replaceCurrentHistoryEntry({}, loginPath)
      setAuthMode(isManagementArea ? 'management-login' : 'login')
      setCurrentPath(loginPath)
      logoutInFlight.current = false
      setLogoutLoading(false)
    }
  }, [clearCurrentUser, replaceCurrentHistoryEntry])
  const handleLogout = useCallback(() => {
    runWithUnsavedActionGuard(() => {
      void performLogout()
    })
  }, [performLogout])

  useEffect(() => {
    const openAuth = (event) => {
      const mode = event.detail?.mode || 'login'
      runWithUnsavedActionGuard(() => {
        pushHistoryEntry({}, `/${mode}`)
        setAuthMode(mode)
        setCurrentPath(`/${mode}`)
      })
    }
    const syncPath = () => {
      setCurrentSearch(window.location.search)
      setAuthMode(getAuthMode())
      const path = window.location.pathname.replace(/\/$/, '') || '/'
      const target = path === '/onboarding' ? studentRoutes.learningProfile() : toStudentPath(path)
      if (target !== path) replaceCurrentHistoryEntry(window.history.state, target)
      setCurrentPath(target)
    }
    const onPopState = (event: PopStateEvent) => {
      if (historyRestoreInProgressRef.current) {
        historyRestoreInProgressRef.current = false
        const afterRestore = afterHistoryRestoreRef.current
        afterHistoryRestoreRef.current = null
        afterRestore?.()
        return
      }
      if (ignoreNextHistoryGuardRef.current) {
        ignoreNextHistoryGuardRef.current = false
        historyIndexRef.current =
          getAppHistoryIndex(event.state) ?? historyIndexRef.current
        syncPath()
        return
      }

      const targetIndex = getAppHistoryIndex(event.state)
      const currentIndex = historyIndexRef.current
      if (targetIndex === null || targetIndex === currentIndex) {
        historyIndexRef.current = targetIndex ?? currentIndex
        syncPath()
        return
      }

      const delta = targetIndex - currentIndex
      let guardCallReturned = false
      let restoreCompleted = false
      let actionConfirmed = false
      const continueToTarget = () => {
        ignoreNextHistoryGuardRef.current = true
        window.history.go(delta)
      }
      const navigateToHistoryEntry = () => {
        if (!guardCallReturned) {
          historyIndexRef.current = targetIndex
          syncPath()
          return
        }
        actionConfirmed = true
        if (restoreCompleted) continueToTarget()
      }

      const disposition = runWithUnsavedActionGuard(navigateToHistoryEntry)
      guardCallReturned = true
      if (disposition === 'deferred') {
        afterHistoryRestoreRef.current = () => {
          restoreCompleted = true
          if (actionConfirmed) continueToTarget()
        }
        historyRestoreInProgressRef.current = true
        window.history.go(-delta)
      } else if (disposition === 'blocked') {
        afterHistoryRestoreRef.current = null
        historyRestoreInProgressRef.current = true
        window.history.go(-delta)
      }
    }
    const onNavigate = (event) => {
      const path = event.detail?.path
      if (path) navigateTo(path, event.detail?.state)
    }
    const onLogoutRequested = () => {
      handleLogout()
    }
    window.addEventListener('open-auth', openAuth)
    window.addEventListener('popstate', onPopState)
    window.addEventListener('hl-navigate', onNavigate)
    window.addEventListener('hl-logout', onLogoutRequested)
    return () => {
      window.removeEventListener('open-auth', openAuth)
      window.removeEventListener('popstate', onPopState)
      window.removeEventListener('hl-navigate', onNavigate)
      window.removeEventListener('hl-logout', onLogoutRequested)
    }
  }, [getAuthMode, handleLogout, navigateTo, pushHistoryEntry, replaceCurrentHistoryEntry])

  // Segments for any '/courses/...' path: ['courses', courseId]. Only the
  // course detail is public; studying lives under /student/courses/:id/study.
  const courseRouteSegments = currentPath.startsWith('/courses/')
    ? currentPath.split('/').filter(Boolean)
    : []
  const isPublicCourseDetailPath = courseRouteSegments.length === 2

  const publicCourseId = isPublicCourseDetailPath
    ? decodeURIComponent(courseRouteSegments[1] || '')
    : null

  const teacherRouteSegments = currentPath.startsWith('/teachers/')
    ? currentPath.split('/').filter(Boolean)
    : []
  const isPublicTeacherProfilePath = teacherRouteSegments.length === 2
  const publicTeacherId = isPublicTeacherProfilePath
    ? decodeURIComponent(teacherRouteSegments[1] || '')
    : null

  // Segments for any '/orders/...' path: ['orders', orderId, 'payment'?]
  const orderRouteSegments = currentPath.startsWith('/orders/')
    ? currentPath.split('/').filter(Boolean)
    : []
  const isOrderPaymentPath =
    orderRouteSegments.length === 3 && orderRouteSegments[2] === 'payment'
  const isOrderDetailPath = orderRouteSegments.length === 2

  const orderPaymentOrderId = isOrderPaymentPath
    ? decodeURIComponent(orderRouteSegments[1] || '')
    : null
  const orderDetailId = isOrderDetailPath
    ? decodeURIComponent(orderRouteSegments[1] || '')
    : null

  const renderManagement = (
    role: ManagementRole,
    page: string,
    scope: 'admin' | 'staff' | 'manager' | 'mentor'
  ) => (
    <ManagementRouteGuard
      allowedRoles={[role]}
      onLogin={() => navigateTo(managementLoginPath())}
      onExit={handleLogout}
    >
      <ManagementDashboard
        role={role}
        page={page}
        conversationId={(() => {
          const id = new URLSearchParams(currentSearch).get('conversationId')
          return id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : undefined
        })()}
        onSelectConversation={(id) => navigateTo(`/${scope}/${page}${id ? `?conversationId=${encodeURIComponent(id)}` : ''}`)}
        onNavigate={(nextPage) => navigateManagement(scope, nextPage)}
        onLogout={handleLogout}
        logoutLoading={logoutLoading}
      />
    </ManagementRouteGuard>
  )

  if (authMode?.startsWith('staff-'))
    return renderManagement('STAFF', authMode.replace('staff-', ''), 'staff')
  if (authMode?.startsWith('manager-'))
    return renderManagement('MANAGER', authMode.replace('manager-', ''), 'manager')
  if (authMode?.startsWith('mentor-'))
    return renderManagement('MENTOR', authMode.replace('mentor-', ''), 'mentor')
  if (authMode?.startsWith('admin-'))
    return renderManagement('ADMINISTRATOR', authMode.replace('admin-', ''), 'admin')
  if (authMode === 'management-login')
    return (
      <ThemeProvider>
        <AdminLoginPage
          onBack={backToLanding}
          onSuccess={goAfterManagementLogin}
          allowedRoles={['ADMINISTRATOR', 'MANAGER', 'STAFF', 'TEACHER', 'MENTOR']}
          title="Đăng nhập quản lý"
          rejectedRoleMessage="Tài khoản này không có quyền truy cập khu vực quản lý."
        />
      </ThemeProvider>
    )
  if (authMode?.startsWith('teacher-')) {
    const liveClassId = authMode === 'teacher-live-room' ? teacherLiveRoomId(currentPath) : null
    return (
      <ManagementRouteGuard
        allowedRoles={['TEACHER']}
        onLogin={() => navigateTo(managementLoginPath())}
        onExit={handleLogout}
      >
        {liveClassId ? (
          <LiveRoomPage
            key={liveClassId}
            liveClassId={liveClassId}
            teacher
            onLeave={() => navigateTo(TEACHER_SCHEDULE_PATH, {}, { replace: true })}
          />
        ) : (
          <TeacherDashboard
            key={authMode}
            page={authMode.replace('teacher-', '')}
            onNavigate={navigateTeacher}
            onRedirectHome={() => navigateTo(roleHome('TEACHER'), {}, { replace: true })}
            onLogout={handleLogout}
            logoutLoading={logoutLoading}
          />
        )}
      </ManagementRouteGuard>
    )
  }
  // Every authenticated learning screen (dashboard, courses, study, lessons,
  // video, quizzes, attempts, results, review, learning profile) renders inside
  // the single StudentLayout owned by StudentRoutes.
  const studentRoute = parseStudentRoute(currentPath)
  if (studentRoute)
    return (
      <StudentRouteGuard onLogin={() => navigateTo(loginPathFor(window.location.pathname + window.location.search))} onGoToRole={navigateTo}>
        <StudentRoutes
          route={studentRoute}
          currentPath={currentPath}
          navigate={navigateTo}
          onLogout={handleLogout}
          logoutLoading={logoutLoading}
        />
      </StudentRouteGuard>
    )
  if (publicCourseId)
    return (
      <CourseDetailPage
        key={publicCourseId}
        courseId={publicCourseId}
        onBackToHome={backToLanding}
        onBackToCatalog={() => navigateTo('/courses')}
        onGoBack={() => {
          if ((getAppHistoryIndex(window.history.state) ?? 0) > 0) window.history.back()
          else navigateTo('/courses')
        }}
        onStartLearning={(id) => navigateTo(studentRoutes.courseStudy(id))}
        onGoToCart={() => navigateTo('/cart')}
      />
    )
  if (publicTeacherId)
    return (
      <TeacherProfilePage
        key={publicTeacherId}
        teacherId={publicTeacherId}
        onBackToHome={backToLanding}
      />
    )
  const purchase = (content) => <PurchaseGuard onNavigate={navigateTo}>{content}</PurchaseGuard>
  if (orderPaymentOrderId)
    return purchase(
      <PaymentInstructionsPage
        key={orderPaymentOrderId}
        orderId={orderPaymentOrderId}
        onGoToOrderDetail={() => navigateTo(`/orders/${orderPaymentOrderId}`)}
        onGoToMyCourses={() => navigateTo(studentRoutes.courses())}
        onGoToWallet={() => navigateTo(studentRoutes.wallet())}
      />
    )
  if (orderDetailId)
    return purchase(
      <OrderDetailPage
        key={orderDetailId}
        orderId={orderDetailId}
        onBackToOrders={() => navigateTo(accessTokenRole() === 'STUDENT' ? studentRoutes.profile('orders') : '/orders')}
        onGoToMyCourses={() => navigateTo(studentRoutes.courses())}
        onGoToWallet={() => navigateTo(studentRoutes.wallet())}
        onPaymentReady={(paymentData) =>
          navigateTo(`/orders/${paymentData.order.id}/payment`, paymentData)
        }
        onOpenCourse={(courseId) => navigateTo(`/courses/${courseId}`)}
      />
    )
  if (authMode === 'mock-lesson-videos')
    return <LessonVideosMockPage />
  if (authMode === 'mock-alerts')
    return <AlertsMockPage />
  if (authMode === 'courses')
    return <CourseCatalogPage />
  if (authMode === 'free-exams')
    return <FreeExamsPage />
  if (authMode === 'cart')
    return purchase(
      <CartPage
        onBrowseCourses={() => navigateTo('/courses')}
        onGoToCheckout={() => navigateTo('/checkout')}
      />
    )
  if (authMode === 'checkout')
    return purchase(
      <CheckoutPage
        onOrderCreated={(paymentData) =>
          navigateTo(`/orders/${paymentData.order.id}/payment`, paymentData)
        }
        onBackToCart={() => navigateTo('/cart')}
      />
    )
  if (authMode === 'orders')
    return purchase(
      <MyOrdersPage
        onOpenOrder={(orderId) => navigateTo(`/orders/${orderId}`)}
        onBrowseCourses={() => navigateTo('/courses')}
      />
    )
  if (authMode === 'payment-result')
    return purchase(
      <PaymentResultPage
        onGoToMyCourses={() => navigateTo(studentRoutes.courses())}
        onOpenOrder={(orderId) => navigateTo(`/orders/${orderId}`)}
        onGoToOrders={() => navigateTo('/orders')}
      />
    )
  // URLs that match no screen have their own error page.
  if (!authMode && currentPath !== '/') {
    return <NotFoundStatusPage onHome={() => navigateTo('/')} />
  }
  // Login, signup, verification and recovery float over the landing page as one
  // dialog; the URL still reflects the step so refresh and links keep working.
  return (
    <>
      <LandingPage />
      {authMode && (
        <AuthPage
          mode={authMode}
          onModeChange={navigateAuth}
          onContinue={authMode === 'signup' ? goToEmailVerification : goAfterLogin}
          verificationEmail={pendingVerificationEmail}
          onBack={backToLanding}
        />
      )}
    </>
  )
}

export default App
