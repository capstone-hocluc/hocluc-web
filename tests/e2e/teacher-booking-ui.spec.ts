import { expect, test, type Page } from '@playwright/test'
import { installQuizFixture } from './quiz-permissions-fixture'
import { addLocalDays, localDateTimeToInstant, localToday, startOfLocalWeek } from '../../src/lib/scheduling'
import { formatDdMm } from '../../src/lib/liveScheduleFormat'
import type { SlotCell, TeacherWeek, WeekSummary } from '../../src/services/liveWeekService'

/** Screenshots land here; the run's own SHOT_PREFIX names them before- or after-the rebuild. */
const SHOTS = `test-results/teacher-booking-ui/${process.env.SHOT_PREFIX ?? 'after'}`

const RULES = {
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

const BOOKING_QUOTA = {
  quotaId: 'quota-math',
  courseId: '10000000-0000-0000-0000-000000000001',
  courseTitle: 'MAIN Toán',
  phaseId: '20000000-0000-0000-0000-000000000001',
  phaseName: 'Giai đoạn 1',
  subjectId: '61000000-0000-0000-0000-000000000001',
  subjectName: 'Toán tư duy',
  startsOn: '2026-01-01',
  endsOn: null,
  myWeeklySessions: 2,
  weeklyTotal: 3,
  weeklyCap: 5,
  thisWeek: { mine: 0, all: 1, qualifiedMine: 0 },
}

const weekStart = addLocalDays(startOfLocalWeek(localToday()), 7)
const weekEnd = addLocalDays(weekStart, 6)
const dayAt = (offset: number) => addLocalDays(weekStart, offset)

function summary(overrides: Partial<WeekSummary> = {}): WeekSummary {
  return {
    weekStart,
    weekEnd,
    status: 'OPEN',
    openedAt: localDateTimeToInstant(localToday(), 8, 0),
    publishedAt: null,
    autoPublishAt: localDateTimeToInstant(localToday(), 23, 0),
    priorityUntil: localDateTimeToInstant(localToday(), 6, 0),
    needed: 6,
    claimed: 2,
    ...overrides,
  }
}

function cell(day: number, startTime: string, overrides: Partial<SlotCell> = {}): SlotCell {
  return {
    slotId: `slot-${day}-${startTime}`,
    date: dayAt(day),
    startTime,
    durationMinutes: 90,
    classId: null,
    teacherId: null,
    teacherName: null,
    mine: false,
    state: 'FREE',
    ...overrides,
  }
}

/** The week the teacher sees: two quotas, one slot already theirs, one taken by a colleague. */
function board(overrides: Partial<TeacherWeek> = {}): TeacherWeek {
  return {
    week: summary(),
    canClaimNow: true,
    waitReason: null,
    quotas: [
      {
        quotaId: 'quota-math',
        courseTitle: 'MAIN Toán',
        phaseName: 'Giai đoạn 1',
        subjectName: 'Toán tư duy',
        mySessions: 2,
        myClaimed: 1,
        cells: [
          cell(1, '19:00', { state: 'MINE', mine: true, classId: 'lc-mine', teacherName: 'Giáo viên QA' }),
          cell(1, '21:00'),
          cell(2, '19:00', { state: 'TAKEN', classId: 'lc-taken', teacherName: 'Trần Thị B' }),
          cell(3, '09:00', { state: 'PAST_LEAD' }),
        ],
      },
      {
        quotaId: 'quota-algebra',
        courseTitle: 'MAIN Toán',
        phaseName: 'Giai đoạn 1',
        subjectName: 'Đại số',
        mySessions: 1,
        myClaimed: 0,
        cells: [cell(4, '19:00')],
      },
    ],
    ...overrides,
  }
}

function answer(data: unknown, status = 200) {
  return {
    status,
    contentType: 'application/json',
    body: JSON.stringify({ success: status < 400, status, message: 'OK', data }),
  }
}

/**
 * The page's own API: the week list, the week board, and the two claims. `liveWeeks` is the board
 * the fixture serves and mutates, so a claim is visible the moment the answer lands.
 */
async function mockTeacherWeeks(page: Page, liveWeeks: TeacherWeek | null) {
  const calls: Array<{ method: string; path: string; body: Record<string, unknown> }> = []
  await page.route('**/api/v1/teacher/live-weeks**', (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    const body = (request.postDataJSON() ?? {}) as Record<string, unknown>
    if (path === '/api/v1/teacher/live-weeks') {
      // The list only ever carries weeks that take claims; a week published while the teacher
      // watches it still shows here, and the board below is what says otherwise.
      return route.fulfill(answer(liveWeeks ? [{ ...liveWeeks.week, status: 'OPEN' }] : []))
    }
    calls.push({ method: request.method(), path, body })
    if (!liveWeeks) return route.fulfill(answer(null, 404))
    if (path.endsWith('/claims') && request.method() === 'POST') {
      const slotId = body.slotId as string
      liveWeeks.quotas = liveWeeks.quotas.map((quota) =>
        quota.quotaId !== body.quotaId
          ? quota
          : {
              ...quota,
              myClaimed: quota.myClaimed + 1,
              cells: quota.cells.map((item) =>
                item.slotId === slotId
                  ? { ...item, mine: true, state: 'MINE' as const, classId: `lc-${slotId}`, teacherName: 'Giáo viên QA' }
                  : item
              ),
            }
      )
      return route.fulfill(answer(liveWeeks))
    }
    if (request.method() === 'DELETE') {
      const classId = decodeURIComponent(path.split('/').at(-1) ?? '')
      liveWeeks.quotas = liveWeeks.quotas.map((quota) => ({
        ...quota,
        myClaimed: Math.max(0, quota.myClaimed - (quota.cells.some((item) => item.classId === classId) ? 1 : 0)),
        cells: quota.cells.map((item) =>
          item.classId === classId
            ? { ...item, mine: false, state: 'FREE' as const, classId: null, teacherName: null }
            : item
        ),
      }))
      return route.fulfill(answer(liveWeeks))
    }
    return route.fulfill(answer(liveWeeks))
  })
  return calls
}

async function mockMakeups(page: Page, pendingMakeups: unknown[]) {
  await page.route('**/api/v1/live-classes/rules', (route) => route.fulfill(answer(RULES)))
  await page.route('**/api/v1/teacher/live-quotas', (route) => route.fulfill(answer([BOOKING_QUOTA])))
  await page.route('**/api/v1/teacher/live-kpi**', (route) =>
    route.fulfill(
      answer({
        weekStart,
        weekEnd,
        target: 2,
        scheduled: 1,
        qualified: 0,
        absent: 0,
        lateCancels: 0,
        helpfulRate: null,
        feedbackCount: 0,
        quotas: [],
        pendingMakeups,
      })
    )
  )
}

const MAKEUP = {
  liveClassId: 'lc-make-up',
  title: 'Toán tư duy · Buổi 3',
  startTime: localDateTimeToInstant(dayAt(-3), 19, 0),
  makeupDueAt: localDateTimeToInstant(dayAt(4), 23, 59),
  overdue: false,
}

async function openPage(page: Page) {
  await page.goto('/console/teacher/live-booking')
  await expect(page.getByRole('heading', { name: 'Nhận ca', level: 1 })).toBeVisible()
  await expect(page.getByText('Buổi bù chờ đặt')).toBeVisible()
}

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true })
}

