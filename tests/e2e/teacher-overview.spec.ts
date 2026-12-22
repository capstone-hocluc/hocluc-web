import { expect, test, type Page } from '@playwright/test'
import { installQuizFixture } from './quiz-permissions-fixture'
import { addLocalDays, localDateTimeToInstant, localToday } from '../../src/lib/scheduling'
import type { ConsoleLiveClass, TeacherZoomAccount } from '../../src/services/liveClassService'

function answer(data: unknown) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, status: 200, message: 'OK', data }) }
}

const ZOOM_OFF: TeacherZoomAccount = {
  connected: false,
  zoomEmail: null,
  planType: null,
  zoomEnabled: true,
  videoSdk: true,
  useForClasses: false,
  status: null,
  lastError: null,
}

async function openOverview(page: Page, classes: ConsoleLiveClass[], zoom: TeacherZoomAccount) {
  const state = await installQuizFixture(page, 'TEACHER')
  await page.route((url) => url.pathname === '/api/v1/live-classes', (route) => route.fulfill(answer(classes)))
  await page.route((url) => url.pathname === '/api/v1/teacher/zoom', (route) => route.fulfill(answer(zoom)))
  await page.goto('/console/teacher/dashboard')
  await expect(page.getByRole('heading', { name: 'Không gian giảng dạy', exact: true })).toBeVisible()
  return state
}

test('the teacher overview lists the coming classes with their seats and offers only live pages', async ({ page }) => {
  const tomorrow = addLocalDays(localToday(), 1)
  const later = addLocalDays(localToday(), 3)
  const state = await openOverview(page, [
    {
      id: 'lc-later',
      title: 'Toán · Buổi 2',
      startTime: localDateTimeToInstant(later, 19, 30),
      endTime: localDateTimeToInstant(later, 21, 30),
      status: 'SCHEDULED',
      bookedCount: 1,
    },
    {
      id: 'lc-next',
      title: 'Toán · Buổi 1',
      startTime: localDateTimeToInstant(tomorrow, 19, 30),
      endTime: localDateTimeToInstant(tomorrow, 21, 30),
      status: 'SCHEDULED',
      bookedCount: 3,
    },
  ] as ConsoleLiveClass[], ZOOM_OFF)

  const upcoming = page.locator('section').filter({ has: page.getByText('Lịch dạy sắp tới', { exact: true }) }).last()
  await expect(upcoming.getByText('7 ngày tới: 2 buổi')).toBeVisible()
  const rows = upcoming.getByRole('listitem')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('Toán · Buổi 1')
  await expect(rows.first()).toContainText('3 học viên đã giữ chỗ')
  await expect(rows.first()).toContainText('Buổi tiếp theo')
  await expect(rows.nth(1)).not.toContainText('Buổi tiếp theo')
  await expect(page.getByText(/đã vào lớp/)).toHaveCount(0)

  // Classes run in HocLuc's own rooms, so a teacher without Zoom is not warned about it.
  await expect(page.getByText(/Zoom/)).toHaveCount(0)

  const shortcuts = page.getByRole('region', { name: 'Truy cập nhanh' })
  await expect(shortcuts.getByRole('button', { name: /Chỉ số dạy/ })).toBeVisible()
  await expect(shortcuts.getByRole('button', { name: /Nhận ca/ })).toHaveCount(0)
  expect(state.pageErrors).toEqual([])
})

test('a teacher whose own Zoom runs their classes is told when its connection has lapsed', async ({ page }) => {
  await openOverview(page, [], { ...ZOOM_OFF, videoSdk: false, status: 'REVOKED' })

  await expect(page.getByText('Kết nối Zoom đã hết hạn hoặc bị thu hồi.', { exact: true })).toBeVisible()
  await expect(page.getByText('Chưa có buổi dạy nào trong 7 ngày tới.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Kết nối tại Lịch dạy', exact: true }).click()
  await expect(page).toHaveURL(/\/console\/teacher\/schedule$/)
})
