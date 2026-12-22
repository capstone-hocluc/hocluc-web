import { expect, test, type Page, type Route } from '@playwright/test'
import { installCrudFixture } from './core-crud-fixture'
import { addLocalDays, localDateTimeToInstant, localToday } from '../../src/lib/scheduling'
import { dayOfWeekFromDateKey } from '../../src/lib/liveScheduleFormat'
import type { LiveProgramSessionInput } from '../../src/services/liveProgramService'

/** Weekly live scheduling UI with mocked responses matching the live-program API contract. */

const PARENT = '12000000-0000-0000-0000-000000000000'
const SUBJECT_A = '12000000-0000-0000-0000-000000000001'
const SUBJECT_B = '12000000-0000-0000-0000-000000000002'
const SUBJECT_C = '12000000-0000-0000-0000-000000000003'
const SUBJECT_D = '12000000-0000-0000-0000-000000000004'
const TEACHER_A = '40000000-0000-0000-0000-00000000000a'
const TEACHER_B = '40000000-0000-0000-0000-00000000000b'
const TEACHER_C = '40000000-0000-0000-0000-00000000000c'
const SUBJECT_NAMES: Record<string, string> = {
  [SUBJECT_A]: 'Đại số',
  [SUBJECT_B]: 'Hình học',
  [SUBJECT_C]: 'Xác suất',
  [SUBJECT_D]: 'Không ai dạy',
}
const TEACHER_NAMES: Record<string, string> = {
  [TEACHER_A]: 'GV Một',
  [TEACHER_B]: 'GV Hai',
  [TEACHER_C]: 'GV Ba',
}
const ELIGIBLE: Record<string, string[]> = {
  [SUBJECT_A]: [TEACHER_A],
  [SUBJECT_B]: [TEACHER_B],
  [SUBJECT_C]: [TEACHER_C],
  [SUBJECT_D]: [],
}

const START = localToday()
const END = addLocalDays(START, 28)
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function answer(data: unknown, status = 200, code?: string, message = 'OK', errors?: Record<string, string>) {
  return {
    status,
    contentType: 'application/json',
    body: JSON.stringify({ success: status < 400, status, code, message, data, errors }),
  }
}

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

/** Every occurrence the repetition produces, the way the backend repeats a row weekly inside the range. */
function occurrences(rows: LiveProgramSessionInput[]) {
  const out: { row: LiveProgramSessionInput; date: string }[] = []
  rows.forEach((row) => {
    let date = START
    while (dayOfWeekFromDateKey(date) !== row.dayOfWeek) date = addLocalDays(date, 1)
    while (date <= END) {
      out.push({ row, date })
      date = addLocalDays(date, 7)
    }
  })
  return out
}

function sessionView(index: number, row: LiveProgramSessionInput, date: string, over: Record<string, unknown> = {}) {
  const [startHour, startMinute] = row.startTime.split(':').map(Number)
  const [endHour, endMinute] = row.endTime.split(':').map(Number)
  return {
    index,
    liveClassId: null,
    date,
    start: row.startTime,
    end: row.endTime,
    startTime: localDateTimeToInstant(date, startHour, startMinute),
    endTime: localDateTimeToInstant(date, endHour, endMinute),
    weekStart: date,
    subjectId: row.subjectId,
    subjectName: SUBJECT_NAMES[row.subjectId],
    teacherId: row.teacherId,
    teacherName: TEACHER_NAMES[row.teacherId],
    title: 'Live 3 buổi',
    attention: null,
    errors: [],
    teacherOptions: [
      {
        teacherId: row.teacherId,
        name: TEACHER_NAMES[row.teacherId],
        primary: true,
        availability: 'FREE',
        conflict: 'NONE',
        selectable: true,
      },
    ],
    ...over,
  }
}

interface ProgramMock {
  previewBodies: Record<string, unknown>[]
  createBodies: Record<string, unknown>[]
  previewFails: boolean
  loseFirstCreate: boolean
  rejectLast: boolean
  minDurationMinutes: number
}

