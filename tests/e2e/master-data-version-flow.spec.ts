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
  await expect(page.getByText('Phiên bản và chỉnh sửa nằm ở từng môn:')).toBeVisible()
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
  await expect(subjectPicker(page)).toContainText('Chọn môn')
  await page.getByRole('dialog').getByRole('button', { name: 'Hủy' }).click()

  await openImport(page, 'category-1')
  await expect(subjectPicker(page)).toContainText('Toán')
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
