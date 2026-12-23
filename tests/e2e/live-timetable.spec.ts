import { expect, test, type Page } from '@playwright/test'
import { fixtureProblems, IDS, installCrudFixture } from './core-crud-fixture'
import { installQuizFixture } from './quiz-permissions-fixture'
import { localDateTimeToInstant, localToday, startOfLocalWeek, addLocalDays } from '../../src/lib/scheduling'
import type { ConsoleLiveClass, LiveClassAdmissionItem } from '../../src/services/liveClassService'

const SUBJECT = '61000000-0000-0000-0000-000000000001'

const LIVE_CLASS_RULES = {
  bookingLeadDays: 3,
  bookingCloseMinutes: 60,
  studentCancelHours: 24,
  bookPrice: 4,
  walkInPrice: 6,
  defaultWeeklyQuota: 3,
  weeklyCap: 5,
  minDurationMinutes: 45,
  maxDurationMinutes: 120,
  openBeforeMinutes: 15,
  absentAfterMinutes: 15,
  makeupDays: 7,
  refundBelowPercent: 50,
  kpiMaxLateMinutes: 10,
  kpiMinTaughtPercent: 75,
  minBookings: 0,
  maxSeats: 0,
  feedbackDays: 7,
}

function answer(data: unknown, status = 200) {
  return { status, contentType: 'application/json', body: JSON.stringify({ success: status < 400, status, message: 'OK', data }) }
}

async function mockTeacherZoom(page: Page, connected = true) {
  await page.route((url) => /^\/api\/v1\/users\/[^/]+\/zoom-account$/.test(url.pathname), (route) =>
    route.fulfill(
      answer({
        connected,
        zoomEmail: connected ? 'an@hocluc.test' : null,
        planType: connected ? 'LICENSED' : null,
        zoomEnabled: true,
        status: connected ? 'CONNECTED' : null,
        lastError: null,
      })
    )
  )
}

