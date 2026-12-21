import { signIn } from './support/sign-in'
import type { Page } from '@playwright/test'
import type { Category } from '../../src/services/categoryService'
import type { CourseAdmin } from '../../src/services/courseAdminService'
import type { ChapterAdmin } from '../../src/services/chapterAdminService'
import type { LessonAdmin } from '../../src/services/lessonAdminService'
import type { LessonLabelsResponse } from '../../src/types/lessonLabels'
import type {
  OrderAdminDetail,
  OrderPayment,
  OrderStatus,
} from '../../src/services/orderAdminService'
import type { EnrollmentAdmin } from '../../src/services/enrollmentAdminService'
import type { UserProfile } from '../../src/services/userService'
import type {
  ClassSessionRecordingResponse,
  ClassSessionResponse,
  RecurringClassResponse,
} from '../../src/types/scheduling'

export const IDS = {
  main: '10000000-0000-0000-0000-000000000001',
  section: '10000000-0000-0000-0000-000000000002',
  root: '20000000-0000-0000-0000-000000000001',
  child: '20000000-0000-0000-0000-000000000002',
  phase1: '30000000-0000-0000-0000-000000000001',
  phase2: '30000000-0000-0000-0000-000000000002',
  teacher: '40000000-0000-0000-0000-000000000001',
  student: '40000000-0000-0000-0000-000000000002',
  orderPending: '70000000-0000-0000-0000-000000000001',
  orderPaid: '70000000-0000-0000-0000-000000000002',
  enrollment: '80000000-0000-0000-0000-000000000001',
  recurring: 'b0000000-0000-0000-0000-000000000001',
  session: 'b0000000-0000-0000-0000-000000000002',
  sessionOverridden: 'b0000000-0000-0000-0000-000000000003',
  recording: 'c0000000-0000-0000-0000-000000000001',
}
// Tokens are opaque strings: preserve all six PostgreSQL fractional-second digits.
export const STAMP = '2026-10-10T00:00:00.123456Z'
/** The course kinds an admin made: one sold as a roadmap, one sold on its own. */
export const COURSE_KINDS = {
  main: '23000000-0000-0000-0000-000000000001',
  section: '23000000-0000-0000-0000-000000000002',
} as const
const course = (id: string, title: string, courseType: 'MAIN' | 'SECTION'): CourseAdmin => ({
  id,
  title,
  courseType,
  slug: courseType === 'MAIN' ? 'main-toan' : 'section-dai-so',
  description: null,
  shortIntroduction: null,
  imageUrl: null,
  videoUrl: null,
  categoryId: IDS.root,
  categoryName: 'Toán',
  labelId: null,
  labelName: null,
  status: 'DRAFT',
  paid: false,
  price: 0,
  trackId: null,
  trackName: null,
  startDate: null,
  endDate: null,
  targetExam: null,
  examSessionDate: null,
  publishedAt: null,
  updatedAt: STAMP,
  phases: [],
  sections: [],
  instructors: [],
})
const orderDetail = (
  id: string,
  orderCode: string,
  status: OrderStatus,
  overrides: Partial<OrderAdminDetail> = {}
): OrderAdminDetail => ({
  id,
  orderCode,
  paymentCode: 'HLPAY0001',
  status,
  totalAmount: 1800000,
  studentId: IDS.student,
  studentEmail: 'student@example.invalid',
  studentName: 'Học viên QA',
  createdAt: STAMP,
  expiresAt: '2026-10-11T00:00:00.123456Z',
  paidAt: null,
  paymentAttempts: 1,
  items: [{ courseId: IDS.section, courseTitle: 'SECTION Đại số', unitPrice: 1800000 }],
  payments: [],
  confirmedByEmail: null,
  confirmReason: null,
  confirmedAt: null,
  cancelledByEmail: null,
  cancelledAt: null,
  ...overrides,
})
const paymentRow = (overrides: Partial<OrderPayment> = {}): OrderPayment => ({
  id: '90000000-0000-0000-0000-000000000001',
  provider: 'SEPAY',
  status: 'SUCCESS',
  amount: 1800000,
  transactionNo: 'TXN-1',
  sepayTransactionId: 1,
  bankCode: 'VCB',
  payDate: '2026-10-10',
  paidAt: STAMP,
  manual: false,
  confirmedByEmail: null,
  confirmReason: null,
  createdAt: STAMP,
  ...overrides,
})
const enrollmentRow = (overrides: Partial<EnrollmentAdmin> = {}): EnrollmentAdmin => ({
  id: IDS.enrollment,
  studentId: IDS.student,
  studentEmail: 'student@example.invalid',
  studentName: 'Học viên QA',
  courseId: IDS.section,
  courseTitle: 'SECTION Đại số',
  courseType: 'SECTION',
  mainCourseId: null,
  status: 'ACTIVE',
  enrollmentType: 'PURCHASED',
  enrolledAt: STAMP,
  startedAt: null,
  completedAt: null,
  expiresAt: '2027-06-30T16:59:59.123456Z',
  progressPercentage: 25,
  updatedAt: STAMP,
  ...overrides,
})
const userProfile = (overrides: Partial<UserProfile> = {}): UserProfile => ({
  id: IDS.teacher,
  email: 'teacher@example.invalid',
  firstName: 'Giáo viên',
  lastName: 'QA',
  displayName: 'Giáo viên QA',
  phone: '0900000000',
  role: 'TEACHER',
  status: 'ACTIVE',
  emailVerified: true,
  ...overrides,
})

