import { expect, test, type Page, type Route } from '@playwright/test'
import { installRoadmapFixture, roadmapStudy, ROADMAP_IDS } from './roadmap-fixture'
import { studentRoutes } from '../../src/lib/studentRoutes'
import type { CourseLiveClasses, CourseStudyLiveClass } from '../../src/services/courseService'
import type { ConsoleLiveClass } from '../../src/services/liveClassService'

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
/** Served by the dev server, so the picture really paints: a remote host is blocked and falls back. */
const AVATAR = '/mascot/03.png'

function stripClass(id: string, overrides: Partial<ConsoleLiveClass> = {}): ConsoleLiveClass {
  const start = Date.now() + DAY
  return {
    id,
    title: `Buổi ${id}`,
    published: true,
    startTime: new Date(start).toISOString(),
    endTime: new Date(start + 90 * MINUTE).toISOString(),
    status: 'SCHEDULED',
    courseId: ROADMAP_IDS.main,
    courseTitle: 'MAIN Lộ trình kiểm thử',
    subjectName: 'Toán',
    teacherName: 'Trần Thị Giáo',
    joinable: false,
    joinPrice: 2,
    admitted: false,
    refunded: false,
    bookingOpen: true,
    seatsLeft: 5,
    bookedCount: 1,
    ...overrides,
  }
}

function courseClass(id: string, overrides: Partial<CourseStudyLiveClass> = {}): CourseStudyLiveClass {
  return { ...stripClass(id, overrides), joinable: false } as CourseStudyLiveClass
}

function answer(route: Route, data: unknown) {
  return route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ success: true, status: 200, message: 'OK', data }),
  })
}

interface StripOptions {
  /** The course's upcoming classes, read again on every refresh so they can change between calls. */
  classes?: () => ConsoleLiveClass[]
  /** Every course's classes, as the schedule reads them; the course strip must leave other courses out. */
  others?: () => ConsoleLiveClass[]
  course?: CourseLiveClasses | null
}

async function installStrip(page: Page, options: StripOptions = {}) {
  const rooms: string[] = []
  await installRoadmapFixture(page, { studies: { [ROADMAP_IDS.main]: roadmapStudy() } })
  // Registered after the fixture's catch-all, so these win.
  await page.route((url) => url.pathname === '/api/v1/live-classes', (route) =>
    answer(route, options.others ? options.others() : [])
  )
  await page.route('**/api/v1/live-classes/**', (route) => {
    const request = route.request()
    const [, id, action] = new URL(request.url()).pathname.replace('/api/v1/live-classes', '').split('/')
    if (action === 'room' && request.method() === 'POST') {
      rooms.push(id)
      return answer(route, {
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
        provider: 'ZOOM',
        sessionName: null,
      })
    }
    return answer(route, null)
  })
  await page.route(`**/api/v1/courses/${ROADMAP_IDS.main}/live-classes`, (route) =>
    answer(route, options.course ?? {
      courseId: ROADMAP_IDS.main,
      courseTitle: 'MAIN Lộ trình kiểm thử',
      next: null,
      upcoming: (options.classes ? options.classes() : []).map((item) => item as CourseStudyLiveClass),
      past: [],
      phases: [],
      currentPhaseId: null,
    })
  )
  return { rooms }
}

function strip(page: Page) {
  return page.getByRole('region', { name: 'Đang live và sắp live' })
}

test('the course strip puts the live class first, with its picture, badge and the upcoming dates', async ({ page }) => {
  const now = Date.now()
  await installStrip(page, {
    classes: () => [
      stripClass('soon', {
        startTime: new Date(now + 3 * HOUR).toISOString(),
        endTime: new Date(now + 4.5 * HOUR).toISOString(),
        teacherAvatarUrl: AVATAR,
      }),
      stripClass('on-air', {
        status: 'LIVE',
        startTime: new Date(now - 10 * MINUTE).toISOString(),
        endTime: new Date(now + 80 * MINUTE).toISOString(),
        teacherName: 'Nguyễn Văn Live',
        teacherAvatarUrl: AVATAR,
        joinable: true,
        admitted: true,
      }),
      stripClass('later', {
        startTime: new Date(now + 3 * DAY).toISOString(),
        endTime: new Date(now + 3 * DAY + 90 * MINUTE).toISOString(),
      }),
    ],
  })

  await page.goto(studentRoutes.courseStudy(ROADMAP_IDS.main), { waitUntil: 'domcontentloaded' })
  const cards = strip(page).locator('article')
  await expect(cards).toHaveCount(3)
  await expect(cards.nth(0).locator('h3')).toHaveText('Buổi on-air')
  await expect(cards.nth(1).locator('h3')).toHaveText('Buổi soon')
  await expect(cards.nth(2).locator('h3')).toHaveText('Buổi later')

  const live = cards.nth(0)
  await expect(live.getByText('Đang live')).toBeVisible()
  await expect(live.getByRole('img', { name: 'Ảnh giảng viên Nguyễn Văn Live' })).toHaveAttribute('src', AVATAR)
  await expect(live).toContainText('Nguyễn Văn Live')
  await expect(live).toContainText('Toán')

  // An upcoming card shows its date, not a countdown.
  await expect(cards.nth(1)).toContainText('Hôm nay, ')
  await expect(cards.nth(2)).toContainText(/Thứ (Hai|Ba|Tư|Năm|Sáu|Bảy)|Chủ nhật/i)
  await expect(strip(page)).not.toContainText('bắt đầu sau')
})

test('a class without a picture shows the teacher initials', async ({ page }) => {
  await installStrip(page, {
    classes: () => [stripClass('no-photo', { teacherName: 'Lê Minh Anh', teacherAvatarUrl: null })],
  })

  await page.goto(studentRoutes.courseStudy(ROADMAP_IDS.main), { waitUntil: 'domcontentloaded' })
  const card = strip(page).locator('article')
  await expect(card.getByRole('img')).toHaveCount(0)
  await expect(card.getByText('LA', { exact: true })).toBeVisible()
})