async function installProgramFixture(page: Page, initial: Partial<ProgramMock> = {}): Promise<ProgramMock> {
  await installCrudFixture(page, 'MANAGER')
  const mock: ProgramMock = {
    previewBodies: [],
    createBodies: [],
    previewFails: false,
    loseFirstCreate: false,
    rejectLast: false,
    minDurationMinutes: 45,
    ...initial,
  }
  const stored = new Map<string, Record<string, unknown>>()
  let lostOne = false

  await page.route('**/api/v1/categories', (route) =>
    route.fulfill(
      answer([
        { id: PARENT, name: 'Toán', slug: 'toan', parentId: null, active: true, sortOrder: 0 },
        { id: 'child-only', name: 'Môn con không hiện', slug: 'mon-con', parentId: PARENT, active: true, sortOrder: 1 },
        ...Object.entries(SUBJECT_NAMES).map(([id, name], index) => ({
          id,
          name,
          slug: `mon-${index}`,
          parentId: null,
          active: true,
          sortOrder: index + 1,
        })),
      ])
    )
  )
  await page.route('**/api/v1/live-classes/rules', (route) =>
    route.fulfill(answer({ ...RULES, minDurationMinutes: mock.minDurationMinutes }))
  )
  // The manager screen also renders the absence-report queue that the parallel absence work added.
  await page.route('**/api/v1/absence-reports**', (route) => route.fulfill(answer([])))
  await page.route('**/api/v1/live-quotas/eligible-teachers*', (route) => {
    const subjectId = new URL(route.request().url()).searchParams.get('subjectId') ?? ''
    return route.fulfill(
      answer(
        (ELIGIBLE[subjectId] ?? []).map((teacherId) => ({
          teacherId,
          name: TEACHER_NAMES[teacherId],
          email: `${teacherId}@hocluc.test`,
        }))
      )
    )
  })

  const resultOf = (rows: LiveProgramSessionInput[], created: boolean) => {
    const generated = occurrences(rows)
    const sessions = generated.map((item, index) => {
      const last = created && mock.rejectLast && index === generated.length - 1
      return sessionView(index + 1, item.row, item.date, {
        liveClassId: created && !last ? `lc-${index + 1}` : null,
        errors: last ? ['Giảng viên đã có lớp khác vào giờ này.'] : [],
      })
    })
    return {
      memberPrice: 4,
      outsiderPrice: 8,
      sessions,
      coverage: [{ weekStart: START, weekEnd: addLocalDays(START, 6), target: 3, planned: 2, missing: 1 }],
      warnings: [],
      createdCount: created ? sessions.filter((session) => session.liveClassId).length : 0,
      rejectedCount: created ? sessions.filter((session) => (session.errors as string[]).length > 0).length : 0,
      canCreate: !created && sessions.every((session) => (session.errors as string[]).length === 0),
      replayed: false,
    }
  }

  await page.route('**/api/v1/live-programs/preview', async (route: Route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>
    mock.previewBodies.push(body)
    if (mock.previewFails) {
      return route.fulfill(
        answer(null, 400, 'LIVE_PROGRAM_INVALID', 'Cấu hình lịch chung không hợp lệ.', {
          'sessions[0].teacherId': 'Giảng viên không được phân công dạy môn này.',
        })
      )
    }
    return route.fulfill(answer(resultOf(body.sessions as LiveProgramSessionInput[], false)))
  })

  await page.route('**/api/v1/live-programs/sessions', async (route: Route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>
    mock.createBodies.push(body)
    const requestId = String(body.requestId)
    const earlier = stored.get(requestId)
    if (earlier) return route.fulfill(answer({ ...earlier, replayed: true }))
    const result = resultOf(body.sessions as LiveProgramSessionInput[], true)
    stored.set(requestId, result)
    if (mock.loseFirstCreate && !lostOne) {
      lostOne = true
      return route.fulfill(answer(null, 500, undefined, 'Có lỗi từ hệ thống, vui lòng thử lại sau.'))
    }
    return route.fulfill(answer(result, 200, undefined, `Đã tạo ${result.createdCount} buổi học.`))
  })

  return mock
}