test('staff schedules without capacity, views admissions and refunds a live session', async ({ page }) => {
  test.setTimeout(120_000)
  await installCrudFixture(page, 'STAFF')
  await mockTeacherZoom(page, true)

  const today = localToday()
  const weekStart = startOfLocalWeek(today)
  const monDate = weekStart
  const tueDate = addLocalDays(weekStart, 1)
  const wedDate = addLocalDays(weekStart, 2)

  let classes: ConsoleLiveClass[] = [
    {
      id: 'lc-scheduled',
      title: 'Buổi sắp tới',
      startTime: localDateTimeToInstant(monDate, 9, 0),
      endTime: localDateTimeToInstant(monDate, 11, 0),
      status: 'SCHEDULED',
      courseId: IDS.main,
      courseTitle: 'MAIN Toán',
      teacherId: IDS.teacher,
      teacherName: 'Giáo viên QA',
      admittedCount: 0,
      refunded: false,
    },
    {
      id: 'lc-live',
      title: 'Buổi đang dạy',
      startTime: localDateTimeToInstant(tueDate, 14, 0),
      endTime: localDateTimeToInstant(tueDate, 16, 0),
      status: 'LIVE',
      courseId: IDS.main,
      courseTitle: 'MAIN Toán',
      teacherId: IDS.teacher,
      teacherName: 'Giáo viên QA',
      admittedCount: 1,
      refunded: false,
    },
    {
      id: 'lc-cancelled',
      title: 'Buổi đã hủy',
      startTime: localDateTimeToInstant(wedDate, 14, 0),
      endTime: localDateTimeToInstant(wedDate, 16, 0),
      status: 'CANCELLED',
      courseId: IDS.main,
      courseTitle: 'MAIN Toán',
      teacherId: IDS.teacher,
      teacherName: 'Giáo viên QA',
      admittedCount: 0,
      refunded: false,
    },
  ]

  const admissionsByClass: Record<string, LiveClassAdmissionItem[]> = {
    'lc-scheduled': [],
    'lc-cancelled': [],
    'lc-live': [
      {
        studentId: IDS.student,
        name: 'Nguyễn Minh Anh',
        kind: 'BOOKED',
        state: 'HELD',
        amount: 4,
        paidAt: localDateTimeToInstant(tueDate, 14, 2),
        cancelledAt: null,
        refundedAt: null,
      },
    ],
  }

  const previewBodies: Array<Record<string, unknown>> = []
  const createBodies: Array<Record<string, unknown>> = []
  const refundBodies: Array<Record<string, unknown>> = []

  await page.route(`**/api/v1/courses/${IDS.main}/teachers/${IDS.teacher}/teachable-subjects`, (route) =>
    route.fulfill(answer([{ id: SUBJECT, name: 'Toán', slug: 'toan' }]))
  )
  await page.route(`**/api/v1/teachers/availabilities/${IDS.teacher}`, (route) =>
    route.fulfill(
      answer({
        teacherId: IDS.teacher,
        teacherName: 'Giáo viên QA',
        recurringSlots: [{ dayOfWeek: 'MONDAY', startTime: '18:00', endTime: '22:00' }],
        exceptions: [],
      })
    )
  )
  await page.route('**/api/v1/live-timetables/preview', async (route) => {
    previewBodies.push(route.request().postDataJSON() as Record<string, unknown>)
    return route.fulfill(
      answer({
        sessions: [
          {
            index: 1,
            date: monDate,
            start: '19:30',
            end: '21:30',
            startTime: localDateTimeToInstant(monDate, 19, 30),
            endTime: localDateTimeToInstant(monDate, 21, 30),
            title: 'Toán · Buổi 1',
            subjectId: SUBJECT,
            subject: 'Toán',
            blockingErrors: [],
          },
        ],
        blockingErrors: [],
        warnings: [],
        requestedSessions: 1,
        missingSessions: 0,
        canCreate: true,
      })
    )
  })
  await page.route(`**/api/v1/courses/${IDS.main}/live-timetables`, async (route) => {
    createBodies.push(route.request().postDataJSON() as Record<string, unknown>)
    return route.fulfill(
      answer({
        recurringClassIds: ['rc-1'],
        sessions: [
          {
            liveClassId: 'lc-new-1',
            title: 'Toán · Buổi 1',
            startTime: localDateTimeToInstant(monDate, 19, 30),
            needsAttention: false,
          },
        ],
        requestedSessions: 1,
        missingSessions: 1,
        warnings: ['Giảng viên bận'],
      })
    )
  })

  await page.route('**/api/v1/live-classes**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/api/v1/live-classes') return route.fulfill(answer(classes))

    const [, id, action] = path.replace('/api/v1/live-classes', '').split('/')
    if (action === 'admissions') return route.fulfill(answer(admissionsByClass[id] ?? []))
    if (action === 'refund' && request.method() === 'POST') {
      refundBodies.push(request.postDataJSON() as Record<string, unknown>)
      classes = classes.map((c) => (c.id === id ? { ...c, refunded: true } : c))
      admissionsByClass[id] = (admissionsByClass[id] ?? []).map((a) => ({
        ...a,
        refundedAt: new Date().toISOString(),
      }))
      return route.fulfill(answer({ refundedCount: 1, refundedAmount: 2 }))
    }
    return route.fulfill(answer(null, 501))
  })

  await page.goto('/console/staff/schedules')

  // Staff sidebar must not expose "Điểm danh".
  await expect(page.locator('aside nav').getByRole('button', { name: 'Điểm danh', exact: true })).toHaveCount(0)

  // The one-class wizard entry is gone from this screen: the weekly live program panel replaced it.
  await expect(page.getByRole('button', { name: 'Xếp lịch dạy', exact: true })).toHaveCount(0)
  // Staff keeps its existing rights; the weekly program screen belongs to the manager and administrator.
  await expect(page.getByRole('region', { name: 'Lịch live hàng tuần' })).toHaveCount(0)

  // Switch to list view: shows admittedCount instead of seats.
  await page.getByRole('button', { name: 'Xem dạng danh sách', exact: true }).click()
  await expect(page.getByRole('columnheader', { name: 'Đã vào lớp', exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: '1', exact: true })).toBeVisible()

  // A class not yet over has a pencil that edits its title; a cancelled one has none.
  await expect(page.getByRole('button', { name: 'Sửa tiêu đề Buổi đã hủy', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Sửa tiêu đề Buổi sắp tới', exact: true }).click()
  const titleDialog = page.getByRole('dialog', { name: 'Nội dung buổi học', exact: true })
  await expect(titleDialog.locator('[name="title"]')).toBeVisible()
  await titleDialog.getByRole('button', { name: 'Đóng', exact: true }).click()
  await expect(titleDialog).toBeHidden()

  // SCHEDULED & CANCELLED hide "Hoàn Star".
  await page.getByRole('button', { name: 'Xem chi tiết Buổi sắp tới', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'Chi tiết buổi học', exact: true })
  await expect(sheet.getByRole('button', { name: 'Hoàn Star', exact: true })).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Close', exact: true }).click()

  await page.getByRole('button', { name: 'Xem chi tiết Buổi đã hủy', exact: true }).click()
  await expect(sheet.getByRole('button', { name: 'Hoàn Star', exact: true })).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Close', exact: true }).click()

  // LIVE class shows admissions, the seat count and "Hoàn Star", and no attendance control.
  await page.getByRole('button', { name: 'Xem chi tiết Buổi đang dạy', exact: true }).click()
  await expect(sheet.getByText('Nguyễn Minh Anh', { exact: true })).toBeVisible()
  await expect(sheet.getByText('Đang giữ Star', { exact: true })).toBeVisible()
  await expect(sheet.getByText('Chỗ đã giữ', { exact: true })).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Điểm danh', exact: true })).toHaveCount(0)

  await sheet.getByRole('button', { name: 'Hoàn Star', exact: true }).click()
  const refundDialog = page.getByRole('dialog', { name: 'Hoàn Star buổi học', exact: true })
  await refundDialog.getByRole('button', { name: 'Hoàn Star', exact: true }).click()
  await expect(refundDialog.getByText('Vui lòng nhập lý do hoàn Star.')).toBeVisible()

  await refundDialog.getByLabel('Lý do hoàn Star').fill('Giáo viên sự cố mạng')
  await refundDialog.getByRole('button', { name: 'Hoàn Star', exact: true }).click()
  await expect(refundDialog).toBeHidden()
  await expect(page.getByText('Đã hoàn 2 Star cho 1 học viên.', { exact: true })).toBeVisible()
  expect(refundBodies).toEqual([{ reason: 'Giáo viên sự cố mạng' }])

  expect(fixtureProblems(page)).toMatchObject({ unmatchedRequests: [], pageErrors: [] })
})

// The back office replays a finished class from its detail, as its teacher does.
test('an administrator replays a finished class from its detail', async ({ page }) => {
  await installCrudFixture(page, 'ADMINISTRATOR')
  await mockTeacherZoom(page, true)
  const day = startOfLocalWeek(localToday())
  const finished: ConsoleLiveClass = {
    id: 'lc-finished',
    provider: 'ZOOM_VIDEO_SDK',
    title: 'Buổi đã dạy xong',
    startTime: localDateTimeToInstant(day, 9, 0),
    endTime: localDateTimeToInstant(day, 11, 0),
    status: 'COMPLETED',
    courseId: IDS.main,
    courseTitle: 'MAIN Toán',
    teacherId: IDS.teacher,
    teacherName: 'Giáo viên QA',
    admittedCount: 0,
    refunded: false,
  }
  await page.route('**/api/v1/live-classes**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/v1/live-classes') return route.fulfill(answer([finished]))
    if (path === '/api/v1/live-classes/rules') return route.fulfill(answer(LIVE_CLASS_RULES))
    const [, , action] = path.replace('/api/v1/live-classes', '').split('/')
    if (action === 'admissions') return route.fulfill(answer([]))
    if (action === 'recordings') {
      return route.fulfill(answer([{ id: 'rec-1', status: 'READY', recordingUrl: 'https://files.example.invalid/replay.mp4', urlExpiresAt: null }]))
    }
    return route.fulfill(answer(null, 501))
  })

  await page.route('**/api/v1/absence-reports**', (route) => route.fulfill(answer([])))

  await page.goto('/console/admin/schedules')
  await page.getByRole('button', { name: 'Xem dạng danh sách', exact: true }).click()
  await page.getByRole('button', { name: 'Xem chi tiết Buổi đã dạy xong', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'Chi tiết buổi học', exact: true })
  await expect(sheet.getByRole('link', { name: 'Xem lại', exact: true })).toHaveAttribute('href', 'https://files.example.invalid/replay.mp4')
  // The class met in HocLuc's own room, not on its teacher's Zoom.
  await expect(sheet.getByText('Phòng HocLuc', { exact: true })).toBeVisible()

  expect(fixtureProblems(page)).toMatchObject({ unmatchedRequests: [], pageErrors: [] })
})