// The scheduling console filters and renders instants in the scheduling timezone, so anchor the
// fixtures there instead of depending on the machine's timezone.
const pad = (value: number) => String(value).padStart(2, '0')
const fixtureDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date())
const instantOnLocalDate = (dateIso: string, hour: number, minute = 0) =>
  `${dateIso}T${pad(hour)}:${pad(minute)}:00+07:00`

/** The fixture's class session starts at 18:00 today; pin the page clock to that morning so it has not begun. */
export async function pinBeforeFixtureSession(page: Page) {
  await page.clock.setFixedTime(new Date(instantOnLocalDate(fixtureDate, 9)))
}

const classSession = (overrides: Partial<ClassSessionResponse> = {}): ClassSessionResponse => ({
  id: IDS.session,
  recurringClassId: IDS.recurring,
  courseId: IDS.main,
  sectionId: IDS.section,
  sectionTitle: 'SECTION Đại số',
  teacherId: IDS.teacher,
  teacherName: 'Giáo viên QA',
  title: 'Lớp lặp Toán - Buổi 1',
  sessionDate: fixtureDate,
  startTime: instantOnLocalDate(fixtureDate, 18),
  endTime: instantOnLocalDate(fixtureDate, 20),
  meetingProvider: 'ZOOM',
  meetingLink: null,
  status: 'SCHEDULED',
  overridden: false,
  ...overrides,
})

const recurringSeries = (overrides: Partial<RecurringClassResponse> = {}): RecurringClassResponse => ({
  id: IDS.recurring,
  courseId: IDS.main,
  sectionId: IDS.section,
  sectionTitle: 'SECTION Đại số',
  teacherId: IDS.teacher,
  teacherName: 'Giáo viên QA',
  title: 'Lớp lặp Toán',
  dayOfWeek: 'MONDAY',
  startTime: '18:00:00',
  endTime: '20:00:00',
  durationMinutes: 120,
  defaultMeetingProvider: 'ZOOM',
  defaultMeetingLink: null,
  startDate: '2026-09-28',
  endDate: '2026-12-28',
  status: 'SCHEDULED',
  sessions: [
    classSession(),
    classSession({ id: IDS.sessionOverridden, overridden: true, status: 'CANCELLED' }),
  ],
  ...overrides,
})

const sessionRecording = (
  overrides: Partial<ClassSessionRecordingResponse> = {}
): ClassSessionRecordingResponse => ({
  id: IDS.recording,
  classSessionId: IDS.session,
  sessionTitle: 'Lớp lặp Toán - Buổi 1',
  sectionId: IDS.section,
  sectionTitle: 'SECTION Đại số',
  fileId: null,
  title: 'Bản ghi buổi 1',
  videoUrl: 'https://example.invalid/rec-1.mp4',
  streamUrl: null,
  provider: 'ZOOM',
  durationSeconds: 3600,
  fileSizeBytes: null,
  createdAt: STAMP,
  ...overrides,
})

const courseDetail = {
  id: IDS.main,
  title: 'MAIN Toán',
  giftCount: 0,
  phases: [
    {
      id: IDS.phase1,
      name: 'Nền tảng',
      sequence: 1,
      gifts: [],
      sections: [{ sectionCourseId: IDS.section, title: 'SECTION Đại số', sequence: 1, chapters: [] }],
    },
  ],
}

