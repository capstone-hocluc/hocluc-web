import { expect, test, type Page } from '@playwright/test'
import { fixtureProblems, IDS, installCrudFixture } from './core-crud-fixture'

const ADMIN_USER = '40000000-0000-0000-0000-000000000099'
const adminSummary = {
  id: ADMIN_USER,
  email: 'admin@example.invalid',
  firstName: 'Quản trị',
  lastName: 'QA',
  displayName: 'Quản trị QA',
  status: 'ACTIVE',
  role: 'ADMINISTRATOR',
  emailVerified: true,
}

interface Grant {
  categoryId: string
  capability: string
}

/** Replaces the account list with one account and answers its details. */
async function onlyAccount(page: Page, account: typeof adminSummary) {
  const answer = (data: unknown) => ({ json: { success: true, status: 200, message: 'OK', data } })
  await page.route((url) => url.pathname === '/api/v1/users', (route) =>
    route.fulfill(answer({ content: [account], pageNumber: 0, pageSize: 20, totalElements: 1, totalPages: 1, last: true })))
  await page.route((url) => url.pathname === `/api/v1/users/${account.id}`, (route) => route.fulfill(answer(account)))
}

/** The subject rights of the accounts the spec opens, plus the PUT bodies they were replaced with. */
async function installScopes(page: Page, initial: Record<string, Grant[]>) {
  const grants = { ...initial }
  const written: Array<{ scopes: Grant[] }> = []
  await page.route(
    (url) => url.pathname.startsWith('/api/v1/admin/users/') && url.pathname.endsWith('/scopes'),
    async (route) => {
      const request = route.request()
      const userId = new URL(request.url()).pathname.split('/')[5]
      if (request.method() === 'PUT') {
        const body = request.postDataJSON() as { scopes: Grant[] }
        written.push(body)
        grants[userId] = body.scopes
      }
      const scopes = (grants[userId] ?? []).map((grant, index) => ({
        id: `scope-${index}`,
        categoryId: grant.categoryId,
        categoryName: grant.categoryId === IDS.root ? 'Toán' : 'Đại số',
        capability: grant.capability,
        coveredCategoryNames: [grant.categoryId === IDS.root ? 'Toán' : 'Đại số'],
      }))
      await route.fulfill({
        json: { success: true, status: 200, message: 'OK', data: { userId, scopes } },
      })
    }
  )
  return { written }
}

async function openSubjectTab(page: Page, rowName: RegExp) {
  await page.getByRole('row', { name: rowName }).click()
  const dialog = page.getByRole('dialog', { name: 'Chi tiết tài khoản', exact: true })
  await dialog.getByRole('tab', { name: 'Chuyên môn', exact: true }).click()
  return dialog
}

test.afterEach(async ({ page }) => {
  expect(fixtureProblems(page)).toMatchObject({
    unmatchedRequests: [],
    pageErrors: [],
    consoleErrors: [],
  })
})

test('a teacher saves only main teaching subjects and Hủy thay đổi restores the stored ones', async ({
  page,
}) => {
  await installCrudFixture(page, 'ADMINISTRATOR')
  const { written } = await installScopes(page, {
    [IDS.teacher]: [{ categoryId: IDS.root, capability: 'AUTHOR' }],
  })
  await page.goto('/admin/users')
  const dialog = await openSubjectTab(page, /Giáo viên QA/)

  const author = dialog.getByRole('checkbox', { name: 'Soạn nhãn · Toán', exact: true })
  const teach = dialog.getByRole('checkbox', { name: 'Giảng dạy · Toán', exact: true })
  const algebra = dialog.getByRole('checkbox', { name: 'Giảng dạy · Đại số', exact: true })
  const save = dialog.getByRole('button', { name: 'Lưu quyền', exact: true })
  const reset = dialog.getByRole('button', { name: 'Hủy thay đổi', exact: true })

  await expect(author).toHaveCount(0)
  await expect(dialog.getByRole('columnheader', { name: 'Soạn nhãn' })).toHaveCount(0)
  await expect(teach).not.toBeChecked()
  await expect(algebra).toHaveCount(0)
  await expect(save).toBeDisabled()
  await expect(reset).toBeDisabled()

  // The box drawn over the input is what a person clicks; the input itself sits under it.
  await teach.check({ force: true })
  await expect(save).toBeEnabled()
  await reset.click()
  await expect(teach).not.toBeChecked()
  await expect(save).toBeDisabled()
  expect(written).toEqual([])

  await teach.check({ force: true })
  await save.click()
  await expect.poll(() => written).toEqual([
    {
      scopes: [
        { categoryId: IDS.root, capability: 'TEACH' },
      ],
    },
  ])
  await expect(teach).toBeChecked()
  await expect(save).toBeDisabled()
})

