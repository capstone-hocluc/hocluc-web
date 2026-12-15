import { expect, test, type Locator, type Page } from '@playwright/test'
import { Buffer } from 'node:buffer'
import type { CourseContentDraft } from '../../src/services/courseContentImportService'
import { IDS, installCrudFixture, STAMP } from './core-crud-fixture'

const courseUrl = `/console/staff/courses?courseId=${IDS.section}`
const courseApi = `/api/v1/admin/courses/${IDS.section}`
const previewUrl = '**/api/v1/admin/courses/content-import/preview'

test.setTimeout(90_000)

const draft: CourseContentDraft = {
  outcomes: [{ code: 'CLO1', description: 'Giải phương trình bậc hai', skillCodes: [] }],
  chapters: [{
    title: 'Phương trình bậc hai',
    description: null,
    lessons: [{ title: 'Công thức nghiệm', type: 'TEXT', content: 'Điều kiện có nghiệm', video: null, preview: false }],
  }],
  errors: [],
}

function selectWorkbook(scope: Locator) {
  return scope.locator('input[accept=".xlsx"]').setInputFiles({
    name: 'noi-dung.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from('Workbook parsed by the API fixture'),
  })
}

async function installCourseFixture(page: Page) {
  const state = await installCrudFixture(page)
  await page.route('**/api/v1/course-labels', (route) => route.fulfill({
    json: { success: true, data: [{
      id: 'section-label', name: 'Khóa nhỏ', courseType: 'SECTION', active: true,
      sortOrder: 0, courseCount: 1, updatedAt: STAMP,
    }] },
  }))
  await page.route('**/api/v1/course-tracks', (route) =>
    route.fulfill({ json: { success: true, data: [] } })
  )
  return state
}

test('existing course imports all sheets from the outline and shows duplicate CLO errors in the CLO panel', async ({ page }) => {
  const state = await installCourseFixture(page)
  const saved = state.courses.find((course) => course.id === IDS.section)!
  saved.status = 'PUBLISHED'
  let imports = 0
  const requests: unknown[] = []

  await page.route(previewUrl, (route) => route.fulfill({ json: { success: true, data: draft } }))
  await page.route(`**${courseApi}/content-import`, async (route) => {
    requests.push(route.request().postDataJSON())
    imports++
    if (imports > 1) {
      await route.fulfill({
        status: 400,
        json: {
          success: false,
          message: 'Management request is invalid.',
          errors: { 'outcomes[1].code': 'Code CLO1 is used twice.' },
        },
      })
      return
    }
    state.chapters.push({
      id: 'imported-chapter', courseId: saved.id, title: draft.chapters[0].title, description: null,
      sequence: 1, published: true, sectionId: null, sectionTitle: null, updatedAt: STAMP, domainCodes: [],
    })
    await route.fulfill({ json: { success: true, data: { outcomes: 1, chapters: 1, lessons: 1, publishedLessons: 1 } } })
  })
  await page.route(`**${courseApi}/outcomes`, (route) => route.fulfill({
    json: { success: true, data: imports ? [{
      id: 'imported-clo', code: 'CLO1', description: draft.outcomes[0].description, sequence: 0, skills: [],
    }] : [] },
  }))

  await page.goto(`${courseUrl}&tab=content`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Nhập từ Excel', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Nhập từ Excel' })
  await selectWorkbook(dialog)
  await expect(dialog.getByRole('tab', { name: /Chương & bài học/ })).toHaveAttribute('aria-selected', 'true')
  await dialog.getByRole('button', { name: 'Xác nhận nhập' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText(draft.chapters[0].title, { exact: true })).toBeVisible()

  await page.getByRole('tab', { name: 'Tổng quan' }).click()
  await page.getByRole('tab', { name: 'Chuẩn đầu ra (CLO)', exact: true }).click()
  await expect(page.getByText(draft.outcomes[0].description)).toBeVisible()
  await page.getByRole('button', { name: 'Nhập từ Excel', exact: true }).click()
  await selectWorkbook(dialog)
  await expect(dialog.getByRole('tab', { name: /Chuẩn đầu ra/ })).toHaveAttribute('aria-selected', 'true')
  await dialog.getByRole('button', { name: 'Xác nhận nhập' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Management request is invalid.')
  await expect(dialog.getByRole('alert')).toContainText('Code CLO1 is used twice.')
  expect(requests).toEqual(Array.from({ length: 2 }, () => ({ outcomes: draft.outcomes, chapters: draft.chapters })))
})

test('creating a course waits for the workbook preview before enabling save', async ({ page }) => {
  const state = await installCourseFixture(page)
  let finishPreview!: () => void
  const pendingPreview = new Promise<void>((resolve) => { finishPreview = resolve })
  await page.route(previewUrl, async (route) => {
    await pendingPreview
    await route.fulfill({ json: { success: true, data: draft } })
  })

  await page.goto('/console/staff/courses', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Tạo khóa học', exact: true }).click()
  const form = page.locator('form').filter({ has: page.getByRole('tab', { name: /^Nội dung/ }) })
  await form.getByRole('tab', { name: /^Nội dung/ }).click()
  const save = form.getByRole('button', { name: 'Tạo khóa học', exact: true })
  try {
    await selectWorkbook(form)
    await expect(form.getByRole('button', { name: 'Đang đọc file...' })).toBeDisabled()
    await expect(save).toBeDisabled()
    expect(state.requests.some((request) => request.method === 'POST' && request.path === '/api/v1/admin/courses')).toBe(false)
  } finally {
    finishPreview()
  }
  await expect(form.getByText(draft.chapters[0].title, { exact: true })).toBeVisible()
  await expect(save).toBeEnabled()
})