test('without a class the course page renders no strip at all', async ({ page }) => {
  await installStrip(page, {
    classes: () => [
      stripClass('finished', { status: 'COMPLETED', startTime: new Date(Date.now() - 3 * DAY).toISOString(), endTime: new Date(Date.now() - 3 * DAY + HOUR).toISOString() }),
      stripClass('cancelled', { status: 'CANCELLED' }),
      stripClass('far', { startTime: new Date(Date.now() + 30 * DAY).toISOString(), endTime: new Date(Date.now() + 30 * DAY + HOUR).toISOString() }),
      stripClass('draft', { published: false }),
    ],
  })

  await page.goto(studentRoutes.courseStudy(ROADMAP_IDS.main), { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('tablist', { name: 'Nội dung khóa học' })).toBeVisible()
  await expect(strip(page)).toHaveCount(0)
  await expect(page.getByRole('status', { name: 'Đang tải lớp học trực tuyến' })).toHaveCount(0)
})

test('the course page shows only that course, above the tabs', async ({ page }) => {
  await installStrip(page, {
    others: () => [stripClass('other-course', { title: 'Buổi ngoài khóa' })],
    course: {
      courseId: ROADMAP_IDS.main,
      courseTitle: 'MAIN Lộ trình kiểm thử',
      next: courseClass('next-one', {
        startTime: new Date(Date.now() + 5 * HOUR).toISOString(),
        endTime: new Date(Date.now() + 6.5 * HOUR).toISOString(),
        teacherAvatarUrl: AVATAR,
      }),
      upcoming: [
        courseClass('course-live', {
          status: 'LIVE',
          startTime: new Date(Date.now() - 5 * MINUTE).toISOString(),
          endTime: new Date(Date.now() + 55 * MINUTE).toISOString(),
          teacherAvatarUrl: AVATAR,
          joinable: true,
          admitted: true,
        }),
      ],
      past: [],
      phases: [],
      currentPhaseId: null,
    },
  })

  await page.goto(studentRoutes.courseStudy(ROADMAP_IDS.main), { waitUntil: 'domcontentloaded' })
  const cards = strip(page).locator('article')
  await expect(cards).toHaveCount(2)
  await expect(cards.nth(0).locator('h3')).toHaveText('Buổi course-live')
  await expect(cards.nth(1).locator('h3')).toHaveText('Buổi next-one')
  await expect(strip(page)).not.toContainText('Buổi ngoài khóa')

  const tabs = page.getByRole('tablist', { name: 'Nội dung khóa học' })
  await expect(tabs).toBeVisible()
  const stripBox = await strip(page).boundingBox()
  const tabsBox = await tabs.boundingBox()
  expect(stripBox!.y).toBeLessThan(tabsBox!.y)

  // The card the strip replaces is gone from the Nội dung tab.
  await expect(page.getByText('Buổi học trực tuyến tiếp theo')).toHaveCount(0)
})

test('a scheduled class turns live on the minute refresh', async ({ page }) => {
  const start = Date.now() + 20 * 1000
  let calls = 0
  // The page may fetch more than once on load; the class turns live only once the test says so.
  let onAir = false
  await page.clock.install()
  await installStrip(page, {
    classes: () => {
      calls += 1
      return [
        stripClass('starting', {
          status: onAir ? 'LIVE' : 'SCHEDULED',
          startTime: new Date(start).toISOString(),
          endTime: new Date(start + 90 * MINUTE).toISOString(),
          teacherAvatarUrl: AVATAR,
          joinable: true,
          admitted: true,
        }),
      ]
    },
  })

  await page.goto(studentRoutes.courseStudy(ROADMAP_IDS.main), { waitUntil: 'domcontentloaded' })
  await expect(strip(page).getByText('Sắp live')).toBeVisible()
  await expect(strip(page).getByText('Đang live')).toHaveCount(0)

  const before = calls
  onAir = true
  await page.clock.fastForward('01:00')
  await expect(strip(page).getByText('Đang live')).toBeVisible()
  expect(calls).toBeGreaterThan(before)
})

test('the strip actions answer: a live card opens the room, a scheduled card offers its seat', async ({ page }) => {
  const { rooms } = await installStrip(page, {
    classes: () => [
      stripClass('book-me', {
        startTime: new Date(Date.now() + 2 * DAY).toISOString(),
        endTime: new Date(Date.now() + 2 * DAY + 90 * MINUTE).toISOString(),
      }),
      stripClass('on-air', {
        status: 'LIVE',
        startTime: new Date(Date.now() - 10 * MINUTE).toISOString(),
        endTime: new Date(Date.now() + 50 * MINUTE).toISOString(),
        joinable: true,
        admitted: true,
      }),
    ],
  })

  await page.goto(studentRoutes.courseStudy(ROADMAP_IDS.main), { waitUntil: 'domcontentloaded' })
  const cards = strip(page).locator('article')
  await expect(cards).toHaveCount(2)

  // Live first, then the scheduled one. Booking is checked first: joining leaves the page for the room.
  await cards.nth(1).getByRole('button', { name: /Đặt chỗ/ }).click()
  await expect(page.getByRole('alertdialog').getByText('Đặt chỗ buổi học?')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('alertdialog')).toHaveCount(0)

  await cards.nth(0).getByRole('button', { name: /Vào lớp|Tham gia/ }).click()
  // Entering the room reloads the whole app, which the dev server can take longer than the default wait to serve.
  await expect.poll(() => rooms, { timeout: 15_000 }).toContain('on-air')
})
