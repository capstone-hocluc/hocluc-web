import { expect, test, type Page } from '@playwright/test'
import { fixtureProblems } from './core-crud-fixture'
import { installLiveWeeksUiFixture } from './live-weeks-ui-fixture'

const tabs = [
  { path: 'live-weeks', tab: 'Tuần dạy', empty: 'Chưa có tuần dạy.', open: 'Đã nhận 1/2' },
  { path: 'live-slots', tab: 'Ca chuẩn', empty: 'Chưa có ca chuẩn.', open: '90 phút' },
  { path: 'live-quotas', tab: 'Chỉ tiêu', empty: 'Chưa có chỉ tiêu lớp giải đáp nào.', open: 'Học kỳ 1 · Đại số' },
  { path: 'live-kpi', tab: 'KPI', empty: 'Không có giảng viên nào trong khoảng ngày này.', open: 'Nguyễn Thị Mai' },
] as const

async function capture(page: Page, state: string, file: string) {
  const stage = process.env.LIVE_WEEKS_SCREENSHOTS
  if (stage === 'before' || stage === 'after') {
    await page.screenshot({
      path: `test-results/live-weeks-ui/${stage}/${state}/${file}.png`,
      fullPage: true,
      animations: 'disabled',
    })
  }
}

for (const state of ['empty', 'open'] as const) {
  for (const { path, tab, empty, open } of tabs) {
    test(`${path} opens directly with the ${state} fixture`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 1000 })
      await installLiveWeeksUiFixture(page, state)
      await page.goto(`/console/admin/${path}`)

      const navigation = page.getByRole('tablist', { name: 'Lớp trực tuyến' })
      await expect(navigation.getByRole('tab', { name: tab, exact: true })).toHaveAttribute('aria-selected', 'true')
      const panel = page.getByRole('tabpanel').filter({ has: navigation })
      await expect(panel.getByText(state === 'empty' ? empty : open, { exact: true })).toBeVisible()

      if (path === 'live-weeks' && state === 'empty') {
        await expect(panel.getByRole('button', { name: 'Mở tuần', exact: true })).toBeDisabled()
        await expect(panel.getByRole('link', { name: 'Đến Ca chuẩn' })).toBeVisible()
      }

      if (path === 'live-weeks' && state === 'open') {
        await expect(panel.getByText('Đang nhận ca', { exact: true })).toBeVisible()
        await expect(panel.getByText('Nhận ca đến 20:00 13/12', { exact: true })).toBeVisible()
      }

      await capture(page, state, path)

      if (path === 'live-weeks' && state === 'open') {
        const grid = panel.getByRole('table', { name: 'Ca chuẩn trong tuần' })
        await expect(grid.getByRole('cell').filter({ hasText: 'Nguyễn Thị Mai' })).toHaveCount(1)
        await expect(grid.getByRole('button', { name: /Bỏ ca .* ngày 14\/12/ })).toBeVisible()
        await panel.getByRole('tab', { name: /Hình học/ }).click()
        await expect(grid.getByRole('button', { name: /Bỏ ca .* ngày 16\/12/ })).toBeVisible()
        await panel.getByRole('button', { name: 'Công bố tuần', exact: true }).click()
        await expect(page.getByRole('dialog', { name: 'Công bố tuần?' })).toBeVisible()
      }

      expect(fixtureProblems(page)).toMatchObject({ unmatchedRequests: [], pageErrors: [] })
    })
  }
}

