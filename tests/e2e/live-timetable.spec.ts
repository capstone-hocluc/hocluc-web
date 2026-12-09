import { expect, test, type Page } from '@playwright/test'
import { fixtureProblems, IDS, installCrudFixture } from './core-crud-fixture'
import { installQuizFixture } from './quiz-permissions-fixture'
import { localDateTimeToInstant, localToday, startOfLocalWeek, addLocalDays } from '../../src/lib/scheduling'
import { dateKeyOfInstant, formatClockFromInstant } from '../../src/lib/liveScheduleFormat'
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

  // Wizard creates timetable without capacity field or payload.
  await page.getByRole('button', { name: 'Xếp lịch dạy', exact: true }).click()
  const wizard = page.getByRole('dialog', { name: 'Xếp lịch dạy', exact: true })
  await wizard.getByLabel('Tên lớp').fill('Toán tối 2-4')
  await wizard.getByRole('button', { name: 'Tiếp tục', exact: true }).click()
  await expect(wizard.getByLabel('Số chỗ mỗi buổi')).toHaveCount(0)
  await wizard.getByRole('button', { name: 'Xem trước', exact: true }).click()
  await expect(wizard.getByText(/chỗ/)).toHaveCount(0)
  await wizard.getByRole('button', { name: 'Tạo 1 buổi', exact: true }).click()
  await expect(wizard).toBeHidden()
  await expect(page.getByRole('status').filter({ hasText: 'bỏ qua 1 buổi' })).toContainText('Giảng viên bận')
  expect('capacity' in previewBodies[0]).toBe(false)
  expect('capacity' in createBodies[0]).toBe(false)

  // Switch to list view: shows admittedCount instead of seats.
  await page.getByRole('button', { name: 'Xem dạng danh sách', exact: true }).click()
  await expect(page.getByRole('columnheader', { name: 'Đã vào lớp', exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: '1', exact: true })).toBeVisible()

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

