import { expect, test, type Page } from '@playwright/test'
import { installQuizFixture, QUIZ_IDS } from './quiz-permissions-fixture'
import type { ConsoleLiveClass } from '../../src/services/liveClassService'

const HOUR = 60 * 60 * 1000

function makeClass(id: string, overrides: Partial<ConsoleLiveClass> = {}): ConsoleLiveClass {
  const start = Date.now() + 24 * HOUR
  return {
    id,
    title: `Buổi ${id}`,
    startTime: new Date(start).toISOString(),
    endTime: new Date(start + 2 * HOUR).toISOString(),
    status: 'SCHEDULED',
    courseId: QUIZ_IDS.course,
    courseTitle: 'Khóa Toán QA',
    teacherName: 'Giáo viên QA',
    joinable: false,
    joinPrice: 2,
    admitted: false,
    refunded: false,
    ...overrides,
  }
}

interface ScheduleOptions {
  classes: ConsoleLiveClass[]
  balance?: number
  insufficientCredits?: boolean
  notAdmittedOnRoom?: boolean
  /** The ready recording of a class, by class id. */
  recordings?: Record<string, string>
}

async function installStudentSchedule(page: Page, options: ScheduleOptions) {
  const state = await installQuizFixture(page, 'STUDENT')
  let balance = options.balance ?? 20
  const calls = { join: [] as string[], room: [] as string[] }
  const answer = (data: unknown, status = 200, code?: string) => ({
    status,
    contentType: 'application/json',
    body: JSON.stringify({ success: status < 400, status, code, message: code || 'OK', data }),
  })

  await page.route('**/api/v1/credits/me', (route) =>
    route.fulfill(answer({ available: balance, bonus: 0, paid: balance, held: 0 }))
  )
  await page.route('**/api/v1/live-classes/my-attendance-summary', (route) =>
    route.fulfill(answer({ totalClasses: 3, presentCount: 2, lateCount: 1, absentCount: 0, excusedCount: 0, attendanceRate: 100 }))
  )
  await page.route((url) => url.pathname === '/api/v1/live-classes', (route) =>
    route.fulfill(answer(options.classes))
  )
  await page.route('**/api/v1/live-classes/**', async (route) => {
    const request = route.request()
    const [, id, action] = new URL(request.url()).pathname.replace('/api/v1/live-classes', '').split('/')
    if (action === 'join' && request.method() === 'POST') {
      calls.join.push(id)
      if (options.insufficientCredits) {
        return route.fulfill(answer(null, 402, 'INSUFFICIENT_CREDITS'))
      }
      balance = Math.max(0, balance - 2)
      return route.fulfill(
        answer({ liveClassId: id, paidAmount: 2, paidAt: new Date().toISOString(), alreadyAdmitted: false, balance })
      )
    }
    if (action === 'room' && request.method() === 'POST') {
      calls.room.push(id)
      if (options.notAdmittedOnRoom) {
        return route.fulfill(answer(null, 403, 'LIVE_CLASS_NOT_ADMITTED'))
      }
      return route.fulfill(
        answer({
          liveClassId: id,
          title: `Buổi ${id}`,
          startTime: new Date().toISOString(),
          endTime: new Date(Date.now() + HOUR).toISOString(),
          embedded: false,
          sdkKey: null,
          signature: null,
          meetingNumber: null,
          passcode: null,
          userName: null,
          userEmail: null,
          role: 0,
          zak: null,
          registrantToken: null,
          fallbackUrl: 'https://zoom.us/j/123456',
        })
      )
    }
    if (!action && request.method() === 'GET') {
      const found = options.classes.find((item) => item.id === id)
      return route.fulfill(found ? answer(found) : answer(null, 404))
    }
    if (action === 'recordings' && request.method() === 'GET') {
      const url = options.recordings?.[id]
      return route.fulfill(answer(url ? [{ id: `${id}-recording`, status: 'READY', recordingUrl: url }] : []))
    }
    return route.fulfill(answer(null, 501))
  })

  return { state, calls, getBalance: () => balance }
}