test('a published week without quotas links to Chỉ tiêu', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await installLiveWeeksUiFixture(page, 'no-quotas')
  await page.goto('/console/admin/live-weeks')
  await expect(page.getByText('Đã công bố', { exact: true })).toBeVisible()
  await expect(page.getByText('Chưa có chỉ tiêu.', { exact: true })).toBeVisible()
  await expect(page.getByText('Tuần đã công bố mà chưa có buổi dạy nào.', { exact: true })).toBeVisible()
  await capture(page, 'no-quotas', 'live-weeks')

  await page.getByRole('link', { name: 'Đến Chỉ tiêu' }).click()
  await expect(page).toHaveURL(/\/console\/admin\/live-quotas$/)
  await expect(page.getByRole('tab', { name: 'Chỉ tiêu', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('button', { name: 'Tạo chỉ tiêu', exact: true })).toBeVisible()
  expect(fixtureProblems(page)).toMatchObject({ unmatchedRequests: [], pageErrors: [] })
})

test('a week with quotas and no slots links to Ca chuẩn', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await installLiveWeeksUiFixture(page, 'no-slots')
  await page.goto('/console/admin/live-weeks')
  await expect(page.getByRole('button', { name: 'Mở tuần', exact: true })).toBeDisabled()
  await expect(page.getByRole('table', { name: 'Ca chuẩn trong tuần' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Đến Ca chuẩn' })).toBeVisible()
  await capture(page, 'no-slots', 'live-weeks')
  await page.getByRole('link', { name: 'Đến Ca chuẩn' }).click()
  await expect(page).toHaveURL(/\/console\/admin\/live-slots$/)
  await expect(page.getByRole('tab', { name: 'Ca chuẩn', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('button', { name: 'Thêm ca', exact: true })).toBeVisible()
  expect(fixtureProblems(page)).toMatchObject({ unmatchedRequests: [], pageErrors: [] })
})

test('the opening dialog lists eligible weeks and keeps the backend rejection', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await installLiveWeeksUiFixture(page, 'no-weeks-with-slots')
  const submitted: unknown[] = []
  const message = 'Đã quá hạn nhận ca của tuần này'
  await page.route('**/api/v1/live-weeks', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    submitted.push(route.request().postDataJSON())
    await route.fulfill({ status: 400, json: { success: false, status: 400, message, code: 'LIVE_WEEK_TOO_LATE' } })
  })
  await page.goto('/console/admin/live-weeks')
  await page.getByRole('button', { name: 'Mở tuần', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Mở tuần', exact: true })
  await dialog.getByRole('button', { name: /Nhận ca đến 00:00 14\/12/ }).click()
  await expect(page.getByRole('option', { name: '21/12 – 27/12/2026 · Nhận ca đến 00:00 14/12' })).toBeVisible()
  const secondWeek = page.getByRole('option', { name: '28/12 – 03/01/2027 · Nhận ca đến 00:00 21/12' })
  await expect(secondWeek).toBeVisible()
  await capture(page, 'opening', 'live-weeks')
  await secondWeek.click()
  await dialog.getByRole('button', { name: 'Mở tuần', exact: true }).click()
  await expect(dialog.getByText(message, { exact: true })).toBeVisible()
  expect(submitted).toEqual([{ weekStart: '2026-12-28' }])
  expect(fixtureProblems(page)).toMatchObject({ unmatchedRequests: [], pageErrors: [] })
})

test('the opening dialog keeps the Monday picker when openable weeks returns 404', async ({ page }) => {
  await installLiveWeeksUiFixture(page, 'no-weeks-with-slots')
  await page.route('**/api/v1/live-weeks/openable', (route) =>
    route.fulfill({ status: 404, json: { success: false, status: 404, message: 'Không tìm thấy' } })
  )
  await page.goto('/console/admin/live-weeks')
  await page.getByRole('button', { name: 'Mở tuần', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Mở tuần', exact: true })
  await expect(dialog.getByText('Ngày thứ Hai', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Mở tuần', exact: true })).toBeEnabled()
  expect(fixtureProblems(page)).toMatchObject({ unmatchedRequests: [], pageErrors: [] })
})

test('the opening dialog disables submission when no weeks are eligible', async ({ page }) => {
  await installLiveWeeksUiFixture(page, 'no-weeks-with-slots')
  await page.route('**/api/v1/live-weeks/openable', (route) =>
    route.fulfill({ json: { success: true, status: 200, data: [] } })
  )
  await page.goto('/console/admin/live-weeks')
  await page.getByRole('button', { name: 'Mở tuần', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Mở tuần', exact: true })
  await expect(dialog.getByText('Không có tuần nào có thể mở.', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Mở tuần', exact: true })).toBeDisabled()
  expect(fixtureProblems(page)).toMatchObject({ unmatchedRequests: [], pageErrors: [] })
})