const panel = (page: Page) => page.getByRole('region', { name: 'Lịch live hàng tuần' })

async function openSchedule(page: Page) {
  await page.goto('/console/manager/schedules')
  await expect(page.getByRole('tab', { name: 'Lịch tuần', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(panel(page)).toBeHidden()
  await page.getByRole('tab', { name: 'Lịch live hàng tuần', exact: true }).click()
  await expect(panel(page)).toBeVisible()
}

test('calendar opens first and the clock menu is compact without search', async ({ page }) => {
  await installProgramFixture(page)
  await openSchedule(page)
  await expect(page.getByRole('button', { name: 'Tuần này', exact: true })).toHaveCount(0)
  await panel(page).getByRole('button', { name: /Môn của buổi 1$/ }).click()
  await expect(page.getByRole('option', { name: 'Môn con không hiện', exact: true })).toHaveCount(0)
  await page.getByRole('option', { name: 'Toán', exact: true }).click()
  await expect(panel(page).getByRole('button', { name: /Môn của buổi 1$/ })).toContainText('Toán')
  await panel(page).getByLabel('Tên chuỗi buổi học').fill('Giữ bản nháp')
  await panel(page).getByRole('button', { name: 'Chọn bắt đầu buổi 1', exact: true }).click()
  const list = page.getByRole('listbox')
  await expect(list).toBeVisible()
  await expect(page.getByRole('searchbox')).toHaveCount(0)
  await expect.poll(async () => (await page.locator('[data-hocluc-select-menu]').boundingBox())?.height).toBeLessThanOrEqual(176)
  await expect(page.getByRole('option', { name: '19:45', exact: true })).toHaveCSS('font-size', '14px')
  await page.getByRole('option', { name: '19:45', exact: true }).click()
  const clock = panel(page).getByRole('combobox', { name: 'Bắt đầu buổi 1', exact: true })
  await expect(clock).toHaveValue('19:45')
  await clock.fill('19:37')
  await clock.press('Tab')
  await expect(clock).toHaveValue('19:37')
  await page.getByRole('tab', { name: 'Lịch tuần', exact: true }).click()
  await expect(panel(page)).toBeHidden()
  await page.getByRole('tab', { name: 'Lịch live hàng tuần', exact: true }).click()
  await expect(panel(page).getByLabel('Tên chuỗi buổi học')).toHaveValue('Giữ bản nháp')
  await expect(panel(page).getByRole('combobox', { name: 'Bắt đầu buổi 1', exact: true })).toHaveValue('19:37')
})

async function pick(page: Page, trigger: string, option: string) {
  // A console select trigger is named by its value and then its label, so match the label at the end.
  const button = panel(page).getByRole('button', { name: new RegExp(`${trigger}$`) })
  // Under load a click can land while the previous list is still closing, so confirm the value took.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    // A list still closing from the last choice would offer the same option twice, so wait until none is open.
    await expect(page.locator('[data-hocluc-select-menu]')).toHaveCount(0)
    await button.click()
    await page.getByRole('option', { name: option, exact: true }).click()
    if ((await button.textContent())?.includes(option)) return
  }
  await expect(button).toContainText(option)
}

/** Fills the three rows with three subjects and the one teacher each of them may use. */
async function fillPattern(page: Page) {
  await panel(page).getByLabel('Tên chuỗi buổi học').fill('Live 3 buổi')
  await pick(page, 'Môn của buổi 1', 'Đại số')
  await pick(page, 'Giảng viên của buổi 1', 'GV Một')
  await pick(page, 'Môn của buổi 2', 'Hình học')
  await pick(page, 'Giảng viên của buổi 2', 'GV Hai')
  await pick(page, 'Môn của buổi 3', 'Xác suất')
  await pick(page, 'Giảng viên của buổi 3', 'GV Ba')
}

const PATTERN: LiveProgramSessionInput[] = [
  { dayOfWeek: 'MONDAY', startTime: '19:30', endTime: '21:30', subjectId: SUBJECT_A, teacherId: TEACHER_A },
  { dayOfWeek: 'WEDNESDAY', startTime: '19:30', endTime: '21:30', subjectId: SUBJECT_B, teacherId: TEACHER_B },
  { dayOfWeek: 'FRIDAY', startTime: '19:30', endTime: '21:30', subjectId: SUBJECT_C, teacherId: TEACHER_C },
]

test('suggests five days for five sessions of the same subject and previews the exact pattern before creation', async ({ page }) => {
  test.setTimeout(120_000)
  const mock = await installProgramFixture(page)
  const proposed: Record<string, unknown>[] = []
  await page.route('**/api/v1/live-programs/propose', async (route) => {
    proposed.push(route.request().postDataJSON())
    const days = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'] as const
    const sessions = days.map((dayOfWeek, index) => {
      let date = START
      while (dayOfWeekFromDateKey(date) !== dayOfWeek) date = addLocalDays(date, 1)
      return sessionView(index, { ...PATTERN[0], dayOfWeek }, date, { weekStart: START })
    })
    return route.fulfill(answer({ sessions, unplaced: [], coverage: [], warnings: [], canCreate: true,
      memberPrice: 4, outsiderPrice: 8, createdCount: 0, rejectedCount: 0, replayed: false }))
  })
  await openSchedule(page)
  await panel(page).getByLabel('Tên chuỗi buổi học').fill('Live năm buổi')
  await pick(page, 'Số buổi mỗi tuần', '5 buổi / tuần')
  await expect(panel(page).getByRole('button', { name: /Môn của buổi 5$/ })).toBeVisible()
  for (let index = 1; index <= 5; index += 1) await pick(page, `Môn của buổi ${index}`, 'Đại số')
  await panel(page).getByRole('button', { name: 'Đề xuất lịch', exact: true }).click()
  await expect.poll(() => mock.previewBodies.length).toBe(1)
  expect(proposed[0].subjectIds).toEqual(Array(5).fill(SUBJECT_A))
  expect(proposed[0].sessions).toEqual(Array(5).fill({ subjectId: SUBJECT_A, startTime: '19:30', endTime: '21:30' }))
  const rows = mock.previewBodies[0].sessions as LiveProgramSessionInput[]
  expect(rows).toHaveLength(5)
  expect(new Set(rows.map((row) => row.dayOfWeek)).size).toBe(5)
  expect(rows.every((row) => row.teacherId === TEACHER_A)).toBe(true)
  expect(mock.createBodies).toHaveLength(0)
})

test('previews the three weekly rows and creates the batch, reporting the row it refused', async ({ page }) => {
  test.setTimeout(120_000)
  const mock = await installProgramFixture(page, { rejectLast: true })
  await openSchedule(page)
  await fillPattern(page)

  // The picker offers only the teachers of the chosen subject, not every active teacher.
  await panel(page).getByRole('button', { name: /Giảng viên của buổi 1$/ }).click()
  await expect(page.getByRole('option', { name: 'GV Một', exact: true })).toBeVisible()
  await expect(page.getByRole('option', { name: 'GV Hai', exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await panel(page).getByRole('button', { name: 'Xem trước', exact: true }).click()
  await expect.poll(() => mock.previewBodies.length).toBe(1)
  expect(mock.previewBodies[0]).toEqual({ seriesName: 'Live 3 buổi', startDate: START, endDate: END, sessions: PATTERN })

  const expected = occurrences(PATTERN)
  await expect(panel(page).getByText(`${expected.length} buổi dự kiến`, { exact: false })).toBeVisible()
  await expect(panel(page).getByText('thiếu 1 buổi trong khoảng lặp', { exact: false })).toBeVisible()
  await expect(panel(page).getByText('4 / 8 Star mỗi buổi', { exact: false })).toBeVisible()
  const calendar = panel(page).getByRole('region', { name: 'Xem trước lịch live', exact: true })
  await expect(calendar.getByRole('region', { name: 'Lịch tuần', exact: true })).toBeVisible()
  await expect(calendar.getByRole('button', { name: 'Tuần sau của bản xem trước' })).toBeEnabled()
  await calendar.getByRole('button', { name: 'Tuần sau của bản xem trước' }).click()
  await expect(calendar.getByText('Hợp lệ', { exact: true })).toBeVisible()
  await expect(panel(page).getByRole('table')).toHaveCount(0)
  const heading = await panel(page).getByRole('heading', { name: 'Lịch live hàng tuần', exact: true }).boundingBox()
  const action = await panel(page).getByRole('button', { name: 'Đề xuất lịch', exact: true }).boundingBox()
  expect(Math.abs(heading!.y - action!.y)).toBeLessThan(15)
  await page.screenshot({ path: 'test-results/live-program-preview.png', fullPage: true })

  await panel(page).getByRole('button', { name: `Tạo ${expected.length} buổi`, exact: true }).click()
  await expect.poll(() => mock.createBodies.length).toBe(1)
  const create = mock.createBodies[0]
  expect(String(create.requestId)).toMatch(UUID_PATTERN)
  expect(create.seriesName).toBe('Live 3 buổi')
  expect(create.sessions).toEqual(PATTERN)

  await expect(
    panel(page).getByText(`Đã tạo ${expected.length - 1} buổi; 1 buổi bị từ chối.`, { exact: false })
  ).toBeVisible()
  await expect(panel(page).getByText('Giảng viên đã có lớp khác vào giờ này.', { exact: false })).toBeVisible()
  await expect(panel(page).getByText('Đã tạo', { exact: true }).first()).toBeVisible()
  await expect(panel(page).getByRole('button', { name: /^Tạo \d+ buổi$/ })).toBeDisabled()
  await page.screenshot({ path: 'test-results/live-program-created.png', fullPage: true })
})

test('applies the configured duration rule and distinct days, allows a repeated subject, and prints the server field error', async ({ page }) => {
  test.setTimeout(120_000)
  const mock = await installProgramFixture(page, { minDurationMinutes: 60 })
  await openSchedule(page)
  await fillPattern(page)

  // The duration bound comes from GET /api/v1/live-classes/rules, not from a number in the screen.
  await panel(page).getByRole('combobox', { name: 'Kết thúc buổi 1', exact: true }).fill('25:10')
  await panel(page).getByRole('button', { name: 'Xem trước', exact: true }).click()
  await expect(panel(page).getByText('Buổi 1 cần giờ hợp lệ theo dạng HH:mm.', { exact: true })).toBeVisible()
  expect(mock.previewBodies).toHaveLength(0)
  await panel(page).getByRole('combobox', { name: 'Kết thúc buổi 1', exact: true }).fill('20:00')
  await panel(page).getByRole('button', { name: 'Xem trước', exact: true }).click()
  await expect(panel(page).getByText('ngắn hơn 60 phút theo quy định lớp live', { exact: false })).toBeVisible()
  expect(mock.previewBodies).toHaveLength(0)
  await panel(page).getByRole('combobox', { name: 'Kết thúc buổi 1', exact: true }).fill('21:30')

  // Each session still needs its own weekday.
  await pick(page, 'Ngày của buổi 2', 'Thứ Hai')
  await panel(page).getByRole('button', { name: 'Xem trước', exact: true }).click()
  await expect(panel(page).getByText('Mỗi buổi cần một ngày khác nhau trong tuần.', { exact: false })).toBeVisible()
  expect(mock.previewBodies).toHaveLength(0)
  await pick(page, 'Ngày của buổi 2', 'Thứ Tư')

  // A subject may repeat on another day: that is a valid pattern now.
  await pick(page, 'Môn của buổi 2', 'Đại số')
  await pick(page, 'Giảng viên của buổi 2', 'GV Một')
  await panel(page).getByRole('button', { name: 'Xem trước', exact: true }).click()
  await expect.poll(() => mock.previewBodies.length).toBe(1)
  expect((mock.previewBodies[0].sessions as { subjectId: string }[])[1].subjectId).toBe(SUBJECT_A)

  mock.previewFails = true
  await panel(page).getByRole('button', { name: 'Xem trước', exact: true }).click()
  await expect.poll(() => mock.previewBodies.length).toBe(2)
  await expect(
    panel(page).getByText('Giảng viên không được phân công dạy môn này.', { exact: false })
  ).toBeVisible()
  await expect(panel(page).getByRole('button', { name: /^Tạo \d+ buổi$/ })).toBeDisabled()
})

test('the manager chooses how many sessions a week, from one to seven', async ({ page }) => {
  test.setTimeout(120_000)
  await installProgramFixture(page)
  await openSchedule(page)
  await expect(panel(page).getByRole('button', { name: /Môn của buổi 3$/ })).toBeVisible()
  await pick(page, 'Số buổi mỗi tuần', '5 buổi / tuần')
  await expect(panel(page).getByRole('button', { name: /Môn của buổi 5$/ })).toBeVisible()
  await expect(panel(page).getByRole('button', { name: /Môn của buổi 6$/ })).toHaveCount(0)
  await pick(page, 'Số buổi mỗi tuần', '1 buổi / tuần')
  await expect(panel(page).getByRole('button', { name: /Môn của buổi 2$/ })).toHaveCount(0)
})

test('a subject nobody may teach says so instead of offering a teacher', async ({ page }) => {
  test.setTimeout(120_000)
  await installProgramFixture(page)
  await openSchedule(page)
  await pick(page, 'Môn của buổi 3', 'Không ai dạy')
  const teacher = panel(page).getByRole('button', { name: /Giảng viên của buổi 3$/ })
  await expect(teacher).toContainText('Không có giảng viên dạy được môn này')
  await expect(teacher).toBeDisabled()
})

test('a lost create answer is retried with the same request id and reported as a replay', async ({ page }) => {
  test.setTimeout(120_000)
  const mock = await installProgramFixture(page, { loseFirstCreate: true, rejectLast: true })
  await openSchedule(page)
  await fillPattern(page)
  await panel(page).getByRole('button', { name: 'Xem trước', exact: true }).click()
  const expected = occurrences(PATTERN)
  await panel(page).getByRole('button', { name: `Tạo ${expected.length} buổi`, exact: true }).click()

  await expect(panel(page).getByText('Không nhận được kết quả tạo buổi.', { exact: false })).toBeVisible()
  const retry = panel(page).getByRole('button', { name: 'Thử lại cùng yêu cầu', exact: true })
  await expect(retry).toBeEnabled()
  await retry.click()

  await expect.poll(() => mock.createBodies.length).toBe(2)
  expect(mock.createBodies[1].requestId).toBe(mock.createBodies[0].requestId)
  expect(mock.createBodies[1].sessions).toEqual(mock.createBodies[0].sessions)
  expect(mock.createBodies[1].seriesName).toBe(mock.createBodies[0].seriesName)
  expect(mock.createBodies[1].startDate).toBe(mock.createBodies[0].startDate)
  expect(mock.createBodies[1].endDate).toBe(mock.createBodies[0].endDate)

  await expect(panel(page).getByText('Yêu cầu này đã được xử lý trước đó', { exact: false })).toBeVisible()
  await expect(
    panel(page).getByText(`Đã tạo ${expected.length - 1} buổi; 1 buổi bị từ chối.`, { exact: false })
  ).toBeVisible()
})