/** Every free slot keeps its button but none of them takes the claim. */
async function expectClaimsDisabled(page: Page) {
  const claims = page.getByRole('button', { name: /^Nhận ca / })
  expect(await claims.count()).toBeGreaterThan(0)
  for (const claim of await claims.all()) await expect(claim).toBeDisabled()
}

/**
 * Before/after evidence. These assert nothing, so they run against the old page too: install the
 * fixture, let it settle, take the picture.
 */
async function capture(page: Page, name: string) {
  await page.goto('/console/teacher/live-booking')
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${SHOTS}/capture-${name}.png`, fullPage: true })
}

test.describe('captures', () => {
  test('open week', async ({ page }) => {
    test.setTimeout(120_000)
    await installQuizFixture(page, 'TEACHER')
    await mockTeacherWeeks(page, board())
    await mockMakeups(page, [MAKEUP])
    await capture(page, 'open-week')
  })

  test('published week', async ({ page }) => {
    test.setTimeout(120_000)
    await installQuizFixture(page, 'TEACHER')
    await mockTeacherWeeks(
      page,
      board({
        week: summary({ status: 'PUBLISHED', publishedAt: localDateTimeToInstant(localToday(), 22, 0) }),
        canClaimNow: false,
        waitReason: 'Tuần đã công bố lúc 22:00 nên không thể nhận ca.',
      })
    )
    await mockMakeups(page, [])
    await capture(page, 'published-week')
  })

  test('no quota', async ({ page }) => {
    test.setTimeout(120_000)
    await installQuizFixture(page, 'TEACHER')
    await mockTeacherWeeks(page, board({ quotas: [] }))
    await mockMakeups(page, [])
    await capture(page, 'no-quota')
  })

  test('no open week', async ({ page }) => {
    test.setTimeout(120_000)
    await installQuizFixture(page, 'TEACHER')
    await mockTeacherWeeks(page, null)
    await mockMakeups(page, [])
    await capture(page, 'no-open-week')
  })

  test('no slot templates', async ({ page }) => {
    test.setTimeout(120_000)
    await installQuizFixture(page, 'TEACHER')
    const liveWeeks = board()
    liveWeeks.quotas = [{ ...liveWeeks.quotas[0], cells: [] }, liveWeeks.quotas[1]]
    await mockTeacherWeeks(page, liveWeeks)
    await mockMakeups(page, [])
    await capture(page, 'no-slot-templates')
  })
})

test('an open week shows one card per quota and a claim can be taken back', async ({ page }) => {
  test.setTimeout(120_000)
  const state = await installQuizFixture(page, 'TEACHER')
  const liveWeeks = board()
  const calls = await mockTeacherWeeks(page, liveWeeks)
  await mockMakeups(page, [MAKEUP])

  await openPage(page)
  // One toolbar row: the picker, the reload, the week's state and its deadline.
  const toolbar = page.getByRole('button', { name: 'Tải lại tuần dạy' }).locator('xpath=ancestor::section[1]')
  await expect(toolbar.getByText('Đang nhận ca')).toBeVisible()
  await expect(toolbar.getByText(/Nhận ca đến/)).toBeVisible()
  await expect(toolbar.getByRole('button', { name: /Tuần dạy$/ })).toBeVisible()

  // Two quotas: the tab row names them, so the card header carries only the count.
  await expect(page.getByRole('tab', { name: 'Toán tư duy' })).toBeVisible()
  const card = page.locator('section').filter({ has: page.getByRole('table', { name: 'Ca chuẩn trong tuần' }) }).first()
  await expect(card.getByText(/^Đã nhận \d+ \/ \d+ buổi$/)).toContainText('1 / 2 buổi')

  // A slot of the teacher's own, a colleague's, and one past the lead time.
  await expect(card.getByRole('button', { name: `Bỏ ca 19:00 ngày ${formatDdMm(dayAt(1))}` })).toBeEnabled()
  await expect(card.getByText('Trần Thị B')).toBeVisible()
  await expect(card.getByRole('button', { name: 'Quá hạn' })).toBeDisabled()
  await shot(page, 'open-week')

  // Claim the free slot, then take it back.
  const claim = card.getByRole('button', { name: `Nhận ca 21:00 ngày ${formatDdMm(dayAt(1))}` })
  await claim.click()
  await expect(card.getByText(/^Đã nhận \d+ \/ \d+ buổi$/)).toContainText('2 / 2 buổi')
  await expect(card.getByRole('button', { name: `Bỏ ca 21:00 ngày ${formatDdMm(dayAt(1))}` })).toBeEnabled()
  await shot(page, 'open-week-claimed')

  await card.getByRole('button', { name: `Bỏ ca 21:00 ngày ${formatDdMm(dayAt(1))}` }).click()
  await expect(card.getByText(/^Đã nhận \d+ \/ \d+ buổi$/)).toContainText('1 / 2 buổi')
  await expect(card.getByRole('button', { name: `Nhận ca 21:00 ngày ${formatDdMm(dayAt(1))}` })).toBeEnabled()

  // The second quota is its own card behind its own tab.
  await page.getByRole('tab', { name: 'Đại số' }).click()
  const algebra = page.locator('section').filter({ has: page.getByRole('table', { name: 'Ca chuẩn trong tuần' }) }).first()
  await expect(algebra.getByText(/^Đã nhận \d+ \/ \d+ buổi$/)).toContainText('0 / 1 buổi')
  await expect(algebra.getByRole('button', { name: `Nhận ca 19:00 ngày ${formatDdMm(dayAt(4))}` })).toBeEnabled()
  await shot(page, 'open-week-second-quota')

  // The make-up card opens its dialog and closes again without booking.
  await page.getByRole('button', { name: 'Đặt buổi bù' }).click()
  const dialog = page.getByRole('dialog', { name: 'Đặt buổi bù', exact: true })
  await expect(dialog).toBeVisible()
  await shot(page, 'make-up-dialog')
  await dialog.getByRole('button', { name: 'Hủy', exact: true }).click()
  await expect(dialog).toBeHidden()

  expect(calls.map((call) => `${call.method} ${call.path.replace(weekStart, ':week')}`)).toContain(
    `POST /api/v1/teacher/live-weeks/:week/claims`
  )
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('a published week tells why once and takes no claim', async ({ page }) => {
  test.setTimeout(120_000)
  const state = await installQuizFixture(page, 'TEACHER')
  const liveWeeks = board({
    week: summary({ status: 'PUBLISHED', publishedAt: localDateTimeToInstant(localToday(), 22, 0) }),
    canClaimNow: false,
    waitReason: 'Tuần đã công bố lúc 22:00 nên không thể nhận ca.',
  })
  await mockTeacherWeeks(page, liveWeeks)
  await mockMakeups(page, [])

  await openPage(page)
  const toolbar = page.getByRole('button', { name: 'Tải lại tuần dạy' }).locator('xpath=ancestor::section[1]')
  await expect(toolbar.getByText('Đã công bố')).toBeVisible()
  await expect(toolbar.getByText(/Nhận ca đến/)).toHaveCount(0)

  // One notice, in the backend's own words, and nothing else scattered about.
  await expect(page.getByRole('status').filter({ hasText: 'Tuần đã công bố lúc 22:00' })).toHaveCount(1)
  await expectClaimsDisabled(page)
  // A published week holds what the teacher has, so nothing can be given back either.
  await expect(page.getByRole('button', { name: /Bỏ ca/ })).toHaveCount(0)
  await expect(page.getByText(/^Đã nhận \d+ \/ \d+ buổi$/).first()).toBeVisible()
  await shot(page, 'published-week')

  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('the priority wait window is one notice and the claim stays off', async ({ page }) => {
  test.setTimeout(120_000)
  await installQuizFixture(page, 'TEACHER')
  const liveWeeks = board({
    canClaimNow: false,
    waitReason: 'Đang trong thời gian ưu tiên, bạn được nhận ca từ 20:00 hôm nay.',
  })
  await mockTeacherWeeks(page, liveWeeks)
  await mockMakeups(page, [])

  await openPage(page)
  await expect(page.getByRole('status').filter({ hasText: 'Đang trong thời gian ưu tiên' })).toHaveCount(1)
  await expectClaimsDisabled(page)
  // The week is still open, so what the teacher already holds can be given back.
  await expect(page.getByRole('button', { name: /Bỏ ca/ })).toHaveCount(1)
  await shot(page, 'priority-wait')
})

test('a quota with no standard slot says so instead of an empty grid', async ({ page }) => {
  test.setTimeout(120_000)
  await installQuizFixture(page, 'TEACHER')
  const liveWeeks = board()
  liveWeeks.quotas = [{ ...liveWeeks.quotas[0], cells: [] }, liveWeeks.quotas[1]]
  await mockTeacherWeeks(page, liveWeeks)
  await mockMakeups(page, [])

  await openPage(page)
  await expect(page.getByText('Tuần này chưa có ca chuẩn, hãy liên hệ quản lý.')).toBeVisible()
  await expect(page.getByRole('table', { name: 'Ca chuẩn trong tuần' })).toHaveCount(0)
  await shot(page, 'no-slot-templates')
})

test('a teacher with no quota in the week sees the empty state', async ({ page }) => {
  test.setTimeout(120_000)
  const state = await installQuizFixture(page, 'TEACHER')
  await mockTeacherWeeks(page, board({ quotas: [] }))
  await mockMakeups(page, [])

  await openPage(page)
  await expect(page.getByText('Bạn chưa có chỉ tiêu nào trong tuần này.')).toBeVisible()
  await expect(page.getByRole('table', { name: 'Ca chuẩn trong tuần' })).toHaveCount(0)
  await shot(page, 'no-quota')

  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('no open week leaves one empty state and no grid', async ({ page }) => {
  test.setTimeout(120_000)
  const state = await installQuizFixture(page, 'TEACHER')
  await mockTeacherWeeks(page, null)
  await mockMakeups(page, [])

  await openPage(page)
  await expect(page.getByText('Chưa có tuần đang nhận ca.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Tuần dạy$/ })).toHaveCount(0)
  await expect(page.getByRole('table', { name: 'Ca chuẩn trong tuần' })).toHaveCount(0)
  await shot(page, 'no-open-week')

  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})