export interface CapturedRequest {
  path: string
  method: string
  body: Record<string, unknown>
}
interface FixtureProblems {
  unmatchedRequests: string[]
  pageErrors: string[]
  consoleErrors: string[]
}
const installed = new WeakMap<Page, FixtureProblems>()
export function fixtureProblems(page: Page) {
  return installed.get(page)
}

export async function installCrudFixture(
  page: Page,
  role: 'ADMINISTRATOR' | 'STAFF' | 'MANAGER' = 'STAFF'
) {
  const state = {
    categories: [
      {
        id: IDS.root,
        name: 'Toán',
        slug: 'toan',
        parentId: null,
        active: true,
        sortOrder: 0,
        description: null,
        imageUrl: 'https://example.invalid/math.png',
        updatedAt: STAMP,
      },
      {
        id: IDS.child,
        name: 'Đại số',
        slug: 'dai-so',
        parentId: IDS.root,
        active: true,
        sortOrder: 1,
        description: null,
        imageUrl: null,
        updatedAt: STAMP,
      },
    ] as Category[],
    courses: [
      course(IDS.main, 'MAIN Toán', 'MAIN'),
      course(IDS.section, 'SECTION Đại số', 'SECTION'),
    ],
    chapters: [] as ChapterAdmin[],
    lessons: {} as Record<string, LessonAdmin[]>,
    orders: [
      orderDetail(IDS.orderPending, 'HL20261010001', 'PENDING'),
      orderDetail(IDS.orderPaid, 'HL20261010002', 'PAID', {
        paymentCode: 'HLPAY0002',
        paidAt: STAMP,
        payments: [paymentRow()],
      }),
    ] as OrderAdminDetail[],
    enrollments: [enrollmentRow()] as EnrollmentAdmin[],
    users: {} as Record<string, UserProfile>,
    recurringClasses: [] as RecurringClassResponse[],
    classSessions: [] as ClassSessionResponse[],
    recordings: [sessionRecording()] as ClassSessionRecordingResponse[],
    requests: [] as CapturedRequest[],
    failNext: '' as '' | 'conflict' | 'network',
    sequence: 10,
    categoryReadGate: null as Promise<void> | null,
    unmatchedRequests: [] as string[],
    pageErrors: [] as string[],
    consoleErrors: [] as string[],
    expectedNetworkErrors: [] as string[],
  }
  installed.set(page, state)
  page.on('pageerror', (error) => state.pageErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    if (
      message.text().startsWith('Failed to load resource:') &&
      state.expectedNetworkErrors.includes(message.location().url)
    )
      return
    state.consoleErrors.push(message.text())
  })
  state.courses[0].phases = [
    { id: IDS.phase1, name: 'Nền tảng', description: null, sequence: 1, updatedAt: STAMP },
    { id: IDS.phase2, name: 'Luyện tập', description: null, sequence: 2, updatedAt: STAMP },
  ]
  const seededSessions = [
    classSession(),
    classSession({
      id: IDS.sessionOverridden,
      title: 'Buổi bù đã sửa riêng',
      overridden: true,
      status: 'CANCELLED',
    }),
  ]
  state.classSessions = seededSessions
  state.recurringClasses = [recurringSeries({ sessions: seededSessions })]
  // A fail-closed network boundary, including if a developer accidentally changes the API origin.
  await page.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (!url.pathname.startsWith('/api/')) {
      if (url.origin === 'http://127.0.0.1:5192') await route.continue()
      else {
        if (['xhr', 'fetch'].includes(request.resourceType()))
          state.unmatchedRequests.push(`${request.method()} ${request.url()}`)
        state.expectedNetworkErrors.push(request.url())
        await route.abort('blockedbyclient')
      }
      return
    }
    const method = request.method()
    const body = request.postData() ? JSON.parse(request.postData()!) : {}
    const path = url.pathname
    if (method === 'GET' && (path === '/api/v1/availability-rounds' || path === '/api/v1/availability-rounds/mine')) return route.fulfill({ json: { success: true, status: 200, data: [] } })
    state.requests.push({ path, method, body })
    // Model the dangerous case: mutation committed, response lost, not merely a rejected request.
    const loseResponse = method !== 'GET' && state.failNext === 'network'
    if (loseResponse) state.failNext = ''
    const answer = async (data: unknown, status = 200, message = 'OK') => {
      if (loseResponse || status >= 400) state.expectedNetworkErrors.push(request.url())
      if (loseResponse) return route.abort('connectionfailed')
      return route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify({ success: status < 400, status, message, data }),
      })
    }
    if (method !== 'GET' && role === 'MANAGER') return answer(null, 403, 'Forbidden')
    if (method !== 'GET' && state.failNext === 'conflict') {
      state.failNext = ''
      return answer(null, 409, 'Resource changed. Reload before editing.')
    }
    if (path === '/api/v1/users/profiles')
      return answer({
        id: IDS.teacher,
        email: 'qa@example.invalid',
        displayName: 'QA',
        firstName: 'QA',
        lastName: 'Local',
        role,
        status: 'ACTIVE',
        emailVerified: true,
      })
    if (path === '/api/v1/users')
      return answer({
        content: [
          url.searchParams.get('role') === 'STUDENT'
            ? {
                id: IDS.student,
                role: 'STUDENT',
                status: 'ACTIVE',
                firstName: 'Học viên',
                lastName: 'QA',
                displayName: 'Học viên QA',
                email: 'student@example.invalid',
                emailVerified: true,
              }
            : {
                id: IDS.teacher,
                role: 'TEACHER',
                status: 'ACTIVE',
                firstName: 'Giáo viên',
                lastName: 'QA',
                displayName: 'Giáo viên QA',
                email: 'teacher@example.invalid',
                emailVerified: true,
              },
        ],
        pageNumber: 0,
        pageSize: 20,
        totalElements: 1,
        totalPages: 1,
        last: true,
      })
    // A course is created under one of the kinds an admin made.
    if (path === '/api/v1/course-labels' && method === 'GET') return answer([
      { id: COURSE_KINDS.main, name: 'Lộ trình', courseType: 'MAIN', active: true, sortOrder: 1, courseCount: 1, updatedAt: STAMP },
      { id: COURSE_KINDS.section, name: 'Khóa nhỏ', courseType: 'SECTION', active: true, sortOrder: 2, courseCount: 1, updatedAt: STAMP },
    ])
    // Roadmap directions group roadmaps on the catalogue; none here.
    if (path === '/api/v1/course-tracks' && method === 'GET') return answer([])
    if (path === '/api/v1/categories') {
      if (method === 'GET') {
        const gate = state.categoryReadGate
        state.categoryReadGate = null
        if (gate) await gate
        return answer(state.categories)
      }
      const next = {
        ...body,
        id: `50000000-0000-0000-0000-${String(++state.sequence).padStart(12, '0')}`,
        slug: body.slug || 'new-category',
        updatedAt: STAMP,
      } as unknown as Category
      state.categories.push(next)
      return answer(next)
    }
    if (path.startsWith('/api/v1/categories/')) {
      const id = path.split('/').at(-1)!
      if (method === 'DELETE') {
        state.categories = state.categories.filter((c) => c.id !== id)
        return answer(null)
      }
      const previous = state.categories.find((c) => c.id === id)!
      Object.assign(previous, body)
      return answer(previous)
    }
    if (path === '/api/v1/admin/courses') {
      if (method === 'GET') {
        const content = state.courses.filter(
          (c) =>
            (!url.searchParams.get('type') || c.courseType === url.searchParams.get('type')) &&
            (!url.searchParams.get('status') || c.status === url.searchParams.get('status')) &&
            (!url.searchParams.get('categoryId') ||
              c.categoryId === url.searchParams.get('categoryId')) &&
            (!url.searchParams.get('query') ||
              c.title.toLowerCase().includes(url.searchParams.get('query')!.toLowerCase()))
        )
        return answer({
          content,
          pageNumber: 0,
          pageSize: 20,
          totalElements: content.length,
          totalPages: content.length ? 1 : 0,
          last: true,
        })
      }
      const next = Object.assign(
        course(
          `60000000-0000-0000-0000-${String(++state.sequence).padStart(12, '0')}`,
          String(body.title),
          body.courseType as 'MAIN' | 'SECTION'
        ),
        body
      )
      next.slug = String(body.slug || 'new-course')
      state.courses.unshift(next)
      return answer(next)
    }
    if (path.startsWith('/api/v1/admin/courses/')) {
      const parts = path.split('/').slice(5)
      const current = state.courses.find((c) => c.id === parts[0])
      if (!current) return answer(null, 404, 'Course not found')
      if (parts.length === 1) {
        if (method === 'GET') return answer(current)
        if (method === 'PUT') {
          Object.assign(current, body)
          return answer(current)
        }
        if (method === 'DELETE') {
          state.courses = state.courses.filter((c) => c !== current)
          return answer(null)
        }
      }
      if (parts[1] === 'status') return answer(null, 400, 'Course is not ready for publication.')
      if (parts[1] === 'phases' && parts[2] === 'order') {
        current.phases = (body.ids as string[]).map((id, index) => ({
          ...current.phases.find((p) => p.id === id)!,
          sequence: index + 1,
        }))
        return answer(current)
      }
      if (parts[1] === 'sections' && method === 'POST') {
        const child = state.courses.find((c) => c.id === body.sectionCourseId)!
        current.sections.push({
          id: '70000000-0000-0000-0000-000000000001',
          sectionCourseId: child.id,
          title: child.title,
          status: child.status,
          sequence: current.sections.length + 1,
          phaseId: (body.phaseId as string | null | undefined) ?? null,
        })
        return answer(current)
      }
      if (parts[1] === 'sections' && parts[3] === 'phase' && method === 'PUT') {
        const section = current.sections.find((item) => item.id === parts[2])
        if (!section) return answer(null, 404, 'Gift link not found.')
        section.phaseId = (body.phaseId as string | null | undefined) ?? null
        return answer(current)
      }
      if (parts[1] === 'instructors' && method === 'PUT') {
        current.instructors = [
          {
            id: '80000000-0000-0000-0000-000000000001',
            instructorId: parts[2],
            name: 'Giáo viên QA',
            primaryInstructor: true,
            displayOrder: 0,
            avatarUrl: null,
          },
        ]
        return answer(current)
      }
    }
    const nextId = (prefix: string) =>
      `${prefix}-0000-0000-0000-${String(++state.sequence).padStart(12, '0')}`
    // A teacher account's detail dialog lists the documents that teacher handed in: none here.
    if (method === 'GET' && path.startsWith('/api/v1/admin/teacher-documents/teachers/')) {
      return answer({ teacherId: path.split('/').pop(), types: [], documents: [], complete: true, missingTypes: [] })
    }
    if (path.startsWith('/api/v1/admin/users/') && path.endsWith('/scopes')) {
      if (method === 'GET') return answer({ scopes: [] })
      return answer({ scopes: (body.scopes as unknown[]) ?? [] })
    }
    // a teacher's Zoom account; this fixture runs with Zoom disabled, as dev does
    if (path.startsWith('/api/v1/users/') && path.endsWith('/zoom-account')) {
      return answer({ zoomEmail: method === 'PUT' ? (body.zoomEmail as string) || null : null, zoomEnabled: false })
    }
    const pageOf = (content: unknown[]) => ({
      content,
      pageNumber: 0,
      pageSize: 20,
      totalElements: content.length,
      totalPages: content.length ? 1 : 0,
      last: true,
    })
    const roleUserId = path.match(/^\/api\/v1\/users\/([0-9a-f-]{36})\/role$/)?.[1]
    if (roleUserId && method === 'PATCH') {
      const user = state.users[roleUserId] ?? userProfile({ id: roleUserId })
      user.role = body.role
      state.users[roleUserId] = user
      return answer(user)
    }
    if (path.startsWith('/api/v1/users/') && /^[0-9a-f-]{36}$/.test(path.split('/').at(-1) ?? '')) {
      const id = path.split('/').at(-1)!
      if (method === 'GET') return answer(state.users[id] ?? userProfile({ id }))
      if (method === 'PUT') {
        const current = state.users[id] ?? userProfile({ id })
        const emailChanged = current.email !== body.email
        Object.assign(current, {
          firstName: String(body.firstName),
          lastName: String(body.lastName),
          displayName: `${String(body.firstName)} ${String(body.lastName)}`.trim(),
          email: String(body.email),
          phone: (body.phone as string) || null,
          emailVerified: emailChanged ? false : current.emailVerified,
        })
        state.users[id] = current
        return answer(current)
      }
    }
    if (path === '/api/v1/admin/orders') {
      const status = url.searchParams.get('status')
      const courseId = url.searchParams.get('courseId')
      const reference = (url.searchParams.get('reference') ?? '').toLowerCase()
      const content = state.orders.filter(
        (order) =>
          (!status || order.status === status) &&
          (!courseId || order.items.some((item) => item.courseId === courseId)) &&
          (!reference ||
            order.orderCode.toLowerCase().includes(reference) ||
            (order.paymentCode ?? '').toLowerCase().includes(reference))
      )
      return answer(pageOf(content))
    }
    if (path.startsWith('/api/v1/admin/orders/')) {
      const parts = path.split('/').slice(5)
      const order = state.orders.find((item) => item.id === parts[0])
      if (!order) return answer(null, 404, 'Order not found.')
      if (parts.length === 1 && method === 'GET') return answer(order)
      if (parts[1] === 'cancel' && method === 'POST') {
        if (order.status === 'PAID' || order.status === 'CANCELLED')
          return answer(null, 409, 'This order is no longer awaiting payment.')
        order.status = 'CANCELLED'
        order.cancelledByEmail = `${role.toLowerCase()}@example.invalid`
        order.cancelledAt = STAMP
        return answer(order)
      }
      if (parts[1] === 'confirm-payment' && method === 'POST') {
        const reason = typeof body.reason === 'string' ? body.reason.trim() : ''
        if (!reason)
          return answer(null, 400, 'A reason is required when confirming a payment by hand.')
        if (order.status === 'PAID') return answer(null, 409, 'This order has already been paid.')
        const received =
          typeof body.receivedAmount === 'number' ? body.receivedAmount : order.totalAmount
        order.payments.push(
          paymentRow({
            id: nextId('90000000'),
            provider: 'MANUAL',
            amount: received,
            manual: true,
            confirmedByEmail: 'admin@example.invalid',
            confirmReason: reason,
            transactionNo: null,
            sepayTransactionId: null,
            bankCode: null,
            payDate: null,
          })
        )
        order.status = 'PAID'
        order.paidAt = STAMP
        order.confirmedByEmail = 'admin@example.invalid'
        order.confirmReason = reason
        order.confirmedAt = STAMP
        return answer(order)
      }
    }
    if (path === '/api/v1/admin/enrollments') {
      if (method === 'GET') {
        const studentId = url.searchParams.get('studentId')
        const courseId = url.searchParams.get('courseId')
        const status = url.searchParams.get('status')
        const type = url.searchParams.get('type')
        const content = state.enrollments.filter(
          (row) =>
            (!studentId || row.studentId === studentId) &&
            (!courseId || row.courseId === courseId) &&
            (!status || row.status === status) &&
            (!type || row.enrollmentType === type)
        )
        return answer(pageOf(content))
      }
      const studentId = String(body.studentId)
      const courseId = String(body.courseId)
      const course = state.courses.find((item) => item.id === courseId)
      if (!course) return answer(null, 404, 'Course not found.')
      if (
        state.enrollments.some(
          (row) => row.studentId === studentId && row.courseId === courseId && row.status === 'ACTIVE'
        )
      )
        return answer(null, 409, 'This student already has an active enrollment on the course.')
      const created = enrollmentRow({
        id: nextId('80000000'),
        studentId,
        courseId,
        courseTitle: course.title,
        courseType: course.courseType,
        status: 'ACTIVE',
        enrollmentType: 'ADMIN_ENROLLED',
        progressPercentage: 0,
      })
      state.enrollments.unshift(created)
      return answer(created)
    }
    if (path.startsWith('/api/v1/admin/enrollments/')) {
      const parts = path.split('/').slice(5)
      const row = state.enrollments.find((item) => item.id === parts[0])
      if (!row) return answer(null, 404, 'Enrollment not found.')
      if (parts[1] === 'status' && method === 'PATCH') {
        row.status = body.status as EnrollmentAdmin['status']
        row.updatedAt = STAMP
        return answer(row)
      }
      if (parts[1] === 'expiry' && method === 'PATCH') {
        row.expiresAt = (body.expiresAt as string | null) ?? null
        row.updatedAt = STAMP
        return answer(row)
      }
    }
    if (path === '/api/v1/admin/exam-years' && method === 'GET') return answer([])
    if (path.startsWith('/api/v1/admin/courses/') && path.endsWith('/outcomes') && method === 'GET')
      return answer([])
    if (path.startsWith('/api/v1/courses/') && path.endsWith('/content-sections') && method === 'GET')
      return answer([])
    // The content panel asks whether the actor labels this subject and reads every lesson's labels.
    // These specs seed lessons with no labels, so both answers keep each row exactly as stored.
    if (path === '/api/v1/question-bank/me/scopes' && method === 'GET')
      return answer({ administrator: false, authorSubjectIds: [], reviewerSubjectIds: [] })
    if (path.startsWith('/api/v1/authoring/lessons/') && path.endsWith('/labels') && method === 'GET') {
      const lessonId = path.split('/')[4]
      const chapterId = Object.keys(state.lessons).find((key) =>
        state.lessons[key].some((item) => item.id === lessonId)
      )
      const chapter = state.chapters.find((item) => item.id === chapterId)
      const lesson = chapterId ? state.lessons[chapterId].find((item) => item.id === lessonId) : undefined
      return answer({
        lessonId,
        lessonTitle: lesson?.title ?? '',
        chapterId: chapterId ?? '',
        chapterTitle: chapter?.title ?? '',
        subjectCategoryId: null,
        subjectName: null,
        labelSetVersion: null,
        chapterDomainCodes: chapter?.domainCodes ?? [],
        skills: [],
        videos: [],
        markers: [],
        microSkillCodes: [],
        domainCodes: [],
        patternCodes: [],
        prerequisiteSkillCodes: [],
      } satisfies LessonLabelsResponse)
    }
    if (path.startsWith('/api/v1/courses/') && path.includes('/chapters')) {
      const parts = path.split('/').slice(4)
      const courseId = parts[0]
      const rows = () => state.chapters.filter((chapter) => chapter.courseId === courseId)
      if (parts[1] === 'chapters' && parts.length === 2) {
        if (method === 'GET') return answer(rows())
        if (method === 'POST') {
          const chapter: ChapterAdmin = {
            id: nextId('90000000'),
            courseId,
            title: String(body.title),
            description: (body.description as string | null) ?? null,
            sequence: rows().length + 1,
            published: false,
            sectionId: null,
            sectionTitle: null,
            updatedAt: STAMP,
            domainCodes: [],
          }
          state.chapters.push(chapter)
          return answer(chapter)
        }
      }
      if (parts[1] === 'chapters' && parts[2] === 'order' && method === 'PUT') {
        ;(body.ids as string[]).forEach((id, index) => {
          const chapter = state.chapters.find((item) => item.id === id)
          if (chapter) chapter.sequence = index + 1
        })
        return answer(rows())
      }
      if (parts[1] === 'chapters') {
        const chapter = state.chapters.find((item) => item.id === parts[2])
        if (!chapter) return answer(null, 404, 'Chapter does not belong to this course.')
        if (parts.length === 3) {
          if (method === 'PUT') {
            Object.assign(chapter, {
              title: String(body.title),
              description: (body.description as string | null) ?? null,
            })
            return answer(chapter)
          }
          if (method === 'DELETE') {
            state.chapters = state.chapters.filter((item) => item !== chapter)
            delete state.lessons[chapter.id]
            return answer(null)
          }
        }
        if (parts[3] === 'published' && method === 'PATCH') {
          chapter.published = Boolean(body.published)
          return answer(chapter)
        }
      }
    }
    if (path.startsWith('/api/v1/chapters/') && path.includes('/lessons')) {
      const parts = path.split('/').slice(4)
      const chapterId = parts[0]
      const rows = () => state.lessons[chapterId] ?? []
      if (parts[1] === 'lessons' && parts.length === 2) {
        if (method === 'GET') return answer(rows())
        if (method === 'POST') {
          const lesson: LessonAdmin = {
            id: nextId('91000000'),
            chapterId,
            title: String(body.title),
            description: (body.description as string | null) ?? null,
            contentType: (body.contentType as LessonAdmin['contentType']) ?? 'TEXT',
            content: (body.content as string | null) ?? null,
            videoUrl: (body.videoUrl as string | null) ?? null,
            durationSeconds: (body.durationSeconds as number | null) ?? null,
            sequence: rows().length + 1,
            published: false,
            preview: false,
            instructorContent: (body.instructorContent as string | null) ?? null,
            instructorNotes: (body.instructorNotes as string | null) ?? null,
            updatedAt: STAMP,
          }
          state.lessons[chapterId] = [...rows(), lesson]
          return answer(lesson)
        }
      }
      if (parts[1] === 'lessons' && parts[2] === 'order' && method === 'PUT') {
        const current = rows()
        ;(body.ids as string[]).forEach((id, index) => {
          const lesson = current.find((item) => item.id === id)
          if (lesson) lesson.sequence = index + 1
        })
        state.lessons[chapterId] = current
        return answer(current)
      }
      if (parts[1] === 'lessons') {
        const current = rows()
        const lesson = current.find((item) => item.id === parts[2])
        if (!lesson) return answer(null, 404, 'Lesson not found.')
        if (parts.length === 3) {
          if (method === 'PUT') {
            Object.assign(lesson, {
              title: String(body.title),
              description: (body.description as string | null) ?? null,
              content: (body.content as string | null) ?? null,
              videoUrl: (body.videoUrl as string | null) ?? null,
              durationSeconds: (body.durationSeconds as number | null) ?? null,
              instructorContent: (body.instructorContent as string | null) ?? null,
              instructorNotes: (body.instructorNotes as string | null) ?? null,
            })
            return answer(lesson)
          }
          if (method === 'DELETE') {
            state.lessons[chapterId] = current.filter((item) => item !== lesson)
            return answer(null)
          }
        }
        if (parts[3] === 'published' && method === 'PATCH') {
          lesson.published = Boolean(body.published)
          lesson.preview = Boolean(body.preview)
          return answer(lesson)
        }
      }
    }
    // ── console scheduling: course calendar, recurring series, class sessions, recordings ──
    if (path === '/api/v1/live-classes' && method === 'GET') return answer([])
    if (path === '/api/v1/courses/main')
      return answer([{ id: IDS.main, title: 'MAIN Toán', courseType: 'MAIN' }])
    if (path.startsWith('/api/v1/courses/')) {
      const parts = path.split('/').slice(4)
      if (parts[0] === IDS.main) {
        if (parts.length === 1 && method === 'GET') return answer(courseDetail)
        if (parts[1] === 'schedules' && method === 'GET') return answer([])
        if (parts[1] === 'recurring-classes' && method === 'GET') return answer(state.recurringClasses)
        if (parts[1] === 'class-sessions' && method === 'GET') return answer(state.classSessions)
      }
    }
    if (path.startsWith('/api/v1/class-sessions/') && path.includes('/recordings')) {
      const parts = path.split('/').slice(4)
      const sessionId = parts[0]
      if (parts.length === 2 && method === 'GET')
        return answer(state.recordings.filter((row) => row.classSessionId === sessionId))
      if (parts.length === 3) {
        const row = state.recordings.find(
          (item) => item.id === parts[2] && item.classSessionId === sessionId
        )
        if (!row) return answer(null, 404, 'Recording not found.')
        if (method === 'PATCH') {
          if (body.title !== undefined) row.title = String(body.title)
          if (body.videoUrl !== undefined) row.videoUrl = String(body.videoUrl)
          if (body.provider !== undefined)
            row.provider = body.provider as ClassSessionRecordingResponse['provider']
          return answer(row)
        }
        if (method === 'DELETE') {
          state.recordings = state.recordings.filter((item) => item !== row)
          return answer(null)
        }
      }
    }
    // Must sit after the recordings branch above, which shares the /class-sessions/ prefix.
    if (path.startsWith('/api/v1/class-sessions/')) {
      const sessionId = path.split('/').at(-1) ?? ''
      const session = state.classSessions.find((item) => item.id === sessionId)
      if (session && method === 'PATCH') {
        if (body.status !== undefined) session.status = body.status as ClassSessionResponse['status']
        if (body.title !== undefined) session.title = String(body.title)
        // The BE flags any hand-edited session so a later series edit leaves it alone.
        session.overridden = true
        return answer(session)
      }
    }
    if (path.startsWith('/api/v1/recurring-classes/')) {
      const seriesId = path.split('/').at(-1) ?? ''
      const series = state.recurringClasses.find((item) => item.id === seriesId)
      if (series && method === 'PATCH') {
        Object.assign(series, body)
        // Model the BE regeneration: only the sessions that were not hand-edited follow the new
        // weekly slot; the rest are kept exactly as they are.
        const [startHour, startMinute] = String(series.startTime).split(':').map(Number)
        const [endHour, endMinute] = String(series.endTime).split(':').map(Number)
        state.classSessions = state.classSessions.map((session) =>
          session.recurringClassId === series.id && !session.overridden
            ? {
                ...session,
                startTime: instantOnLocalDate(session.sessionDate, startHour, startMinute),
                endTime: instantOnLocalDate(session.sessionDate, endHour, endMinute),
              }
            : session
        )
        series.sessions = state.classSessions.filter((session) => session.recurringClassId === series.id)
        return answer(series)
      }
    }
    state.unmatchedRequests.push(`${method} ${request.url()}`)
    return answer(null, 501, `Unexpected fixture route: ${method} ${path}`)
  })
  await signIn(page, 'local-fixture-token-not-a-real-credential')
  return state
}
