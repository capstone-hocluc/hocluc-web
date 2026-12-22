import { expect, test, type Page } from '@playwright/test'
import { fixtureProblems, IDS, installCrudFixture } from './core-crud-fixture'

// Class thumbnails show a teacher's full-body cutout; administrators and managers set it on the teacher's account.

const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

/** The portrait endpoint as the API answers it, and every write the console sent. */
async function installPortraitApi(page: Page) {
  const writes: string[] = []
  await page.route(
    (url) => url.pathname === `/api/v1/users/${IDS.teacher}/portrait`,
    async (route) => {
      const method = route.request().method()
      writes.push(method)
      const data = { id: IDS.teacher, email: 'teacher@hocluc.test', role: 'TEACHER', portraitUrl: method === 'POST' ? PIXEL : null }
      await route.fulfill({ json: { success: true, status: 200, message: 'OK', data } })
    }
  )
  return { writes }
}

async function openPortraitTab(page: Page, path = '/admin/users') {
  await page.goto(path)
  await page.getByRole('row', { name: /Giáo viên QA/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Chi tiết tài khoản', exact: true })
  await dialog.getByRole('tab', { name: 'Ảnh toàn thân', exact: true }).click()
  return dialog.getByRole('tabpanel', { name: 'Ảnh toàn thân', exact: true })
}

test.afterEach(async ({ page }) => {
  expect(fixtureProblems(page)).toMatchObject({ unmatchedRequests: [], pageErrors: [] })
})

test('an administrator uploads a teacher portrait, then removes it', async ({ page }) => {
  await installCrudFixture(page, 'ADMINISTRATOR')
  const { writes } = await installPortraitApi(page)
  const panel = await openPortraitTab(page)

  await expect(panel.getByText('Chưa có ảnh toàn thân', { exact: true })).toBeVisible()
  await panel.getByLabel('Chọn ảnh toàn thân').setInputFiles({ name: 'cutout.png', mimeType: 'image/png', buffer: Buffer.from('png') })
  await expect(panel.getByRole('img', { name: 'Ảnh toàn thân của giảng viên' })).toBeVisible()

  await panel.getByRole('button', { name: 'Gỡ ảnh', exact: true }).click()
  await expect(panel.getByText('Chưa có ảnh toàn thân', { exact: true })).toBeVisible()
  expect(writes).toEqual(['POST', 'DELETE'])
})

test('a picture without transparency is refused before it is sent', async ({ page }) => {
  await installCrudFixture(page, 'ADMINISTRATOR')
  const { writes } = await installPortraitApi(page)
  const panel = await openPortraitTab(page)

  await panel.getByLabel('Chọn ảnh toàn thân').setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('jpg') })
  await expect(panel.getByText('Ảnh toàn thân cần là PNG hoặc WebP nền trong suốt.', { exact: true })).toBeVisible()
  expect(writes).toEqual([])
})

test('staff see the teacher portrait tab without the upload buttons', async ({ page }) => {
  await installCrudFixture(page, 'STAFF')
  const { writes } = await installPortraitApi(page)
  const panel = await openPortraitTab(page, '/console/staff/users')

  await expect(panel.getByText('Chưa có ảnh toàn thân', { exact: true })).toBeVisible()
  await expect(panel.getByRole('button')).toHaveCount(0)
  expect(writes).toEqual([])
})