// Cancelling one session leaves the others as they are, and staff confirm before it goes.
test('staff cancel one scheduled live session after a confirmation', async ({ page }) => {
  await installCrudFixture(page, 'STAFF')
  await mockTeacherZoom(page, true)
  const monday = startOfLocalWeek(localToday())
  const session = (id: string, title: string, hour: number): ConsoleLiveClass => ({
    id,
    title,
    startTime: localDateTimeToInstant(monday, hour, 0),
    endTime: localDateTimeToInstant(monday, hour + 2, 0),
    status: 'SCHEDULED',
    courseId: IDS.main,
    courseTitle: 'MAIN Toán',
    teacherId: IDS.teacher,
    teacherName: 'Giáo viên QA',
    admittedCount: 0,
    refunded: false,
  })
  let classes: ConsoleLiveClass[] = [session('lc-first', 'Buổi một', 9), session('lc-second', 'Buổi hai', 14)]
  const writes: string[] = []
  await page.route('**/api/v1/live-classes**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/api/v1/live-classes') return route.fulfill(answer(classes))
    const [, id, action] = path.replace('/api/v1/live-classes', '').split('/')
    if (request.method() !== 'GET') writes.push(`${request.method()} ${path}`)
    if (action === 'admissions') return route.fulfill(answer([]))
    if (action === 'cancel' && request.method() === 'POST') {
      classes = classes.map((c) => (c.id === id ? { ...c, status: 'CANCELLED' } : c))
      return route.fulfill(answer(classes.find((c) => c.id === id)))
    }
    return route.fulfill(answer(null, 501))
  })

  await page.goto('/console/staff/schedules')
  await page.getByRole('button', { name: 'Xem dạng danh sách', exact: true }).click()
  await page.getByRole('button', { name: 'Xem chi tiết Buổi một', exact: true }).click()
  await page
    .getByRole('dialog', { name: 'Chi tiết buổi học', exact: true })
    .getByRole('button', { name: 'Hủy buổi', exact: true })
    .click()
  const confirm = page.getByRole('dialog', { name: 'Hủy buổi học này?', exact: true })
  await confirm.getByRole('button', { name: 'Hủy buổi', exact: true }).click()
  await expect(confirm).toBeHidden()
  await expect(page.getByText('Đã hủy buổi học.', { exact: true })).toBeVisible()
  expect(writes).toEqual(['POST /api/v1/live-classes/lc-first/cancel'])
  expect(classes.map((c) => c.status)).toEqual(['CANCELLED', 'SCHEDULED'])
  expect(fixtureProblems(page)).toMatchObject({ unmatchedRequests: [], pageErrors: [] })
})

