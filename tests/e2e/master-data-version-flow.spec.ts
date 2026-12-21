import { expect, test, type Page } from '@playwright/test'
import type { MdDomain } from '../../src/services/masterDataService'
import { installMasterData } from './master-data-fixture'

const domain = (id: string): MdDomain => ({
  id,
  code: 'MA.D01',
  nameVi: 'Đại số',
  nameEn: null,
  scope: null,
  curriculumLevel: null,
  sourceStatus: null,
  notes: null,
})

/** Toán on its own; Tiếng Việt over one subject; Tiếng Anh over two. */
const subjects = [
  { id: 'category-1', name: 'Toán' },
  { id: 'cat-tv', name: 'Tiếng Việt' },
  { id: 'cat-tv-read', name: 'Đọc hiểu', parentId: 'cat-tv' },
  { id: 'cat-en', name: 'Tiếng Anh' },
  { id: 'cat-en-a', name: 'Ngữ pháp', parentId: 'cat-en' },
  { id: 'cat-en-b', name: 'Từ vựng', parentId: 'cat-en' },
]

const subjectPicker = (page: Page) =>
  page.getByRole('dialog').getByRole('button', { name: /Môn học$/ })

async function openImport(page: Page, categoryId: string) {
  await page.goto(`/console/staff/taxonomy?categoryId=${categoryId}`)
  await page.getByRole('button', { name: 'Nhập file Excel' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
}

test('importing from a parent subject offers only the subjects under none, named after their parent', async ({
  page,
}) => {
  const { state } = await installMasterData(page, { categories: subjects, versions: [] })

  await openImport(page, 'cat-tv')
  await expect(subjectPicker(page)).toContainText('Tiếng Việt › Đọc hiểu')
  await subjectPicker(page).click()
  const options = page.getByRole('option')
  await expect(options).toHaveText([
    'Chọn môn',
    'Toán',
    'Tiếng Việt › Đọc hiểu',
    'Tiếng Anh › Ngữ pháp',
    'Tiếng Anh › Từ vựng',
  ])
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').getByRole('button', { name: 'Hủy' }).click()

  await openImport(page, 'cat-en')
  await expect(page.getByText('Chọn một môn để xem phiên bản và chỉnh sửa.')).toBeVisible()
  await expect(subjectPicker(page)).toContainText('Chọn môn')
  await page.getByRole('dialog').getByRole('button', { name: 'Hủy' }).click()

  await openImport(page, 'category-1')
  await expect(subjectPicker(page)).toContainText('Toán')
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('a parent subject over one subject manages that subject’s label set on its own page', async ({
  page,
}) => {
  const { state, calls } = await installMasterData(page, {
    categories: subjects,
    versions: ['ACTIVE'],
    content: { 'v-1': { domains: [domain('d-active')] } },
  })
  await page.goto('/console/staff/taxonomy?categoryId=cat-tv')

  await expect(page.getByRole('button', { name: 'Tạo bản nháp để chỉnh sửa' })).toBeVisible()
  await expect(page.getByText('Chọn một môn để xem phiên bản và chỉnh sửa.')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Tiếng Việt', exact: true })).toHaveAttribute(
    'aria-current',
    'true'
  )
  await expect(page.getByRole('tab', { name: 'Lịch sử', exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Domain', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Thêm domain' })).toBeVisible()
  await expect(
    page.getByRole('row', { name: /MA\.D01/ }).getByRole('button', { name: 'Sửa' })
  ).toBeVisible()

  expect(calls).toContain('GET /api/v1/admin/master-data/versions?categoryId=cat-tv-read')
  expect(calls.filter((call) => /categoryId=cat-tv(&|$)/.test(call))).toEqual([])
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('a parent subject over several subjects manages the set of the one picked in its tabs', async ({
  page,
}) => {
  const { state, calls } = await installMasterData(page, {
    categories: subjects,
    versions: ['ACTIVE'],
    content: { 'v-1': { domains: [domain('d-active')] } },
    activeContent: { domains: [domain('d-active')] },
  })
  await page.goto('/console/staff/taxonomy?categoryId=cat-en')

  const tabs = page.getByRole('tablist', { name: 'Môn con' })
  await expect(tabs.getByRole('tab')).toHaveText(['Tất cả', 'Ngữ pháp', 'Từ vựng'])
  await expect(tabs.getByRole('tab', { name: 'Tất cả' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByText('Chọn một môn để xem phiên bản và chỉnh sửa.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tạo bản nháp để chỉnh sửa' })).toHaveCount(0)

  await tabs.getByRole('tab', { name: 'Từ vựng' }).click()
  await expect(page.getByRole('button', { name: 'Tạo bản nháp để chỉnh sửa' })).toBeVisible()
  await expect(page.getByText('Chọn một môn để xem phiên bản và chỉnh sửa.')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Tiếng Anh', exact: true })).toHaveAttribute(
    'aria-current',
    'true'
  )
  await expect(page.getByRole('tab', { name: 'Lịch sử', exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Domain', exact: true }).click()
  await expect(
    page.getByRole('row', { name: /MA\.D01/ }).getByRole('button', { name: 'Sửa' })
  ).toBeVisible()
  expect(calls).toContain('GET /api/v1/admin/master-data/versions?categoryId=cat-en-b')

  // Importing from here offers the sub-subject picked.
  await page.getByRole('button', { name: 'Nhập file Excel' }).click()
  await expect(subjectPicker(page)).toContainText('Tiếng Anh › Từ vựng')
  await page.getByRole('dialog').getByRole('button', { name: 'Hủy' }).click()

  await tabs.getByRole('tab', { name: 'Tất cả' }).click()
  await expect(page.getByText('Chọn một môn để xem phiên bản và chỉnh sửa.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tạo bản nháp để chỉnh sửa' })).toHaveCount(0)

  // Another subject in the rail starts on its own set, and coming back starts on all of them again.
  await page.getByRole('button', { name: 'Toán', exact: true }).click()
  await expect(tabs).toHaveCount(0)
  await page.getByRole('button', { name: 'Tiếng Anh', exact: true }).click()
  await expect(tabs.getByRole('tab', { name: 'Tất cả' })).toHaveAttribute('aria-selected', 'true')

  expect(calls.filter((call) => /versions\?categoryId=cat-en(&|$)/.test(call))).toEqual([])
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('editing a row of the version in use copies it into a draft and opens the same row of the draft', async ({
  page,
}) => {
  const { state, calls } = await installMasterData(page, {
    versions: ['ACTIVE'],
    content: { 'v-1': { domains: [domain('d-active')] }, 'v-2': { domains: [domain('d-draft')] } },
  })
  await page.goto('/console/staff/taxonomy')
  await page.getByRole('tab', { name: 'Domain', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Thêm domain' })).toBeVisible()
  await page.getByRole('row', { name: /MA\.D01/ }).getByRole('button', { name: 'Sửa' }).click()

  const clone = page.getByRole('dialog', { name: 'Tạo bản nháp từ v1.0' })
  await expect(clone).toBeVisible()
  await clone.getByRole('button', { name: 'Tạo bản nháp' }).click()

  const editor = page.getByRole('dialog', { name: 'Sửa domain' })
  await expect(editor).toBeVisible()
  await expect(editor.getByRole('textbox', { name: 'Tên domain' })).toHaveValue('Đại số')
  await editor.getByRole('textbox', { name: 'Tên domain' }).fill('Đại số và hàm số')
  await editor.getByRole('button', { name: 'Lưu thay đổi' }).click()
  await expect(editor).toBeHidden()

  expect(calls).toContain('POST /api/v1/admin/master-data/versions/v-1/clone')
  expect(calls).toContain('PUT /api/v1/admin/master-data/versions/v-2/domains/d-draft')
  expect(calls.some((call) => call.startsWith('PUT') && call.includes('/v-1/'))).toBe(false)
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('closing the draft dialog opens no form', async ({ page }) => {
  const { state, calls } = await installMasterData(page, {
    versions: ['ACTIVE'],
    content: { 'v-1': { domains: [domain('d-active')] } },
  })
  await page.goto('/console/staff/taxonomy')
  await page.getByRole('tab', { name: 'Domain', exact: true }).click()
  await page.getByRole('row', { name: /MA\.D01/ }).getByRole('button', { name: 'Sửa' }).click()

  const clone = page.getByRole('dialog', { name: 'Tạo bản nháp từ v1.0' })
  await clone.getByRole('button', { name: 'Hủy' }).click()
  await expect(clone).toBeHidden()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(calls.some((call) => call.includes('/clone'))).toBe(false)
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('editing from the detail pop-up of the version in use goes through a draft, and closing the draft dialog brings the pop-up back', async ({
  page,
}) => {
  const { state, calls } = await installMasterData(page, {
    versions: ['ACTIVE'],
    content: { 'v-1': { domains: [domain('d-active')] }, 'v-2': { domains: [domain('d-draft')] } },
  })
  // The pop-up lists the chapters that use the domain.
  await page.route(
    (url) => url.pathname === '/api/v1/admin/chapters/by-domain',
    (route) => route.fulfill({ json: { success: true, status: 200, data: [] } })
  )
  await page.goto('/console/staff/taxonomy')
  await page.getByRole('tab', { name: 'Domain', exact: true }).click()
  await page.getByRole('row', { name: /MA\.D01/ }).getByText('Đại số').click()

  const detail = page.getByRole('dialog', { name: 'Domain' })
  const clone = page.getByRole('dialog', { name: 'Tạo bản nháp từ v1.0' })
  await detail.getByRole('button', { name: 'Sửa', exact: true }).click()
  await expect(clone).toBeVisible()
  await clone.getByRole('button', { name: 'Hủy' }).click()
  await expect(clone).toBeHidden()
  await expect(detail).toBeVisible()

  await detail.getByRole('button', { name: 'Sửa', exact: true }).click()
  await clone.getByRole('button', { name: 'Tạo bản nháp' }).click()
  const editor = page.getByRole('dialog', { name: 'Sửa domain' })
  await expect(editor.getByRole('textbox', { name: 'Tên domain' })).toHaveValue('Đại số')
  await editor.getByRole('button', { name: 'Lưu thay đổi' }).click()
  await expect(editor).toBeHidden()

  expect(calls).toContain('PUT /api/v1/admin/master-data/versions/v-2/domains/d-draft')
  expect(calls.some((call) => call.startsWith('PUT') && call.includes('/v-1/'))).toBe(false)
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('editing a row of the version in use can continue an existing draft', async ({ page }) => {
  const { state, calls } = await installMasterData(page, {
    versions: ['ACTIVE', 'DRAFT'],
    content: { 'v-1': { domains: [domain('d-active')] }, 'v-2': { domains: [domain('d-draft')] } },
  })
  await page.goto('/console/staff/taxonomy')
  await page.getByRole('tab', { name: 'Domain', exact: true }).click()
  await page.getByRole('row', { name: /MA\.D01/ }).getByRole('button', { name: 'Sửa' }).click()

  const clone = page.getByRole('dialog', { name: 'Tạo bản nháp từ v1.0' })
  await clone.getByRole('button', { name: 'Sửa tiếp v1.1' }).click()

  const editor = page.getByRole('dialog', { name: 'Sửa domain' })
  await expect(editor.getByRole('textbox', { name: 'Tên domain' })).toHaveValue('Đại số')
  await editor.getByRole('button', { name: 'Lưu thay đổi' }).click()
  await expect(editor).toBeHidden()

  expect(calls.some((call) => call.includes('/clone'))).toBe(false)
  expect(calls).toContain('PUT /api/v1/admin/master-data/versions/v-2/domains/d-draft')
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('deleting from the detail pop-up of the version in use deletes only the draft record', async ({
  page,
}) => {
  const { state, calls } = await installMasterData(page, {
    versions: ['ACTIVE'],
    content: { 'v-1': { domains: [domain('d-active')] }, 'v-2': { domains: [domain('d-draft')] } },
  })
  await page.route(
    (url) => url.pathname === '/api/v1/admin/chapters/by-domain',
    (route) => route.fulfill({ json: { success: true, status: 200, data: [] } })
  )
  await page.goto('/console/staff/taxonomy')
  await page.getByRole('tab', { name: 'Domain', exact: true }).click()
  await page.getByRole('row', { name: /MA\.D01/ }).getByText('Đại số').click()

  const detail = page.getByRole('dialog', { name: 'Domain', exact: true })
  const clone = page.getByRole('dialog', { name: 'Tạo bản nháp từ v1.0' })
  await detail.getByRole('button', { name: 'Xóa', exact: true }).click()
  await expect(clone).toBeVisible()
  await clone.getByRole('button', { name: 'Hủy' }).click()
  await expect(detail).toBeVisible()

  await detail.getByRole('button', { name: 'Xóa', exact: true }).click()
  await clone.getByRole('button', { name: 'Tạo bản nháp' }).click()
  const confirmation = page.getByRole('dialog', { name: 'Xóa domain "Đại số"?' })
  await expect(confirmation).toBeVisible()
  await confirmation.getByRole('button', { name: 'Xóa', exact: true }).click()
  await expect(confirmation).toBeHidden()
  await expect(detail).toBeHidden()

  expect(calls).toContain('DELETE /api/v1/admin/master-data/versions/v-2/domains/d-draft')
  expect(calls.some((call) => call.startsWith('DELETE') && call.includes('/v-1/'))).toBe(false)
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})