test('student schedule shows each class state, the Star back for a class the teacher missed, and confirms a paid join', async ({ page }) => {
  const now = Date.now()
  const liveStart = new Date(now - 10 * 60 * 1000).toISOString()
  const liveEnd = new Date(now + 90 * 60 * 1000).toISOString()
  const pastStart = new Date(now - 48 * HOUR).toISOString()
  const pastEnd = new Date(now - 46 * HOUR).toISOString()

  const { state, calls, getBalance } = await installStudentSchedule(page, {
    balance: 20,
    classes: [
      makeClass('upcoming-1', { teacherPortraitUrl: '/mascot/07.png', teacherAvatarUrl: '/mascot/01.png', status: 'SCHEDULED', joinable: false, joinPrice: 2 }),
      makeClass('live-unpaid', { startTime: liveStart, endTime: liveEnd, status: 'LIVE', joinable: true, joinPrice: 2, admitted: false }),
      makeClass('live-admitted', { startTime: liveStart, endTime: liveEnd, status: 'LIVE', joinable: true, joinPrice: 2, admitted: true }),
      // A class the teacher did not come to gives the seat its Star back.
      makeClass('past-absent', { startTime: pastStart, endTime: pastEnd, status: 'TEACHER_ABSENT', seat: { kind: 'BOOKED', state: 'RELEASED', cancelledAt: null } }),
    ],
  })

  await page.goto('/student/schedule')
  const agenda = page.getByRole('region', { name: 'Lịch học của bạn' })
  await expect(agenda.getByRole('button', { name: 'Dạng lưới' })).toHaveAttribute('aria-pressed', 'true')
  const card = (title: string) => agenda.getByRole('article').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
  await expect(card('Buổi upcoming-1').locator('img[src="/mascot/07.png"]')).toBeVisible()
  await expect(card('Buổi upcoming-1').getByText('2:00:00', { exact: true })).toBeVisible()
  await expect(card('Buổi live-unpaid').getByText('TRỰC TIẾP', { exact: true })).toBeVisible()
  // A class whose seats are not open says when its room opens.
  await expect(card('Buổi upcoming-1').getByText(/^Mở lớp lúc \d{2}:\d{2}$/)).toBeVisible()
  await expect(card('Buổi upcoming-1').getByRole('button')).toHaveCount(0)
  await expect(card('Buổi live-unpaid').getByRole('button', { name: 'Vào lớp · 2 Star', exact: true })).toBeEnabled()
  await expect(card('Buổi live-admitted').getByRole('button', { name: 'Vào lớp', exact: true })).toBeEnabled()

  await agenda.getByRole('group', { name: 'Thời gian' }).getByRole('button', { name: 'Đã kết thúc', exact: true }).click()
  await expect(card('Buổi past-absent').getByText('Star đã được trả lại', { exact: true })).toBeVisible()

  // The live class not yet paid for is the next one; joining it asks first.
  await page.getByRole('region', { name: 'Buổi tiếp theo' }).getByRole('button', { name: 'Vào lớp · 2 Star', exact: true }).click()
  const dialog = page.getByRole('alertdialog', { name: 'Vào lớp ngay?' })
  await expect(dialog).toContainText('2 Star')
  await dialog.getByRole('button', { name: 'Vào lớp · 2 Star', exact: true }).click()

  await expect(page).toHaveURL(/\/student\/live-classes\/live-unpaid\/room$/)
  expect(calls.join).toEqual(['live-unpaid'])
  expect(getBalance()).toBe(18)
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('an ended class with a recording plays from its cover in the page, like a lesson video', async ({ page }, testInfo) => {
  const now = Date.now()
  const past = { startTime: new Date(now - 48 * HOUR).toISOString(), endTime: new Date(now - 46 * HOUR).toISOString(), status: 'COMPLETED' as const }
  const { state } = await installStudentSchedule(page, {
    classes: [
      makeClass('past-replay', { ...past, recordingCount: 1 }),
      makeClass('past-plain', { ...past, recordingCount: 0 }),
    ],
    recordings: { 'past-replay': 'https://files.example.invalid/replay.mp4' },
  })

  await page.goto('/student/schedule')
  const agenda = page.getByRole('region', { name: 'Lịch học của bạn' })
  await agenda.getByRole('group', { name: 'Thời gian' }).getByRole('button', { name: 'Đã kết thúc', exact: true }).click()
  const card = (title: string) => agenda.getByRole('article').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
  const cover = card('Buổi past-replay').getByRole('link', { name: 'Xem lại Buổi past-replay', exact: true })
  await expect(cover).toHaveAttribute('href', '/student/live-classes/past-replay/replay')
  await expect(cover).not.toHaveAttribute('target', '_blank')
  await expect(card('Buổi past-replay').getByRole('link', { name: 'Xem lại', exact: true })).toHaveCount(0)
  await expect(card('Buổi past-plain').getByRole('link', { name: /^Xem lại/ })).toHaveCount(0)

  // The recording plays in the page with the lesson player, and Back returns to the schedule.
  await cover.click()
  await expect(page).toHaveURL('/student/live-classes/past-replay/replay')
  await expect(page.getByRole('heading', { level: 1, name: 'Buổi past-replay', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Video bản ghi', exact: true }).locator('.lesson-video-player')).toBeVisible()
  await expect.poll(() => page.locator('video').evaluate((video: HTMLVideoElement) => video.currentSrc || video.src))
    .toBe('https://files.example.invalid/replay.mp4')
  await page.screenshot({ path: testInfo.outputPath('live-replay.png') })
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click()
  await expect(page).toHaveURL('/student/schedule')
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('student schedule shows insufficient Star dialog and redirects to wallet', async ({ page }) => {
  const now = Date.now()
  const { state } = await installStudentSchedule(page, {
    balance: 1,
    insufficientCredits: true,
    classes: [
      makeClass('live-unpaid', {
        startTime: new Date(now - 10 * 60 * 1000).toISOString(),
        endTime: new Date(now + 90 * 60 * 1000).toISOString(),
        status: 'LIVE',
        joinable: true,
        joinPrice: 2,
        admitted: false,
      }),
    ],
  })

  await page.goto('/student/schedule')
  const nextCard = page.getByRole('region', { name: 'Buổi tiếp theo' })
  await nextCard.getByRole('button', { name: 'Vào lớp · 2 Star', exact: true }).click()
  await page.getByRole('alertdialog', { name: 'Vào lớp ngay?' }).getByRole('button', { name: 'Vào lớp · 2 Star', exact: true }).click()

  const insufficient = page.getByRole('alertdialog', { name: 'Không đủ Star' })
  await expect(insufficient).toBeVisible()
  await insufficient.getByRole('button', { name: 'Mua gói Star', exact: true }).click()
  await expect(page).toHaveURL(/\/student\/wallet$/)
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('entering live room without admission sends student back to schedule', async ({ page }) => {
  const now = Date.now()
  const { state } = await installStudentSchedule(page, {
    notAdmittedOnRoom: true,
    classes: [
      makeClass('live-unpaid', {
        startTime: new Date(now - 10 * 60 * 1000).toISOString(),
        endTime: new Date(now + 90 * 60 * 1000).toISOString(),
        status: 'LIVE',
        joinable: true,
        joinPrice: 2,
        admitted: false,
      }),
    ],
  })

  await page.goto('/student/live-classes/live-unpaid/room')
  await expect(page).toHaveURL(/\/student\/schedule$/)
  // Leaving the isolated room reloads the entire app before the schedule can render.
  await expect(page.getByRole('region', { name: 'Buổi tiếp theo' })
    .getByRole('button', { name: 'Vào lớp · 2 Star', exact: true })).toBeVisible({ timeout: 15_000 })
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('schedule refreshes on a live class notification and polls in the start window', async ({ page }) => {
  await page.clock.install()
  const now = Date.now()
  const options: ScheduleOptions = { classes: [makeClass('refresh', { startTime: new Date(now).toISOString(), endTime: new Date(now + HOUR).toISOString(), joinPrice: 0 })] }
  await installStudentSchedule(page, options)
  let fetches = 0
  page.on('request', request => { if (new URL(request.url()).pathname === '/api/v1/live-classes') fetches++ })
  let send: ((body: string) => void) | undefined
  await page.route('**/api/v1/notifications/stream', async route => {
    const body = await new Promise<string>(resolve => { send = resolve })
    await route.fulfill({ status: 200, contentType: 'text/event-stream', body }).catch(() => undefined)
  })
  await page.goto('/student/schedule')
  // The week shows the class; before its room opens it says when.
  const agenda = page.getByRole('region', { name: 'Lịch học của bạn' })
  await agenda.getByRole('button', { name: 'Dạng lịch' }).click()
  await expect(agenda.getByRole('article').locator('img[src="/mascot/01.png"]')).toBeVisible()
  const opens = agenda.getByText(/^Mở lớp lúc \d{2}:\d{2}$/)
  await expect(opens).toBeVisible()
  await expect.poll(() => Boolean(send)).toBe(true)
  options.classes[0] = { ...options.classes[0], status: 'LIVE', joinable: true }
  send!(`event: notification\ndata: ${JSON.stringify({ id: 'n1', type: 'LIVE_CLASS', entityType: 'LIVE_CLASS', title: 'Lớp học', read: false, createdAt: new Date().toISOString() })}\n\n`)
  await expect(agenda.getByRole('button', { name: 'Vào lớp', exact: true })).toBeEnabled()
  options.classes[0] = { ...options.classes[0], status: 'SCHEDULED', joinable: false }
  await page.clock.fastForward(30_000)
  await expect(opens).toBeVisible()
  const beforeHidden = fetches
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')) })
  await page.clock.fastForward(60_000)
  expect(fetches).toBe(beforeHidden)
})