test('teacher schedule shows admissions without attendance controls and edits session content', async ({ page }) => {
  test.setTimeout(120_000)
  const state = await installQuizFixture(page, 'TEACHER')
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
  await page.getByRole('button', { name: /Toán tối 2-4 · Buổi 1/ }).click()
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

const QUOTA_ALGEBRA = { ...QUOTA_MATH, quotaId: 'quota-algebra', subjectName: 'Đại số' }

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

function errorAnswer(message: string, code: string, status = 400) {
  return {
    status,
    contentType: 'application/json',
    body: JSON.stringify({ success: false, status, message, code, data: null }),
  }
}

test('teacher booking suggests the first bookable quarter hour of the scheduling timezone', async ({ page }) => {
  test.setTimeout(120_000)
  const state = await installQuizFixture(page, 'TEACHER')
  const booked: Array<Record<string, unknown>> = []

  await page.route('**/api/v1/live-classes/rules', (route) => route.fulfill(answer(LIVE_CLASS_RULES)))
  await page.route('**/api/v1/teacher/live-quotas', (route) => route.fulfill(answer([QUOTA_MATH])))
  await page.route('**/api/v1/teacher/live-kpi**', (route) => route.fulfill(answer(EMPTY_KPI)))
  await page.route('**/api/v1/teacher/live-sessions**', async (route) => {
    const request = route.request()
    if (new URL(request.url()).pathname.endsWith('/busy')) return route.fulfill(answer([]))
    booked.push(request.postDataJSON() as Record<string, unknown>)
    return route.fulfill(answer([{ id: 'lc-booked', title: 'Giải đáp Toán tư duy', status: 'SCHEDULED' }]))
  })

  await page.goto('/console/teacher/live-booking')
  await expect(page.getByText('Chỉ tiêu của bạn')).toBeVisible()

  const beforeDialog = Date.now()
  await page.getByRole('button', { name: 'Đăng ký buổi', exact: true }).click()

  const dialog = page.getByRole('dialog', { name: 'Đăng ký buổi giải đáp', exact: true })
  const suggestedClock = await dialog.getByLabel('Giờ bắt đầu').inputValue()
  // The suggestion must be a value the clock select really offers, not the truncated earliest minute.
  expect(['00', '15', '30', '45']).toContain(suggestedClock.slice(3))

  await dialog.getByRole('button', { name: 'Đặt buổi', exact: true }).click()
  await expect(dialog).toBeHidden()

  expect(booked).toHaveLength(1)
  const startTime = booked[0].startTime as string
  expect(formatClockFromInstant(startTime)).toBe(suggestedClock)

  const earliestMs = beforeDialog + LIVE_CLASS_RULES.bookingLeadDays * 86_400_000
  const startMs = Date.parse(startTime)
  const suggestedDateKey = dateKeyOfInstant(startTime)
  // The clock select's own list: the suggestion has to be one of these, in the scheduling timezone.
  const offered = (() => {
    const list: string[] = []
    for (let hour = 6; hour <= 22; hour += 1) {
      for (const minute of [0, 15, 30, 45]) {
        if (hour === 22 && minute > 30) break
        list.push(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`)
      }
    }
    return list
  })()
  const step = offered.indexOf(suggestedClock)
  expect(step).toBeGreaterThan(-1)
  const clockOf = (clock: string, dateKey: string) =>
    Date.parse(localDateTimeToInstant(dateKey, Number(clock.slice(0, 2)), Number(clock.slice(3))))
  const previousStep = step === 0 ? clockOf('22:30', addLocalDays(suggestedDateKey, -1)) : clockOf(offered[step - 1], suggestedDateKey)
  // Never before the earliest bookable instant …
  expect(startMs).toBeGreaterThanOrEqual(earliestMs - 60_000)
  // … and one step of the select earlier would already be too soon, so it is the first one that fits.
  expect(previousStep).toBeLessThan(earliestMs + 60_000)

  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('the busy week is loaded for the quota the teacher is looking at', async ({ page }) => {
  test.setTimeout(120_000)
  await installQuizFixture(page, 'TEACHER')
  const busyQuotaIds: Array<string | null> = []

  await page.route('**/api/v1/live-classes/rules', (route) => route.fulfill(answer(LIVE_CLASS_RULES)))
  await page.route('**/api/v1/teacher/live-quotas', (route) =>
    route.fulfill(answer([QUOTA_MATH, QUOTA_ALGEBRA]))
  )
  await page.route('**/api/v1/teacher/live-kpi**', (route) => route.fulfill(answer(EMPTY_KPI)))
  await page.route('**/api/v1/teacher/live-sessions/busy**', (route) => {
    busyQuotaIds.push(new URL(route.request().url()).searchParams.get('quotaId'))
    return route.fulfill(answer([]))
  })

  await page.goto('/console/teacher/live-booking')
  await expect(page.getByText('Chỉ tiêu của bạn')).toBeVisible()
  // The busy week is asked for with a quota, so the course's other classes come back too.
  // StrictMode mounts twice, so the same request may be seen more than once.
  await expect.poll(() => busyQuotaIds.includes('quota-math')).toBe(true)
  expect(busyQuotaIds).not.toContain(null)

  // The trigger's accessible name is the picked value followed by the select's own label.
  await page.getByRole('button', { name: 'MAIN Toán · Toán tư duy Chỉ tiêu', exact: true }).click()
  await page.locator('[data-hocluc-select-menu]').getByText('MAIN Toán · Đại số', { exact: true }).click()
  await expect.poll(() => busyQuotaIds.includes('quota-algebra')).toBe(true)
})

test('a move that changes nothing sends no request, and only the changed fields', async ({ page }) => {
  test.setTimeout(120_000)
  const state = await installQuizFixture(page, 'TEACHER')
  const moveBodies: Array<Record<string, unknown>> = []

  const today = localToday()
  const moveDate = addLocalDays(today, 5)
  const movableClass: ConsoleLiveClass = {
    id: 'lc-movable',
    title: 'Buổi dời được',
    startTime: localDateTimeToInstant(moveDate, 19, 0),
    endTime: localDateTimeToInstant(moveDate, 21, 0),
    status: 'SCHEDULED',
    courseTitle: 'MAIN Toán',
    admittedCount: 2,
    bookedCount: 2,
    detailsFilled: true,
    refunded: false,
  }

  await page.route('**/api/v1/teacher/zoom', (route) =>
    route.fulfill(answer({ connected: true, zoomEmail: 'an@hocluc.test', planType: 'LICENSED', zoomEnabled: true, status: 'CONNECTED', lastError: null }))
  )
  await page.route('**/api/v1/teacher/live-sessions/**', (route) => {
    moveBodies.push(route.request().postDataJSON() as Record<string, unknown>)
    return route.fulfill(answer({ ...movableClass, endTime: localDateTimeToInstant(moveDate, 20, 30) }))
  })
  await page.route('**/api/v1/live-classes**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/v1/live-classes') return route.fulfill(answer([movableClass]))
    if (path === '/api/v1/live-classes/rules') return route.fulfill(answer(LIVE_CLASS_RULES))
    if (path.endsWith('/admissions')) return route.fulfill(answer([]))
    return route.fulfill(answer(null, 501))
  })

  await page.goto('/console/teacher/schedule')
  const weeksAhead = Math.round(
    (Date.parse(startOfLocalWeek(moveDate)) - Date.parse(startOfLocalWeek(today))) / (7 * 86_400_000)
  )
  for (let week = 0; week < weeksAhead; week += 1) {
    await page.getByRole('button', { name: 'Tuần sau', exact: true }).click()
  }

  await page.getByRole('button', { name: /Buổi dời được/ }).first().click()
  const detail = page.getByRole('dialog', { name: 'Buổi dời được', exact: true })
  await detail.getByRole('button', { name: 'Dời buổi', exact: true }).click()

  const move = page.getByRole('dialog', { name: 'Dời buổi', exact: true })
  // Nothing changed yet: the backend would still release every seat, so the save stays off.
  await expect(move.getByText('Buổi học giữ nguyên như đã xếp.')).toBeVisible()
  await expect(move.getByRole('button', { name: 'Dời buổi', exact: true })).toBeDisabled()
  expect(moveBodies).toEqual([])

  await move.locator('[name="duration"]').fill('90')
  await expect(move.getByRole('button', { name: 'Dời buổi', exact: true })).toBeEnabled()
  await move.getByRole('button', { name: 'Dời buổi', exact: true }).click()
  await expect(move).toBeHidden()

  expect(moveBodies).toEqual([{ durationMinutes: 90 }])
  expect(state.pageErrors).toEqual([])
})

test('the quota dialog shows the server message for LIVE_QUOTA_INVALID', async ({ page }) => {
  test.setTimeout(120_000)
  await installCrudFixture(page, 'MANAGER')
  const serverMessage = 'Giảng viên Trần Thị B không dạy môn này.'
  const saves: string[] = []

  const quota = {
    id: 'quota-1',
    courseId: IDS.main,
    courseTitle: 'MAIN Toán',
    phaseId: IDS.phase1,
    phaseName: 'Giai đoạn 1',
    phaseSequence: 1,
    subjectId: SUBJECT,
    subjectName: 'Toán tư duy',
    startsOn: '2026-12-01',
    endsOn: null,
    active: true,
    weeklyTotal: 3,
    teachers: [
      { teacherId: IDS.teacher, name: 'Giáo viên QA', weeklySessions: 2 },
      { teacherId: '40000000-0000-0000-0000-000000000009', name: 'Trần Thị B', weeklySessions: 1 },
    ],
    thisWeek: { scheduled: 1, qualified: 0 },
    nextWeek: { scheduled: 0 },
  }

  await page.route('**/api/v1/live-classes/rules', (route) => route.fulfill(answer(LIVE_CLASS_RULES)))
  await page.route('**/api/v1/live-quotas**', (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/api/v1/live-quotas') return route.fulfill(answer([quota]))
    if (path === '/api/v1/live-quotas/eligible-teachers') {
      return route.fulfill(answer([{ teacherId: IDS.teacher, name: 'Giáo viên QA', email: 'giao@hocluc.test' }]))
    }
    if (request.method() === 'PUT') {
      saves.push(path)
      return route.fulfill(errorAnswer(serverMessage, 'LIVE_QUOTA_INVALID'))
    }
    return route.fulfill(answer(null, 501))
  })

  await page.goto('/console/manager/live-quotas')
  await page.getByRole('button', { name: 'Sửa', exact: true }).click()

  const dialog = page.getByRole('dialog', { name: 'Sửa chỉ tiêu lớp giải đáp', exact: true })
  // A share holder who is no longer eligible keeps their own name.
  await expect(dialog.getByText('Trần Thị B', { exact: true })).toBeVisible()
  await expect(dialog.getByText('Giảng viên đã giao')).toHaveCount(0)

  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(dialog.getByText(serverMessage, { exact: true })).toBeVisible()
  await expect(dialog.getByText('Chỉ tiêu không hợp lệ.')).toHaveCount(0)
  expect(saves).toEqual([`/api/v1/live-quotas/${quota.id}`])
})
