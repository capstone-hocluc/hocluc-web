import { expect, test, type Page } from '@playwright/test'
import { fixtureProblems, IDS, installCrudFixture } from './core-crud-fixture'
import type { TeacherZoomAccount } from '../../src/services/liveClassService'

// Each teacher connects their own Zoom from the teaching schedule; the account dialog only shows the connection.

/** The teacher's Zoom connection as the API reports it, and any write the console tried. */
async function installZoomAccount(page: Page, account: Partial<TeacherZoomAccount>) {
  const writes: string[] = []
  await page.route(
    (url) => url.pathname === `/api/v1/users/${IDS.teacher}/zoom-account`,
    async (route) => {
      const request = route.request()
      if (request.method() !== 'GET') writes.push(request.method())
      const data: TeacherZoomAccount = {
        connected: false, zoomEmail: null, planType: null, zoomEnabled: true, videoSdk: false, useForClasses: false,
        status: null, lastError: null, ...account,
      }
      await route.fulfill({ json: { success: true, status: 200, message: 'OK', data } })
    }
  )
  return { writes }
}

async function openZoomTab(page: Page, path = '/admin/users') {
  await page.goto(path)
  await page.getByRole('row', { name: /Giáo viên QA/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Chi tiết tài khoản', exact: true })
  await dialog.getByRole('tab', { name: 'Zoom', exact: true }).click()
  return dialog.getByRole('tabpanel', { name: 'Zoom', exact: true })
}

test.afterEach(async ({ page }) => {
  expect(fixtureProblems(page)).toMatchObject({ unmatchedRequests: [], pageErrors: [] })
})

test('an administrator sees the Zoom account a teacher connected, without changing it', async ({ page }) => {
  await installCrudFixture(page, 'ADMINISTRATOR')
  const { writes } = await installZoomAccount(page, {
    connected: true, zoomEmail: 'zoom1@hocluc.test', planType: 'LICENSED', status: 'CONNECTED',
  })
  const panel = await openZoomTab(page)

  await expect(panel.getByText('Đã kết nối', { exact: true })).toBeVisible()
  await expect(panel.getByText('zoom1@hocluc.test', { exact: true })).toBeVisible()
  await expect(panel.getByText('Trả phí (License)', { exact: true })).toBeVisible()
  await expect(panel.getByRole('textbox')).toHaveCount(0)
  await expect(panel.getByRole('button')).toHaveCount(0)
  expect(writes).toEqual([])
})

test('a teacher who has not connected Zoom is shown where to do it', async ({ page }) => {
  await installCrudFixture(page, 'ADMINISTRATOR')
  await installZoomAccount(page, {})
  const panel = await openZoomTab(page)

  await expect(panel.getByText('Chưa kết nối Zoom.', { exact: true })).toBeVisible()
  await expect(panel.getByText('Giảng viên tự kết nối tài khoản Zoom cá nhân trong trang Lịch dạy.', { exact: true })).toBeVisible()
})

test('staff see the teacher Zoom account but cannot change it', async ({ page }) => {
  await installCrudFixture(page, 'STAFF')
  const { writes } = await installZoomAccount(page, {
    connected: true, zoomEmail: 'zoom1@hocluc.test', planType: 'BASIC', status: 'CONNECTED',
  })
  const panel = await openZoomTab(page, '/console/staff/users')

  await expect(panel.getByText('zoom1@hocluc.test', { exact: true })).toBeVisible()
  await expect(panel.getByRole('textbox')).toHaveCount(0)
  expect(writes).toEqual([])
})