test('mentor promotes a partial child grant only when the main subject is selected', async ({ page }) => {
  const state = await installCrudFixture(page, 'ADMINISTRATOR')
  state.users[IDS.teacher] = {
    id: IDS.teacher, email: 'mentor@example.invalid', firstName: 'Giáo viên', lastName: 'QA',
    displayName: 'Giáo viên QA', role: 'MENTOR', status: 'ACTIVE', emailVerified: true,
  }
  await page.route(`**/api/v1/admin/mentors/${IDS.teacher}/profile`, (route) =>
    route.fulfill({ json: { success: true, status: 200, data: null } }))
  const { written } = await installScopes(page, {
    [IDS.teacher]: [{ categoryId: IDS.child, capability: 'MENTOR' }],
  })
  await page.goto('/admin/users')
  const dialog = await openSubjectTab(page, /Giáo viên QA/)
  const main = dialog.getByRole('checkbox', { name: 'Mentor · Toán', exact: true })
  await expect(main).toBeChecked({ indeterminate: true })
  await expect(dialog.getByRole('checkbox', { name: 'Mentor · Đại số', exact: true })).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: 'Lưu quyền', exact: true })).toBeDisabled()
  await main.check({ force: true })
  await dialog.getByRole('button', { name: 'Lưu quyền', exact: true }).click()
  await expect.poll(() => written).toEqual([{ scopes: [{ categoryId: IDS.root, capability: 'MENTOR' }] }])
})

test('an administrator account is told it already has every right in every subject', async ({
  page,
}) => {
  await installCrudFixture(page, 'ADMINISTRATOR')
  await installScopes(page, { [ADMIN_USER]: [] })
  await onlyAccount(page, adminSummary)
  await page.goto('/admin/users')
  const dialog = await openSubjectTab(page, /Quản trị QA/)

  await expect(dialog.getByText('Quản trị viên có mọi quyền ở mọi môn.', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('checkbox')).toHaveCount(0)
})

test('a manager account is told it authors and reviews every subject', async ({ page }) => {
  await installCrudFixture(page, 'ADMINISTRATOR')
  await installScopes(page, { [ADMIN_USER]: [] })
  await onlyAccount(page, { ...adminSummary, role: 'MANAGER' })
  await page.goto('/admin/users')
  const dialog = await openSubjectTab(page, /Quản trị QA/)

  await expect(dialog.getByText('Quản lý được soạn và duyệt ở mọi môn.', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('checkbox')).toHaveCount(0)
})

test('a manager changes other accounts but only reads an administrator account', async ({ page }) => {
  await installCrudFixture(page, 'MANAGER')
  await installScopes(page, { [ADMIN_USER]: [] })
  await onlyAccount(page, adminSummary)
  await page.goto('/manager/users')
  const actions = page.getByRole('button', { name: /^Thao tác với/ })
  await actions.click()
  await expect(page.getByRole('menuitem')).toHaveText(['Xem chi tiết'])
  await page.getByRole('menuitem', { name: 'Xem chi tiết', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Chi tiết tài khoản', exact: true })
  await expect(dialog.locator('aside').getByText('Quản trị viên', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Đổi vai trò', exact: true })).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: 'Sửa thông tin', exact: true })).toHaveCount(0)

  await onlyAccount(page, { ...adminSummary, role: 'STAFF' })
  await page.goto('/manager/users')
  await actions.click()
  await expect(page.getByRole('menuitem', { name: 'Xóa tài khoản', exact: true })).toBeVisible()
  await page.getByRole('menuitem', { name: 'Xem chi tiết', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Đổi vai trò', exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Sửa thông tin', exact: true })).toBeVisible()
})

test('the subject rights table fits a 390px viewport without scrolling the page sideways', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await installCrudFixture(page, 'ADMINISTRATOR')
  await installScopes(page, {
    [IDS.teacher]: [{ categoryId: IDS.root, capability: 'TEACH' }],
  })
  await page.goto('/admin/users')
  const dialog = await openSubjectTab(page, /Giáo viên QA/)
  await expect(dialog.getByRole('checkbox', { name: 'Giảng dạy · Toán', exact: true })).toBeChecked()

  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
})
