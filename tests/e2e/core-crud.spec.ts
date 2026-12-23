import { expect, test, type Page, type Locator } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { LessonAdmin } from '../../src/services/lessonAdminService'
import type { LessonLabelsResponse, LessonVideoLabels, LessonVideoLabelsRequest } from '../../src/types/lessonLabels'
import { COURSE_KINDS, IDS, installCrudFixture, fixtureProblems, STAMP } from './core-crud-fixture'

async function selectOption(scope: Page | Locator, page: Page, label: string, option: string) {
  await scope.getByRole('button', { name: new RegExp(label) }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

/** One course card in the console list, found by the title button that opens it. */
function courseCard(page: Page, title: string) {
  return page
    .getByRole('article')
    .filter({ has: page.getByRole('button', { name: title, exact: true }) })
}

test.afterEach(async ({ page }) => {
  expect(fixtureProblems(page)).toMatchObject({
    unmatchedRequests: [],
    pageErrors: [],
    consoleErrors: [],
  })
})

// Rendered FE workflows against a fail-closed API fixture, not BE/integration proof.
test('category edit preserves metadata and sends stale-edit token', async ({ page }) => {
  const state = await installCrudFixture(page)
  await page.goto('/staff/categories')
  const rail = page.getByRole('navigation', { name: 'Môn học' })
  await rail.getByRole('button', { name: /^Toán/ }).click()
  await page.getByRole('button', { name: 'Sửa môn', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Sửa môn học', exact: true })
  await dialog.getByLabel('Tên môn học', { exact: true }).fill('Toán cập nhật')
  await dialog.getByRole('button', { name: 'Lưu môn học', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(rail.getByRole('button', { name: /^Toán cập nhật/ })).toBeVisible()
  const saved = state.requests.find((r) => r.method === 'PUT' && r.path.endsWith(IDS.root))!
  expect(saved.body).toMatchObject({
    name: 'Toán cập nhật',
    imageUrl: 'https://example.invalid/math.png',
    parentId: null,
    active: true,
    expectedUpdatedAt: STAMP,
  })
})

test('category creation and unknown mutation prevent blind retries', async ({ page }) => {
  const state = await installCrudFixture(page, 'ADMINISTRATOR')
  await page.goto('/admin/categories')
  await page.getByRole('button', { name: 'Tạo môn học', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Tạo môn học', exact: true })
  await dialog.getByLabel('Tên môn học', { exact: true }).fill('Vật lý')
  state.failNext = 'network'
  await dialog.getByRole('button', { name: 'Lưu môn học', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Lưu môn học', exact: true })).toBeDisabled()
  await expect(dialog.getByText(/Chưa rõ kết quả lưu/)).toBeVisible()
  expect(state.requests.filter((r) => r.method === 'POST')).toHaveLength(1)
  const getsBeforeClose = state.requests.filter(
    (r) => r.method === 'GET' && r.path === '/api/v1/categories'
  ).length
  let releaseRead!: () => void
  state.categoryReadGate = new Promise<void>((resolve) => {
    releaseRead = resolve
  })
  await dialog.getByRole('button', { name: 'Đóng và kiểm tra', exact: true }).click()
  try {
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('button', { name: 'Tạo môn học', exact: true })).toBeDisabled()
  } finally {
    releaseRead()
  }
  await expect(
    page.getByRole('navigation', { name: 'Môn học' }).getByRole('button', { name: /^Vật lý/ })
  ).toBeVisible()
  expect(
    state.requests.filter((r) => r.method === 'GET' && r.path === '/api/v1/categories').length
  ).toBeGreaterThan(getsBeforeClose)
  expect(state.requests.filter((r) => r.method === 'POST')).toHaveLength(1)
})

test('stale category edit keeps input and does not automatically resend', async ({ page }) => {
  const state = await installCrudFixture(page)
  await page.goto('/staff/categories')
  await page
    .getByRole('navigation', { name: 'Môn học' })
    .getByRole('button', { name: /^Toán/ })
    .click()
  await page.getByRole('button', { name: 'Sửa môn', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Sửa môn học', exact: true })
  await dialog.getByLabel('Tên môn học', { exact: true }).fill('Nội dung chưa lưu')
  state.failNext = 'conflict'
  await dialog.getByRole('button', { name: 'Lưu môn học', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText(/Reload|tải lại|thay đổi/i)
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('Tên môn học', { exact: true })).toHaveValue('Nội dung chưa lưu')
  expect(state.requests.filter((r) => r.method === 'PUT')).toHaveLength(1)
  expect(state.categories.find((c) => c.id === IDS.root)!.name).toBe('Toán')
})

test('a course sold on its own is created without the roadmap fields', async ({ page }, testInfo) => {
  const state = await installCrudFixture(page)
  await page.goto('/staff/courses')
  await page.getByRole('button', { name: 'Tạo khóa học', exact: true }).click()
  // The course form is its own page, its parts in tabs.
  await expect(page.getByRole('heading', { name: 'Tạo khóa học', exact: true })).toBeVisible()
  await selectOption(page, page, 'Loại khóa', 'Khóa nhỏ')
  // A course sold on its own takes its teachers and content here, and has no track, exam sitting or dates.
  await expect(page.getByRole('tab', { name: /^Giáo viên/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Nội dung/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Hướng lộ trình/ })).toHaveCount(0)
  await expect(page.getByText('Đợt thi', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Thời gian khóa học', { exact: true })).toHaveCount(0)
  await page.getByRole('textbox', { name: 'Tên khóa học', exact: true }).fill('SECTION Hình học')
  // One price field: an amount above zero is a paid course.
  await page.getByLabel('Học phí (VND)').fill('150000')
  await selectOption(page, page, 'Môn học khóa học', 'Đại số')
  // The subject list fades out in a layer of its own; measure the page once it has gone.
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  )
  await page.screenshot({ path: testInfo.outputPath('section-mobile-editor.png'), fullPage: true })
  await page.getByRole('button', { name: 'Tạo khóa học', exact: true }).click()
  // A new course opens on its own detail page.
  await expect(page.getByRole('heading', { name: 'SECTION Hình học', exact: true })).toBeVisible()
  expect(
    state.requests.find((r) => r.method === 'POST' && r.path === '/api/v1/admin/courses')!.body
  ).toMatchObject({
    courseType: 'SECTION',
    labelId: COURSE_KINDS.section,
    title: 'SECTION Hình học',
    categoryId: IDS.child,
    paid: true,
    price: 150000,
    trackId: null,
    startDate: null,
    endDate: null,
    examSessionIds: [],
  })
})

test('staff leave courses as drafts; only whoever may sell puts one on sale', async ({ page }) => {
  const state = await installCrudFixture(page)
  await page.goto('/staff/courses')
  const main = courseCard(page, 'MAIN Toán')
  await expect(main.getByText('Nháp', { exact: true })).toBeVisible()
  // No review: nothing to send, nothing waiting, and the status filter has the three states only.
  await expect(page.getByRole('button', { name: /Gửi duyệt|Chờ duyệt|Duyệt và bán/ })).toHaveCount(0)
  await expect(main.getByRole('button', { name: 'Bán khóa', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Trạng thái khóa lọc' }).click()
  await expect(page.getByRole('option')).toHaveText(['Tất cả trạng thái', 'Nháp', 'Đang bán', 'Lưu trữ'])
  await page.keyboard.press('Escape')

  // The leader of the course's subject may sell it.
  state.courses[0].canSell = true
  await page.reload()
  await main.getByRole('button', { name: 'Bán khóa', exact: true }).click()
  const confirmation = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('heading', { name: 'Bán khóa học?', exact: true }) })
  await confirmation.getByRole('button', { name: 'Bán khóa', exact: true }).click()
  await expect(confirmation.getByRole('alert')).toBeVisible()
  const sales = state.requests.filter((r) => r.method === 'PATCH' && r.path.endsWith('/status'))
  expect(sales).toHaveLength(1)
  expect(sales[0].body).toMatchObject({ status: 'PUBLISHED', expectedUpdatedAt: STAMP })
  await confirmation.getByRole('button', { name: 'Hủy', exact: true }).click()
  await expect(main.getByText('Nháp', { exact: true })).toBeVisible()
  expect(state.requests.some((r) => r.path.includes('/review'))).toBe(false)
})

test('MAIN structure uses parent-scoped phase, gift and teacher IDs', async ({ page }) => {
  const state = await installCrudFixture(page)
  await page.goto('/staff/courses')
  await page.getByRole('button', { name: 'MAIN Toán', exact: true }).click()
  await page.getByRole('tab', { name: 'Nội dung', exact: true }).click()
  await page.getByRole('button', { name: 'Đưa Nền tảng xuống', exact: true }).click()
  await expect
    .poll(() => state.requests.find((r) => r.path.endsWith('/phases/order'))?.body.ids)
    .toEqual([IDS.phase2, IDS.phase1])
  const phasesPanel = page
    .getByRole('heading', { name: 'Giai đoạn', exact: true })
    .locator('..')
    .locator('..')
  await expect(phasesPanel.locator('li h3')).toHaveText(['Luyện tập', 'Nền tảng'])
  // A course goes into the roadmap from a dialog that lists the courses sold on their own, into the phase picked
  // on its left: the first one unless another is picked.
  await page.getByRole('tab', { name: 'Khóa trong lộ trình', exact: true }).click()
  await page.getByRole('button', { name: 'Thêm khóa', exact: true }).click()
  const adding = page.getByRole('dialog', { name: 'Thêm khóa vào lộ trình' })
  await adding
    .getByRole('listitem')
    .filter({ hasText: 'SECTION Đại số' })
    .getByRole('button', { name: 'Thêm vào GĐ 1', exact: true })
    .click()
  await expect
    .poll(() => state.requests.find((r) => r.method === 'POST' && r.path.endsWith('/sections')))
    .toMatchObject({
      path: `/api/v1/admin/courses/${IDS.main}/sections`,
      body: { sectionCourseId: IDS.section, phaseId: IDS.phase2 },
    })
  await page.keyboard.press('Escape')
  await expect(adding).toBeHidden()
  await expect(page.getByRole('region', { name: 'Luyện tập', exact: true }).getByRole('heading', { name: 'SECTION Đại số', exact: true })).toBeVisible()
  // Teachers are picked from a list that can be searched; the first one added teaches as the main one.
  await page.getByRole('tab', { name: 'Giảng viên', exact: true }).click()
  await page
    .getByRole('region', { name: 'Giảng viên có thể thêm', exact: true })
    .getByRole('button', { name: 'Thêm Giáo viên QA', exact: true })
    .click()
  await expect(page.getByText('Giảng viên chính', { exact: true })).toBeVisible()
  expect(
    state.requests.find(
      (r) => r.method === 'PUT' && r.path.endsWith(`/instructors/${IDS.teacher}`)
    )!.body
  ).toMatchObject({ primaryInstructor: true, displayOrder: 0 })
})

test('category delete confirms the chosen leaf and keeps its parent', async ({ page }) => {
  const state = await installCrudFixture(page)
  await page.goto('/staff/categories')
  const rail = page.getByRole('navigation', { name: 'Môn học' })
  await rail.getByRole('button', { name: 'Mở môn con của Toán' }).click()
  await rail.getByRole('button', { name: /^Đại số/ }).click()
  await page.getByRole('button', { name: 'Xóa', exact: true }).click()
  const confirmation = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('heading', { name: 'Xóa môn học?', exact: true }) })
  await confirmation.getByRole('button', { name: 'Xóa môn học', exact: true }).click()
  await expect(confirmation).toBeHidden()
  await expect(rail.getByRole('button', { name: /^Toán/ })).toBeVisible()
  await expect(rail.getByRole('button', { name: /^Đại số/ })).toHaveCount(0)
  expect(state.requests.filter((r) => r.method === 'DELETE')).toEqual([
    { path: `/api/v1/categories/${IDS.child}`, method: 'DELETE', body: {} },
  ])
})

test('draft course delete targets the selected course only', async ({ page }) => {
  const state = await installCrudFixture(page)
  const course = state.courses.find((item) => item.id === IDS.section)!
  course.paid = true
  course.price = 690_000
  await page.goto('/staff/courses')
  const card = courseCard(page, 'SECTION Đại số')
  const footer = card.locator('footer')
  const price = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(690_000)
  await expect(card.getByText('Nháp', { exact: true })).toBeVisible()
  await expect(footer.getByText('Nháp', { exact: true })).toHaveCount(0)
  await expect(footer.getByText(price, { exact: true })).toHaveClass(/text-lg.*font-semibold/)
  await footer
    .getByRole('button', { name: 'Thao tác khác với SECTION Đại số', exact: true })
    .click()
  await page.getByRole('menuitem', { name: 'Xóa', exact: true }).click()
  const confirmation = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('heading', { name: 'Xóa khóa nháp?', exact: true }) })
  await confirmation.getByRole('button', { name: 'Xóa khóa', exact: true }).click()
  await expect(confirmation).toBeHidden()
  await expect(courseCard(page, 'MAIN Toán')).toBeVisible()
  await expect(courseCard(page, 'SECTION Đại số')).toHaveCount(0)
  expect(state.requests.filter((r) => r.method === 'DELETE')).toEqual([
    { path: `/api/v1/admin/courses/${IDS.section}`, method: 'DELETE', body: {} },
  ])
})

// A manager runs every screen of their menu in full, as staff do (src/lib/permissions.ts).
test('manager runs the subject and course screens in full on a narrow viewport', async ({
  page,
}, testInfo) => {
  const state = await installCrudFixture(page, 'MANAGER')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/manager/categories')
  // Narrow screens replace the subject rail with one select, its actions beside it.
  await expect(page.getByRole('button', { name: /Môn học/ })).toContainText('Tất cả môn')
  await expect(page.getByRole('button', { name: 'Tạo môn học', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  )
  await page.goto('/manager/courses')
  await expect(page.getByRole('button', { name: 'Tạo khóa học', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  )
  await page
    .getByRole('button', { name: 'MAIN Toán', exact: true })
    .click()
  await page.getByRole('tab', { name: 'Nội dung', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Giai đoạn', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Thêm chương', exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Giảng viên', exact: true }).click()
  await expect(
    page.getByRole('region', { name: 'Giảng viên có thể thêm', exact: true }).getByRole('button', { name: 'Thêm Giáo viên QA', exact: true })
  ).toBeVisible()
  // Looking changes nothing.
  expect(state.requests.filter((r) => r.method !== 'GET')).toHaveLength(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  )
  await page.screenshot({ path: testInfo.outputPath('manager-mobile.png'), fullPage: true })
})

async function stubCourseLabels(page: Page) {
  await page.route('**/api/v1/course-labels', (route) =>
    route.fulfill({ json: { success: true, data: [] } })
  )
}

test('SECTION content authoring uses lesson readiness and only publishes on sale', async ({ page }) => {
  test.setTimeout(90_000)
  const state = await installCrudFixture(page)
  await stubCourseLabels(page)
  const course = state.courses[1]
  Object.assign(course, {
    canSell: true,
    imageUrl: '/hocluc-favicon.svg', shortIntroduction: 'Giới thiệu', description: 'Mô tả',
    instructors: [{ id: 'teacher-link', instructorId: IDS.teacher, name: 'Giáo viên QA', primaryInstructor: true, displayOrder: 0, avatarUrl: null }],
  })
  await page.goto(`/console/staff/courses?courseId=${course.id}&tab=content`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Chương và bài học', exact: true })).toBeVisible()
  const stepper = page.getByRole('region', { name: 'Các bước đưa khóa lên bán' })
  const sell = page.getByRole('button', { name: 'Bán khóa', exact: true })
  await expect(stepper.getByRole('listitem')).toHaveCount(5)
  await expect(stepper.getByText('Xuất bản nội dung', { exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'Thêm chương', exact: true }).click()
  const chapterDialog = page.getByRole('dialog', { name: 'Thêm chương', exact: true })
  await chapterDialog.getByLabel('Tên chương', { exact: true }).fill('Chương 1')
  await chapterDialog.getByRole('button', { name: 'Lưu chương', exact: true }).click()
  await expect(chapterDialog).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Chương 1', exact: true })).toBeVisible()
  await expect(sell).toBeDisabled()
  await expect(stepper.getByRole('button', { name: /Soạn nội dung.*bước hiện tại/ })).toBeVisible()
  expect(
    state.requests.find(
      (r) => r.method === 'POST' && r.path === `/api/v1/courses/${IDS.section}/chapters`
    )!.body
  ).toMatchObject({ title: 'Chương 1', description: null })

  await page.getByRole('button', { name: 'Mở Chương 1', exact: true }).click()
  await page.getByRole('button', { name: 'Thêm bài học', exact: true }).click()
  const lessonDialog = page.getByRole('dialog', { name: 'Thêm bài học', exact: true })
  await lessonDialog.getByLabel('Tên bài học', { exact: true }).fill('Bài 1')
  await lessonDialog.getByLabel('Nội dung bài học').fill('Nội dung bài 1')
  await lessonDialog.getByRole('button', { name: 'Lưu bài học', exact: true }).click()
  await expect(lessonDialog).toBeHidden()
  await expect(page.getByText('Bài 1', { exact: true })).toBeVisible()

  const chapterId = state.chapters[0].id
  expect(
    state.requests.find(
      (r) => r.method === 'POST' && r.path === `/api/v1/chapters/${chapterId}/lessons`
    )!.body
  ).toMatchObject({ title: 'Bài 1', contentType: 'TEXT', content: 'Nội dung bài 1' })

  const lessonId = state.lessons[chapterId][0].id
  await expect(stepper.getByRole('button', { name: /Soạn nội dung.*đã xong/ })).toBeVisible()
  await expect(sell).toBeEnabled()
  await expect(page.getByRole('button', { name: /^(Xuất bản|Ẩn) (chương|bài học)|^Xuất bản nhanh/ })).toHaveCount(0)
  await expect(page.getByRole('tabpanel', { name: 'Nội dung', exact: true }).getByText('Nháp', { exact: true })).toHaveCount(0)

  const lessonStatePath = `/api/v1/chapters/${chapterId}/lessons/${lessonId}/published`
  await page.getByRole('button', { name: 'Bật xem trước Bài 1', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Tắt xem trước Bài 1', exact: true })).toBeVisible()
  expect(
    state.requests.find((r) => r.method === 'PATCH' && r.path === lessonStatePath)!.body
  ).toMatchObject({ published: false, preview: true, expectedUpdatedAt: STAMP })

  // A lesson added to a course on sale can still be published manually.
  course.status = 'PUBLISHED'
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: 'Xuất bản chương Chương 1', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Xuất bản nhanh các chương và bài học' })).toBeVisible()
  await page.getByRole('button', { name: 'Mở Chương 1', exact: true }).click()
  await page.getByRole('button', { name: 'Xuất bản bài học Bài 1', exact: true }).click()
  await expect.poll(() => state.lessons[chapterId][0].published).toBe(true)
  expect(
    state.requests.filter((r) => r.method === 'PATCH' && r.path === lessonStatePath).at(-1)!.body
  ).toMatchObject({ published: true, preview: true, expectedUpdatedAt: STAMP })
})

test('roadmap content points to linked courses when a linked course is still a draft', async ({ page }) => {
  test.setTimeout(90_000)
  const state = await installCrudFixture(page)
  await stubCourseLabels(page)
  const roadmap = state.courses[0]
  Object.assign(roadmap, {
    canSell: true,
    imageUrl: '/hocluc-favicon.svg', shortIntroduction: 'Giới thiệu', description: 'Mô tả',
    trackId: 'track', startDate: '2026-10-10', endDate: '2026-12-12',
    examSession: {
      id: 'sitting', name: 'Đợt 1', roundNo: 1, examYearId: 'year', examYear: 2026,
      examYearName: '2026', examStartDate: '2026-12-12', examEndDate: null, dateConfirmed: true,
    },
    instructors: [{ id: 'teacher-link', instructorId: IDS.teacher, name: 'Giáo viên QA', primaryInstructor: true, displayOrder: 0, avatarUrl: null }],
    sections: [{ id: 'link', sectionCourseId: IDS.section, title: 'SECTION Đại số', status: 'DRAFT', sequence: 1, phaseId: null }],
  })
  await page.goto(`/console/staff/courses?courseId=${roadmap.id}`, { waitUntil: 'domcontentloaded' })
  const contentStep = page.getByRole('button', { name: /Soạn nội dung/ })
  await expect(page.getByText(/1 khóa trong lộ trình chưa xuất bản/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Bán khóa', exact: true })).toBeDisabled()
  await contentStep.click()
  await expect(page.getByRole('tab', { name: 'Khóa trong lộ trình', exact: true })).toHaveAttribute('aria-selected', 'true')

  roadmap.sections[0].status = 'ARCHIVED'
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: 'Bán khóa', exact: true })).toBeEnabled()
  await expect(contentStep).toHaveText(/đã xong/)
})

test('staff who label the course are offered label suggestions for its lessons', async ({ page }) => {
  const state = await installCrudFixture(page)
  // Suggestions are for lessons: the course needs a chapter before they are offered.
  state.chapters.push({
    id: 'chapter-1', courseId: IDS.section, title: 'Hàm số', description: null, sequence: 1, published: true,
    sectionId: null, sectionTitle: null, updatedAt: STAMP, domainCodes: [],
  })
  const suggestionReads: string[] = []
  await page.route('**/api/v1/question-bank/me/scopes', (route) =>
    route.fulfill({ json: { success: true, data: { administrator: true, authorSubjectIds: [], reviewerSubjectIds: [] } } })
  )
  await page.route('**/api/v1/authoring/courses/*/skill-suggestions*', (route) => {
    const url = new URL(route.request().url())
    suggestionReads.push(`${route.request().method()} ${url.pathname}${url.search}`)
    return route.fulfill({ json: { success: true, data: { courseId: IDS.section, run: null, suggestions: [] } } })
  })
  await page.goto('/staff/courses')
  await page.getByRole('button', { name: 'SECTION Đại số', exact: true }).click()
  await page.getByRole('tab', { name: 'Nội dung', exact: true }).click()

  await expect(page.getByRole('button', { name: 'Gợi ý nhãn', exact: true })).toBeVisible()
  // A run started earlier is looked for, to be followed; the dev server mounts effects twice, so the same read may
  // come twice.
  await expect
    .poll(() => [...new Set(suggestionReads)])
    .toEqual([`GET /api/v1/authoring/courses/${IDS.section}/skill-suggestions?status=PENDING`])
})

test('videos open as a level under their lesson, whatever its type, and take their labels there', async ({ page }) => {
  const state = await installCrudFixture(page)
  state.chapters.push({
    id: 'chapter-1', courseId: IDS.section, title: 'Hàm số & đồ thị', description: null, sequence: 1, published: true,
    sectionId: null, sectionTitle: null, updatedAt: STAMP, domainCodes: [],
  })
  const lesson = (id: string, title: string, sequence: number): LessonAdmin => ({
    id, chapterId: 'chapter-1', title, description: null, contentType: 'TEXT', content: null, videoUrl: null,
    durationSeconds: null, sequence, published: true, preview: false, instructorContent: null, instructorNotes: null,
    updatedAt: STAMP,
  })
  state.lessons['chapter-1'] = [lesson('lesson-1', 'Đọc đồ thị hàm số', 1), lesson('lesson-2', 'Ghép hàm với đồ thị', 2)]
  const labels = (lessonId: string, videos: LessonVideoLabels[]): LessonLabelsResponse => ({
    lessonId, lessonTitle: 'Bài', chapterId: 'chapter-1', chapterTitle: 'Hàm số & đồ thị', subjectCategoryId: null,
    subjectName: null, labelSetVersion: null, chapterDomainCodes: [], microSkillCodes: [], domainCodes: [],
    patternCodes: [], prerequisiteSkillCodes: [], videos,
    skills: !skilled ? [] : [{
      code: 'MA.S19', primary: true, nameVi: 'Tiệm cận', domainCodes: [], prerequisiteSkillCode: null, inActiveSet: true,
      microSkills: [{ code: 'MA.M027', nameVi: 'Tìm tiệm cận', suggestedDrill: null }],
    }],
  })
  let skilled = false
  let video: LessonVideoLabels = { videoId: 'video-1', fileId: 'file-1', title: 'tc-2', durationSeconds: 64, sequence: 1, microSkills: [], markers: [] }
  let saved: LessonVideoLabelsRequest | undefined
  await page.route('**/api/v1/question-bank/me/scopes', (route) =>
    route.fulfill({ json: { success: true, data: { administrator: true, authorSubjectIds: [], reviewerSubjectIds: [] } } })
  )
  await page.route('**/api/v1/authoring/courses/*/skill-suggestions*', (route) =>
    route.fulfill({ json: { success: true, data: { courseId: IDS.section, run: null, suggestions: [] } } })
  )
  await page.route('**/api/v1/authoring/lessons/lesson-2/labels', (route) =>
    route.fulfill({ json: { success: true, data: labels('lesson-2', []) } })
  )
  await page.route('**/api/v1/authoring/lessons/lesson-1/**', (route) => {
    if (route.request().method() === 'PUT' && route.request().url().endsWith('/lesson-1/labels')) skilled = true
    else if (route.request().method() === 'PUT') {
      saved = route.request().postDataJSON() as LessonVideoLabelsRequest
      video = {
        ...video,
        microSkills: saved.microSkills.map((code) => ({ code, nameVi: 'Tìm tiệm cận', skillCode: 'MA.S19', inActiveSet: true })),
        markers: saved.markers.map((marker, index) => ({ ...marker, id: `marker-${index}`, time: '0:25' })),
      }
    }
    return route.fulfill({ json: { success: true, data: labels('lesson-1', [video]) } })
  })
  await page.route('**/api/v1/master-data/**', (route) =>
    route.fulfill({ json: { success: true, data: new URL(route.request().url()).pathname.endsWith('/skills') ? [{ code: 'MA.S19', nameVi: 'Tiệm cận', domainCodes: [] }] : [] } })
  )
  await page.route('**/api/v1/admin/videos/file-1/preview-url', (route) =>
    route.fulfill({ json: { success: true, data: { url: 'http://127.0.0.1:5192/api/video-fixture.mp4', expiresInSeconds: 900 } } })
  )
  const mp4 = readFileSync(new URL('./fixtures/video-thumbnail.mp4', import.meta.url))
  await page.route('**/api/video-fixture.mp4', (route) => {
    const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range ?? '')
    if (!range) return route.fulfill({ contentType: 'video/mp4', body: mp4 })
    const [start, end] = [Number(range[1]), range[2] ? Number(range[2]) : mp4.length - 1]
    return route.fulfill({
      status: 206, contentType: 'video/mp4', body: mp4.subarray(start, end + 1),
      headers: { 'content-range': `bytes ${start}-${end}/${mp4.length}` },
    })
  })
  await page.goto('/staff/courses')
  await page.getByRole('button', { name: 'SECTION Đại số', exact: true }).click()
  await page.getByRole('tab', { name: 'Nội dung', exact: true }).click()
  await page.getByRole('button', { name: 'Mở Hàm số & đồ thị', exact: true }).click()

  const videos = page.getByRole('list', { name: 'Video của Đọc đồ thị hàm số', exact: true })
  await expect(videos).toContainText('tc-2')
  await expect(page.getByRole('button', { name: /video của Ghép hàm với đồ thị/ })).toHaveCount(0)

  // The row shows a frame of the video itself, loaded once it comes into view.
  await videos.scrollIntoViewIfNeeded()
  await expect(videos.locator('video')).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('lesson-video-new.png') })

  // A video takes its micro-skills from the lesson's skills: with none, the way there leads back to the video.
  await videos.getByRole('button', { name: 'Gắn micro skill cho video tc-2', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Chọn kỹ năng cho bài', exact: true }).click()
  await dialog.getByText('Tiệm cận').first().click()
  await dialog.getByRole('button', { name: 'Lưu nhãn', exact: true }).click()

  // A marker starts at the second being watched.
  const player = dialog.getByLabel('Video tc-2', { exact: true })
  await expect.poll(() => player.evaluate((element: HTMLVideoElement) => element.readyState)).toBeGreaterThan(0)
  await player.evaluate((element: HTMLVideoElement) => { element.currentTime = 1.4 })
  await dialog.getByText('MA.M027Tìm tiệm cận').first().click()
  await dialog.getByRole('button', { name: 'Thêm mốc', exact: true }).click()
  await expect(dialog.getByLabel('Thời điểm mốc 1', { exact: true })).toHaveValue('0:01')
  await dialog.getByLabel('Micro skill mốc 1', { exact: true }).selectOption('MA.M027')
  await dialog.getByLabel('Thời điểm mốc 1', { exact: true }).fill('2:00')
  await dialog.getByRole('button', { name: 'Lưu nhãn video', exact: true }).click()
  await expect(dialog).toContainText('video chỉ dài 1:04')
  await dialog.getByLabel('Thời điểm mốc 1', { exact: true }).fill('0:25')
  await page.screenshot({ path: test.info().outputPath('video-labels.png') })
  await dialog.getByRole('button', { name: 'Lưu nhãn video', exact: true }).click()
  await expect(dialog).toContainText('Đã lưu nhãn video')
  expect(saved).toEqual({ microSkills: ['MA.M027'], markers: [{ second: 25, title: 'Tìm tiệm cận', microSkillCode: 'MA.M027' }] })

  await dialog.getByRole('button', { name: 'Đóng', exact: true }).last().click({ timeout: 5000 })
  await expect(videos.getByRole('list', { name: 'Mốc thời gian của tc-2', exact: true })).toContainText('00:25')
  await page.screenshot({ path: test.info().outputPath('lesson-videos.png') })

  // The lesson's own form labels its videos too, on top of the form and without losing what was typed in it.
  await page.route('**/api/v1/lessons/lesson-1/videos', (route) =>
    route.fulfill({ json: { success: true, data: [{ id: 'video-1', lessonId: 'lesson-1', title: 'tc-2', videoUrl: null, fileId: 'file-1', fileName: 'tc-2.mp4', durationSeconds: 64, sequence: 1, createdAt: STAMP }] } })
  )
  await page.getByRole('button', { name: 'Sửa bài học Đọc đồ thị hàm số', exact: true }).click()
  const form = page.getByRole('dialog', { name: 'Sửa bài học', exact: true })
  await form.getByLabel('Tên bài học').fill('Đọc đồ thị')
  // So are the lesson's skills, shown by name with the main one marked.
  await expect(form.getByText('MA.S19 · Tiệm cận (chính)', { exact: true })).toBeVisible()
  await form.getByRole('button', { name: 'Sửa kỹ năng', exact: true }).click()
  const skills = page.getByRole('dialog', { name: 'Nhãn bài học', exact: true })
  await skills.getByRole('button', { name: 'Lưu nhãn', exact: true }).click()
  await expect(skills).toBeHidden()
  await expect(form.getByLabel('Tên bài học')).toHaveValue('Đọc đồ thị')
  await page.screenshot({ path: test.info().outputPath('lesson-form.png') })
  await form.getByRole('button', { name: 'Gắn micro skill cho video tc-2', exact: true }).click()
  const over = page.getByRole('dialog', { name: 'Micro skill và mốc thời gian của video', exact: true })
  await expect(over.getByLabel('Thời điểm mốc 1', { exact: true })).toHaveValue('0:25')
  await over.getByRole('button', { name: 'Đóng', exact: true }).last().click()
  await expect(over).toBeHidden()
  await expect(form.getByLabel('Tên bài học')).toHaveValue('Đọc đồ thị')
  await form.getByRole('button', { name: 'Hủy', exact: true }).click()

  await page.getByRole('button', { name: 'Thu gọn video của Đọc đồ thị hàm số', exact: true }).click()
  await expect(videos).toBeHidden()
})

test('staff closes an unpaid order from its detail', async ({ page }) => {
  const state = await installCrudFixture(page)
  await page.goto('/staff/orders')
  // The date filter grows to both dates; the second one never runs under the calendar button.
  const endYear = page.locator('[data-type="year"]').last()
  const calendar = page.locator('[role="group"]', { has: endYear }).last().getByRole('button')
  const [year, button] = [await endYear.boundingBox(), await calendar.boundingBox()]
  expect(year!.x + year!.width).toBeLessThanOrEqual(button!.x)
  await page.screenshot({ path: test.info().outputPath('order-date-filter.png'), clip: { x: button!.x - 320, y: button!.y - 8, width: 360, height: button!.height + 16 } })
  await page
    .getByRole('row', { name: /HL20261010001/ })
    .getByRole('button', { name: 'Chi tiết', exact: true })
    .click()
  const confirmation = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('heading', { name: 'Hủy đơn hàng?', exact: true }) })
  await page.getByRole('button', { name: 'Hủy đơn', exact: true }).click()
  await confirmation.getByRole('button', { name: 'Hủy đơn', exact: true }).click()
  await expect(confirmation).toBeHidden()
  await expect(page.getByText('Đã hủy', { exact: true })).toBeVisible()
  expect(
    state.requests.filter(
      (r) => r.method === 'POST' && r.path === `/api/v1/admin/orders/${IDS.orderPending}/cancel`
    )
  ).toHaveLength(1)
  expect(state.orders.find((o) => o.id === IDS.orderPending)!.status).toBe('CANCELLED')
})

test('administrator confirms a payment by hand with a reason and no double settlement', async ({
  page,
}) => {
  const state = await installCrudFixture(page, 'ADMINISTRATOR')
  await page.goto('/admin/orders')
  await page
    .getByRole('row', { name: /HL20261010001/ })
    .getByRole('button', { name: 'Chi tiết', exact: true })
    .click()
  const paymentsBefore = state.orders.find((o) => o.id === IDS.orderPending)!.payments.length
  await page.getByRole('button', { name: 'Xác nhận thanh toán', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Xác nhận thanh toán thủ công', exact: true })
  await dialog.getByLabel('Lý do xác nhận').fill('Khách quen chuyển khoản')
  await dialog.getByLabel('Số tiền thực nhận (VND)').fill('1800000')
  await dialog.getByRole('button', { name: 'Xác nhận thanh toán', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Đã thanh toán', { exact: true })).toBeVisible()
  await expect(page.getByText('Khách quen chuyển khoản', { exact: true }).first()).toBeVisible()
  expect(
    state.requests.find((r) => r.method === 'POST' && r.path.endsWith('/confirm-payment'))!.body
  ).toMatchObject({ reason: 'Khách quen chuyển khoản', receivedAmount: 1800000 })
  const order = state.orders.find((o) => o.id === IDS.orderPending)!
  expect(order.payments).toHaveLength(paymentsBefore + 1)
  expect(order.payments.at(-1)).toMatchObject({ provider: 'MANUAL', status: 'SUCCESS', manual: true })
  // The settlement path is one call: no second confirm was issued.
  expect(state.requests.filter((r) => r.method === 'POST' && r.path.endsWith('/confirm-payment'))).toHaveLength(1)
})

// Confirming a payment by hand is for an administrator or a manager; staff may only cancel the order.
test('staff may cancel an unpaid order but not confirm its payment', async ({ page }) => {
  const staffState = await installCrudFixture(page, 'STAFF')
  await page.goto('/staff/orders')
  await page
    .getByRole('row', { name: /HL20261010001/ })
    .getByRole('button', { name: 'Chi tiết', exact: true })
    .click()
  await expect(page.getByRole('button', { name: 'Xác nhận thanh toán', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Hủy đơn', exact: true })).toHaveCount(1)
  expect(staffState.requests.filter((r) => r.method !== 'GET')).toHaveLength(0)
})

test('manager runs orders and enrollments with the same actions as staff', async ({ page }) => {
  const state = await installCrudFixture(page, 'MANAGER')
  await page.goto('/manager/orders')
  await expect(page.getByRole('row', { name: /HL20261010001/ })).toBeVisible()
  await page
    .getByRole('row', { name: /HL20261010001/ })
    .getByRole('button', { name: 'Chi tiết', exact: true })
    .click()
  await expect(page.getByRole('button', { name: 'Hủy đơn', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Xác nhận thanh toán', exact: true })).toBeVisible()
  await page.goto('/manager/enrollments')
  await expect(page.getByRole('row', { name: /SECTION Đại số/ })).toBeVisible()
  const managerMain = page.getByRole('main')
  await expect(managerMain.getByRole('button', { name: 'Ghi danh', exact: true })).toBeVisible()
  const row = page.getByRole('row', { name: /SECTION Đại số/ })
  await expect(row.getByRole('button', { name: 'Trạng thái', exact: true })).toBeVisible()
  await expect(row.getByRole('button', { name: 'Hạn dùng', exact: true })).toBeVisible()
  // Looking changes nothing.
  expect(state.requests.filter((r) => r.method !== 'GET')).toHaveLength(0)
})

test('staff enrolls a student by hand with the course access window', async ({ page }) => {
  const state = await installCrudFixture(page)
  await page.goto('/staff/enrollments')
  await page.getByRole('main').getByRole('button', { name: 'Ghi danh', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Ghi danh thủ công', exact: true })
  await selectOption(dialog, page, 'Học viên', 'Học viên QA')
  await selectOption(dialog, page, 'Khóa học', 'MAIN Toán · Lộ trình theo đợt thi')
  await dialog.getByRole('button', { name: 'Ghi danh', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('row', { name: /MAIN Toán/ })).toBeVisible()
  expect(
    state.requests.find((r) => r.method === 'POST' && r.path === '/api/v1/admin/enrollments')!.body
  ).toMatchObject({ studentId: IDS.student, courseId: IDS.main })
})

test('duplicate enrollment is refused and keeps the dialog without a blind retry', async ({
  page,
}) => {
  const state = await installCrudFixture(page)
  await page.goto('/staff/enrollments')
  await page.getByRole('main').getByRole('button', { name: 'Ghi danh', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Ghi danh thủ công', exact: true })
  await selectOption(dialog, page, 'Học viên', 'Học viên QA')
  await selectOption(dialog, page, 'Khóa học', 'SECTION Đại số · Khóa lẻ')
  await dialog.getByRole('button', { name: 'Ghi danh', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText(/đã có ghi danh/i)
  await expect(dialog).toBeVisible()
  expect(state.requests.filter((r) => r.method === 'POST')).toHaveLength(1)
})

test('staff suspends an enrollment and rewrites its expiry', async ({ page }) => {
  const state = await installCrudFixture(page)
  await page.goto('/staff/enrollments')
  const row = page.getByRole('row', { name: /SECTION Đại số/ })
  await row.getByRole('button', { name: 'Trạng thái', exact: true }).click()
  const statusDialog = page.getByRole('dialog', { name: 'Đổi trạng thái ghi danh', exact: true })
  await selectOption(statusDialog, page, 'Trạng thái', 'Tạm dừng')
  await statusDialog.getByRole('button', { name: 'Lưu trạng thái', exact: true }).click()
  await expect(statusDialog).toBeHidden()
  await expect(page.getByRole('table').getByText('Tạm dừng', { exact: true })).toBeVisible()
  expect(
    state.requests.find((r) => r.method === 'PATCH' && r.path.endsWith('/status'))!.body
  ).toMatchObject({ status: 'SUSPENDED' })

  await page
    .getByRole('row', { name: /SECTION Đại số/ })
    .getByRole('button', { name: 'Hạn dùng', exact: true })
    .click()
  const expiryDialog = page.getByRole('dialog', { name: 'Sửa hạn truy cập', exact: true })
  const expiryDate = expiryDialog.getByRole('group', { name: 'Hết hạn ngày' })
  await expiryDate.getByRole('spinbutton').nth(0).fill('15')
  await expiryDate.getByRole('spinbutton').nth(1).fill('01')
  await expiryDate.getByRole('spinbutton').nth(2).fill('2027')
  await expiryDialog.getByRole('button', { name: 'Lưu hạn dùng', exact: true }).click()
  await expect(expiryDialog).toBeHidden()
  expect(
    state.requests.find((r) => r.method === 'PATCH' && r.path.endsWith('/expiry'))!.body
  ).toMatchObject({ expiresAt: '2027-01-15T23:59:59+07:00' })
})

test('administrator edits an account identity and a changed email resets verification', async ({
  page,
}) => {
  const state = await installCrudFixture(page, 'ADMINISTRATOR')
  await page.goto('/admin/users')
  await page.getByRole('row', { name: /Giáo viên QA/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Chi tiết tài khoản', exact: true })
  // Technical rows live on their own tab, and the form only opens on demand.
  await expect(dialog.getByRole('tab', { name: 'Tổng quan', exact: true })).toHaveAttribute(
    'aria-selected',
    'true'
  )
  await expect(dialog.getByRole('button', { name: 'Thông tin hệ thống', exact: true })).toHaveCount(0)
  await expect(dialog.getByLabel('Họ', { exact: true })).toHaveCount(0)
  await dialog.getByRole('tab', { name: 'Hệ thống', exact: true }).click()
  await expect(
    dialog.getByRole('button', { name: 'Thông tin hệ thống', exact: true })
  ).toHaveAttribute('aria-expanded', 'false')
  await dialog.getByRole('tab', { name: 'Tổng quan', exact: true }).click()
  await dialog.getByRole('button', { name: 'Sửa thông tin', exact: true }).click()
  await dialog.getByLabel('Họ', { exact: true }).fill('Nguyễn')
  await dialog.getByLabel('Tên', { exact: true }).fill('An')
  await dialog.getByLabel('Email', { exact: true }).fill('an.nguyen@example.invalid')
  await dialog.getByRole('button', { name: 'Lưu thông tin', exact: true }).click()
  await expect(dialog.getByRole('heading', { name: 'Nguyễn An', exact: true })).toBeVisible()
  await expect(page.getByText('Đã lưu thông tin tài khoản.')).toBeVisible()
  expect(
    state.requests.find((r) => r.method === 'PUT' && r.path === `/api/v1/users/${IDS.teacher}`)!.body
  ).toMatchObject({
    firstName: 'Nguyễn',
    lastName: 'An',
    email: 'an.nguyen@example.invalid',
  })
  expect(state.users[IDS.teacher].emailVerified).toBe(false)
})

test('the administrator opens, cancels, and saves the role editor from the badge', async ({ page }) => {
  const state = await installCrudFixture(page, 'ADMINISTRATOR')
  await page.goto('/admin/users')
  await page.getByRole('row', { name: /Giáo viên QA/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Chi tiết tài khoản', exact: true })
  const edit = dialog.getByRole('button', { name: 'Đổi vai trò', exact: true })
  const select = dialog.getByRole('button', { name: /Vai trò$/ })
  const roleWrites = () => state.requests.filter((request) => request.method === 'PATCH' && request.path.endsWith('/role'))

  await expect(dialog.locator('aside').getByText('Giáo viên', { exact: true })).toBeVisible()
  await expect(select).toHaveCount(0)
  await edit.click()
  await selectOption(dialog, page, 'Vai trò$', 'Nhân viên')
  await dialog.getByRole('button', { name: 'Hủy', exact: true }).click()
  await expect(dialog.locator('aside').getByText('Giáo viên', { exact: true })).toBeVisible()
  await expect(select).toHaveCount(0)
  expect(roleWrites()).toEqual([])

  await edit.click()
  await selectOption(dialog, page, 'Vai trò$', 'Nhân viên')
  await dialog.getByRole('button', { name: 'Lưu vai trò', exact: true }).click()
  await expect(select).toHaveCount(0)
  await expect(dialog.locator('aside').getByText('Nhân viên', { exact: true })).toBeVisible()
  expect(roleWrites()).toMatchObject([{ body: { role: 'STAFF' } }])
})

test('the signed-in administrator cannot change the status of or delete their own account', async ({ page }) => {
  await installCrudFixture(page, 'ADMINISTRATOR')
  // The fixture signs in as the account this list shows.
  await page.goto('/admin/users')
  await page.getByRole('row', { name: /Giáo viên QA/ }).getByRole('button', { name: /^Thao tác với/ }).click()
  await expect(page.getByRole('menuitem')).toHaveText(['Xem chi tiết'])

  await page.goto('/admin/learners')
  await page.getByRole('row', { name: /Học viên/ }).getByRole('button', { name: /^Thao tác với/ }).click()
  await expect(page.getByRole('menuitem', { name: 'Xóa tài khoản', exact: true })).toBeVisible()
})

test('staff sees account details without the administrator editor', async ({ page }) => {
  await installCrudFixture(page)
  await page.goto('/staff/users')
  await page.getByRole('row', { name: /Giáo viên QA/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Chi tiết tài khoản', exact: true })
  await expect(dialog.getByRole('button', { name: 'Sửa thông tin', exact: true })).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: 'Lưu thông tin', exact: true })).toHaveCount(0)
  await expect(dialog.locator('aside').getByText('Giáo viên', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Đổi vai trò', exact: true })).toHaveCount(0)
})