test('teacher schedule shows admissions without attendance controls and edits session content', async ({ page }) => {
  test.setTimeout(120_000)
  const state = await installQuizFixture(page, 'TEACHER')
  await page.route('**/api/v1/teacher/absence-reports', (route) => route.fulfill(answer([])))
  await page.route('**/api/v1/teacher/zoom', (route) =>
    route.fulfill(
      answer({
        connected: true,
        zoomEmail: 'an@hocluc.test',
        planType: 'LICENSED',
        zoomEnabled: true,
        status: 'CONNECTED',
        lastError: null,
      })
    )
  )

  // The make-up card on this page asks for the booking rules, the shares and the KPI week.
  await page.route('**/api/v1/teacher/live-quotas', (route) => route.fulfill(answer([QUOTA_MATH])))
  await page.route('**/api/v1/teacher/live-kpi**', (route) => route.fulfill(answer(EMPTY_KPI)))

  const today = localToday()
  const weekStart = startOfLocalWeek(today)
  const nextStart = localDateTimeToInstant(addLocalDays(today, 1), 19, 0)
  const nextEnd = localDateTimeToInstant(addLocalDays(today, 1), 21, 0)
  const completedStart = localDateTimeToInstant(weekStart, 9, 0)
  const completedEnd = localDateTimeToInstant(weekStart, 11, 0)

  let upcomingClass: ConsoleLiveClass = {
    id: 'lc-teacher',
    title: 'Toán tối 2-4 · Buổi 1',
    startTime: nextStart,
    endTime: nextEnd,
    status: 'SCHEDULED',
    courseTitle: 'MAIN Toán',
    admittedCount: 3,
    detailsFilled: false,
    refunded: false,
  }
  const completedClass: ConsoleLiveClass = {
    id: 'lc-teacher-done',
    title: 'Buổi đã dạy xong',
    startTime: completedStart,
    endTime: completedEnd,
    status: 'COMPLETED',
    courseTitle: 'MAIN Toán',
    admittedCount: 2,
    detailsFilled: true,
    refunded: false,
  }

  const patched: unknown[] = []
  await page.route('**/api/v1/live-classes**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/api/v1/live-classes') return route.fulfill(answer([completedClass, upcomingClass]))
    if (path === '/api/v1/live-classes/rules') return route.fulfill(answer(LIVE_CLASS_RULES))

    const [, , action] = path.replace('/api/v1/live-classes', '').split('/')
    if (action === 'admissions') {
      return route.fulfill(
        answer([
          {
            studentId: 'stu-1',
            name: 'Nguyễn Minh Anh',
            kind: 'BOOKED',
            state: 'CAPTURED',
            amount: 4,
            paidAt: localDateTimeToInstant(today, 18, 55),
            cancelledAt: null,
            refundedAt: null,
          },
        ])
      )
    }
    if (action === 'details' && request.method() === 'PATCH') {
      patched.push(request.postDataJSON())
      upcomingClass = { ...upcomingClass, ...(request.postDataJSON() as Partial<ConsoleLiveClass>), detailsFilled: true }
      return route.fulfill(answer(upcomingClass))
    }
    return route.fulfill(answer(null, 501))
  })

  await page.goto('/console/teacher/schedule')
  await expect(page.getByText('Chưa điểm danh')).toHaveCount(0)
  await expect(page.getByText('3 học viên đã giữ chỗ')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Điểm danh', exact: true })).toHaveCount(0)

  // Open detail dialog: shows admissions and no attendance button.
  await page.getByRole('button', { name: 'Xem chi tiết Toán tối 2-4 · Buổi 1', exact: true }).click()
  const detail = page.getByRole('dialog', { name: 'Toán tối 2-4 · Buổi 1', exact: true })
  await expect(detail.getByText('Nguyễn Minh Anh', { exact: true })).toBeVisible()
  await expect(detail.getByText('Đã trừ Star', { exact: true })).toBeVisible()
  await expect(detail.getByRole('button', { name: 'Điểm danh', exact: true })).toHaveCount(0)
  // A SCHEDULED class of the teacher's own can be moved and cancelled.
  await expect(detail.getByRole('button', { name: 'Dời buổi', exact: true })).toBeVisible()
  await expect(detail.getByRole('button', { name: 'Hủy buổi', exact: true })).toBeVisible()

  // Open content editor from detail dialog.
  await detail.getByRole('button', { name: 'Nội dung buổi', exact: true }).click()
  const contentDialog = page.getByRole('dialog', { name: 'Nội dung buổi học', exact: true })
  await contentDialog.locator('[name="title"]').fill('Phương trình bậc hai')
  await contentDialog.locator('[name="description"]').fill('Ôn công thức nghiệm và Vi-ét.')
  await contentDialog.getByRole('button', { name: 'Lưu nội dung', exact: true }).click()

  await expect(contentDialog).toBeHidden()
  expect(patched).toEqual([{ title: 'Phương trình bậc hai', description: 'Ôn công thức nghiệm và Vi-ét.' }])
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('a teacher confirms ending a class and can open it again before its scheduled end', async ({ page }) => {
  const state = await installQuizFixture(page, 'TEACHER')
  await page.route('**/api/v1/teacher/absence-reports', (route) => route.fulfill(answer([])))
  await page.route('**/api/v1/teacher/zoom', (route) =>
    route.fulfill(answer({ connected: false, zoomEmail: null, planType: null, zoomEnabled: true, videoSdk: true, useForClasses: false, status: null, lastError: null }))
  )
  await page.route('**/api/v1/teacher/live-quotas', (route) => route.fulfill(answer([QUOTA_MATH])))
  await page.route('**/api/v1/teacher/live-kpi**', (route) => route.fulfill(answer(EMPTY_KPI)))

  const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString()
  let current: ConsoleLiveClass = { id: 'lc-live', title: 'Buổi đang dạy', startTime: at(-10), endTime: at(50), status: 'LIVE', detailsFilled: true }
  const over: ConsoleLiveClass = { id: 'lc-over', title: 'Buổi đã qua giờ', startTime: at(-90), endTime: at(-30), status: 'COMPLETED', detailsFilled: true }
  const calls: string[] = []
  await page.route('**/api/v1/live-classes**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/v1/live-classes') return route.fulfill(answer([over, current]))
    if (path === '/api/v1/live-classes/rules') return route.fulfill(answer(LIVE_CLASS_RULES))
    const action = path.split('/').at(-1)!
    if (action === 'admissions') return route.fulfill(answer([]))
    if (action === 'end' || action === 'start') {
      calls.push(action)
      current = { ...current, status: action === 'end' ? 'COMPLETED' : 'LIVE' }
      return route.fulfill(answer(current))
    }
    return route.fulfill(answer(null, 409))
  })

  await page.goto('/console/teacher/schedule')
  await page.getByRole('button', { name: 'Kết thúc buổi', exact: true }).click()
  const confirm = page.getByRole('dialog', { name: 'Kết thúc buổi học?', exact: true })
  await confirm.getByRole('button', { name: 'Quay lại', exact: true }).click()
  await expect(confirm).toBeHidden()
  expect(calls).toEqual([])
  await page.getByRole('button', { name: 'Kết thúc buổi', exact: true }).click()
  await confirm.getByRole('button', { name: 'Kết thúc buổi', exact: true }).click()
  await expect(page.getByText('Đã kết thúc buổi học.', { exact: true })).toBeVisible()
  expect(calls).toEqual(['end'])

  // Past its scheduled end a class stays closed.
  await page.getByRole('button', { name: /Buổi đã qua giờ/ }).click()
  const past = page.getByRole('dialog', { name: 'Buổi đã qua giờ', exact: true })
  await expect(past).toBeVisible()
  await expect(past.getByRole('button', { name: 'Mở lại lớp', exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: /Buổi đang dạy/ }).click()
  await page.getByRole('dialog', { name: 'Buổi đang dạy', exact: true }).getByRole('button', { name: 'Mở lại lớp', exact: true }).click()
  await expect(page).toHaveURL(/\/live-classes\/lc-live\/room$/)
  expect(calls).toEqual(['end', 'start'])
  expect(state.pageErrors).toEqual([])
})

const QUOTA_MATH = {
  quotaId: 'quota-math',
  courseId: IDS.main,
  courseTitle: 'MAIN Toán',
  phaseId: IDS.phase1,
  phaseName: 'Giai đoạn 1',
  subjectId: SUBJECT,
  subjectName: 'Toán tư duy',
  startsOn: '2026-01-01',
  endsOn: null,
  myWeeklySessions: 2,
  weeklyTotal: 3,
  weeklyCap: 5,
  thisWeek: { mine: 0, all: 1, qualifiedMine: 0 },
}

const EMPTY_KPI = {
  weekStart: '2026-12-07',
  weekEnd: '2026-12-14',
  target: 2,
  scheduled: 0,
  qualified: 0,
  absent: 0,
  lateCancels: 0,
  helpfulRate: null,
  feedbackCount: 0,
  quotas: [],
  pendingMakeups: [],
}
