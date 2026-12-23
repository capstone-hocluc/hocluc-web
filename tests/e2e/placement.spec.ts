import { test, expect, type Page } from '@playwright/test'
import { closeEditorSettings, installQuizFixture, openEditorSettings, publishEditor, QUIZ_IDS, quizSheet, quizToken, saveEditor, sheetSaves,
  waitForEditor, writeSheetQuestion } from './quiz-permissions-fixture'
import type { TeacherQuizRecord } from '../../src/services/teacherQuizService'

const createdId = '50000000-0000-0000-0000-000000000004'
const questionRail = (page: Page) => page.getByRole('navigation', { name: 'Danh sách câu hỏi' })
const examRow = (page: Page, title: string) => page.getByRole('row').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
const freeExamButton = (page: Page, title: string) => page.getByRole('list', { name: 'Đề thi miễn phí' }).getByRole('listitem')
  .filter({ has: page.getByRole('heading', { name: title, exact: true }) }).getByRole('button', { name: /^Xem đề/ })

// Guest login, registration and selected-paper coverage lives in free-exams.spec.ts.
test('Staff can browse free papers but cannot enter a Student sitting', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  state.quizzes[0] = seedPlacement(state.quizzes[0], createdId, 'Đề miễn phí QA', '2026-10-20T00:00:00Z')
  await page.goto('/free-exams')
  await expect(page.getByRole('heading', { name: 'Đề miễn phí QA', exact: true })).toBeVisible()
  await freeExamButton(page, 'Đề miễn phí QA').click()
  await expect(page.getByRole('heading', { name: 'Trang này dành cho học viên', exact: true })).toBeVisible()
  expect(state.requests.some(request => request.path.startsWith('/api/v1/assessments/'))).toBe(false)
})

// Mock exams and placement tests share the Đề thi tab: the kind is picked when an exam is made.
for (const [role, area] of [['STAFF', 'staff'], ['MANAGER', 'manager'], ['ADMINISTRATOR', 'admin']] as const) {
  test(`${role}: quiz tabs share one sidebar entry, both exam kinds share one tab, and filters are kept`, async ({ page }, testInfo) => {
    test.setTimeout(60_000)
    const state = await installQuizFixture(page, role)
    await page.setViewportSize({ width: 1440, height: 950 })
    await page.goto(`/console/${area}/quizzes`)
    await expect(page.getByRole('button', { name: 'Bài kiểm tra', exact: true }).and(page.locator('[aria-current="page"]'))).toHaveCount(1)
    for (const entry of ['Bài thi thử', 'Đánh giá đầu vào', 'Bài làm học viên']) {
      await expect(page.getByRole('button', { name: entry, exact: true })).toHaveCount(0)
    }
    await expect(page.getByRole('tablist', { name: 'Loại bài kiểm tra' }).getByRole('tab'))
      .toHaveText(['Bài học / chương', 'Đề thi', 'Bài làm học viên'])
    await page.getByRole('searchbox', { name: 'Tìm bài kiểm tra, khóa học hoặc bài học...' }).fill('không có kết quả QA')
    await page.getByRole('tab', { name: 'Đề thi', exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`/console/${area}/mock-exams$`))
    await expect(page.getByRole('heading', { name: 'Bài kiểm tra', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Tạo đề', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Bài kiểm tra', exact: true })).toHaveAttribute('aria-current', 'page')
    await page.screenshot({ path: testInfo.outputPath('assessment-tabs-desktop.png'), fullPage: true })
    await page.setViewportSize({ width: 390, height: 900 })
    await page.getByRole('searchbox', { name: 'Tìm đề thi hoặc khóa học...' }).fill('đầu vào QA')
    await page.getByRole('button', { name: /Lọc trạng thái$/ }).click()
    await page.getByRole('option', { name: 'Bản nháp', exact: true }).click()
    // the filter list is still fading out right after a choice; open the dialog once it has gone, as a person would
    await expect(page.locator('[data-hocluc-select-menu]')).toHaveCount(0)
    await page.getByRole('button', { name: 'Tạo đề', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Tạo đề' })).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Hủy', exact: true }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('searchbox', { name: 'Tìm đề thi hoặc khóa học...' })).toHaveValue('đầu vào QA')
    await expect(page.getByRole('button', { name: /Lọc trạng thái$/ })).toContainText('Bản nháp')
    await page.reload()
    await expect(page.getByRole('tab', { name: 'Đề thi', exact: true })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('button', { name: /Lọc trạng thái$/ })).toContainText('Bản nháp')
    // The placement tests' old address opens the same tab.
    await page.goto(`/console/${area}/placements`)
    await expect(page.getByRole('tab', { name: 'Đề thi', exact: true })).toHaveAttribute('aria-selected', 'true')
    await page.getByRole('tab', { name: 'Bài học / chương', exact: true }).click()
    await expect(page.getByRole('searchbox', { name: 'Tìm bài kiểm tra, khóa học hoặc bài học...' })).toHaveValue('không có kết quả QA')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    expect(await page.getByRole('tablist', { name: 'Loại bài kiểm tra' }).evaluate(list => {
      const bounds = list.getBoundingClientRect()
      return Array.from(list.querySelectorAll('[role="tab"]')).every(tab => {
        const rect = tab.getBoundingClientRect()
        return rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1
      })
    })).toBe(true)
    await page.screenshot({ path: testInfo.outputPath('assessment-tabs-mobile.png'), fullPage: true })
    expect(state.requests.filter(request => request.method !== 'GET')).toEqual([])
    expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
  })
}

function seedPlacement(base: TeacherQuizRecord, id: string, title: string, createdAt: string): TeacherQuizRecord {
  return { ...base, id, title, type: 'PLACEMENT', courseId: null, courseTitle: null, chapterId: null, chapterTitle: null,
    lessonId: null, lessonTitle: null, passingPercentage: null, status: 'PUBLISHED', createdAt }
}

/** Tạo đề with the placement kind picked: a placement test may name a main course but needs none. */
async function openPlacementCreate(page: Page, area: string) {
  await page.goto(`/console/${area}/mock-exams/new`)
  const dialog = page.getByRole('dialog', { name: 'Tạo đề' })
  await expect(dialog).toBeVisible()
  await dialog.getByText('Đánh giá đầu vào', { exact: true }).click()
  await expect(dialog.getByText('Khóa học chính (không bắt buộc)', { exact: true })).toBeVisible()
  return dialog
}

async function createPlacement(page: Page, area: string) {
  const dialog = await openPlacementCreate(page, area)
  await dialog.getByLabel('Tên đề', { exact: true }).fill('Đầu vào QA')
  await dialog.getByLabel('Mô tả', { exact: true }).fill('Đánh giá năng lực trước khi học')
  await dialog.getByRole('button', { name: 'Tạo và soạn câu hỏi', exact: true }).click()
  await waitForEditor(page)
  // A new paper is written on its sheet, which starts with an empty "Câu 1.".
  await writeSheetQuestion(page, '2 + 2 bằng bao nhiêu?', ['4', '5', '6', '7'], 0)
  await publishEditor(page)
  // back on the list, where the paper is published
  await expect(examRow(page, 'Đầu vào QA').getByText('Đã xuất bản', { exact: true })).toBeVisible()
}

for (const [role, area] of [['STAFF','staff'], ['MANAGER','manager'], ['ADMINISTRATOR','admin']] as const) {
  test(`${role}: create standalone placement, publish, copy and delete draft`, async ({ page }) => {
    test.setTimeout(60_000)
    const state = await installQuizFixture(page, role)
    // the label view of the new paper: the AI has looked at its one question and could not place it
    await page.route(`**/api/v1/teacher/quizzes/${createdId}/labels`, route => route.fulfill({ json: { success: true, data: {
      labels: [], patterns: [], progress: null, status: 'DONE',
      areas: { choices: [{ id: 'area-toan', name: 'Toán học' }], questions: state.questions.map(item =>
        ({ questionId: item.id, areaId: null, areaName: null, source: 'AUTO', checked: true })) } } } }))
    await createPlacement(page, area)
    const created = state.requests.find(r => r.method === 'POST' && r.path === '/api/v1/teacher/quizzes')!.body
    expect(created).toMatchObject({ type: 'PLACEMENT', title: 'Đầu vào QA', description: 'Đánh giá năng lực trước khi học' })
    for (const key of ['courseId','chapterId','lessonId','practiceAllowed','availableFrom','availableUntil','passingPercentage']) expect(created).not.toHaveProperty(key)
    // The sheet's save creates the question it reads, its options in order and the first marked right.
    expect(sheetSaves(state, createdId).flatMap(save => save.body.questions as Array<Record<string, unknown>>).filter(item => item.key)).toMatchObject([{
      key: expect.stringMatching(/^new-/), question: { questionText: '2 + 2 bằng bao nhiêu?', questionType: 'SINGLE_CHOICE',
        options: [{ text: '4', correct: true }, { text: '5', correct: false }, { text: '6', correct: false }, { text: '7', correct: false }] } }])
    // The area of a placement question comes from the AI or a person, never from the sheet: the sheet stores none.
    expect(state.questions.map(item => item.categoryId)).toEqual([null])
    const row = examRow(page, 'Đầu vào QA')
    // Read on the list, the paper names the area the label view gives: the AI could not place its question.
    await row.getByRole('button', { name: 'Mở đề', exact: true }).click()
    await expect(page.getByRole('list', { name: 'Lĩnh vực của từng câu' })
      .getByRole('button', { name: 'Lĩnh vực của câu 1: Chưa rõ lĩnh vực' })).toBeVisible()
    // A placement test never shows its answers, so its page has no setting for them.
    await expect(page.getByRole('button', { name: 'Tạo bản nháp sửa', exact: true })).toBeVisible()
    await expect(page.getByRole('checkbox', { name: 'Cho phép xem đáp án sau khi nộp' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Quay lại danh sách' }).click()
    await expect(row.getByText('Đánh giá đầu vào', { exact: true })).toBeVisible()
    await row.getByRole('button', { name: 'Sao chép thành bản nháp' }).click()
    const copy = examRow(page, 'Đầu vào QA bản sao')
    await copy.getByRole('button', { name: 'Xóa đề', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: /Xóa/ }).click()
    await expect(copy).toHaveCount(0)
    expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
  })
}

test('Staff publication appears in the free catalog and starts the selected paper', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  await createPlacement(page, 'staff')
  state.sessionToken = quizToken('STUDENT')
  await page.goto('/free-exams')
  await expect(page.getByRole('heading', { name: 'Đầu vào QA', exact: true })).toBeVisible()
  await freeExamButton(page, 'Đầu vào QA').click()
  await page.getByRole('button', { name: 'Bắt đầu làm bài', exact: true }).click()
  await expect(page).toHaveURL('/student/assessments/quizzes/' + createdId + '/attempts/' + QUIZ_IDS.attempt)
  expect(state.activeStudentQuizId).toBe(createdId)
  expect(state.requests.some(request => request.path === '/api/v1/assessments/placement')).toBe(false)
})

for (const [role, area, heading] of [
  ['TEACHER', 'teacher', 'Không tìm thấy trang'],
  ['MENTOR', 'mentor', '403 · Không có quyền truy cập'],
] as const) {
  test(`${role}: placement menu is hidden and direct URLs show the console error`, async ({ page }) => {
    const state = await installQuizFixture(page, role)
    for (const suffix of ['', '/new', `/${createdId}/edit`]) {
      await page.goto(`/console/${area}/placements${suffix}`)
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Đánh giá đầu vào', exact: true })).toHaveCount(0)
    }
    // The console's own document check is the only teacher call it may make.
    expect(state.requests.some(r => r.path.startsWith('/api/v1/teacher/') && r.path !== '/api/v1/teacher/documents')).toBe(false)
  })
}

test('Student without published placement sees an empty state', async ({ page }) => {
  await installQuizFixture(page, 'STUDENT')
  await page.goto('/student/assessments/placement')
  await expect(page.getByText('Chưa có đề thi miễn phí', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Bắt đầu làm bài', exact: true })).toHaveCount(0)
})

test('placement create 409 keeps the draft and does not retry or publish', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  const dialog = await openPlacementCreate(page, 'staff')
  await dialog.getByLabel('Tên đề', { exact: true }).fill('Giữ bản nháp')
  state.denyNextWrite = true
  state.denyWriteStatus = 409; state.denyWriteMessage = 'Thao tác này vướng dữ liệu đang được dùng hoặc vừa được thay đổi. Tải lại trang rồi thử lại.'
  await dialog.getByRole('button', { name: 'Tạo và soạn câu hỏi', exact: true }).click()
  await expect(dialog.getByText(state.denyWriteMessage, { exact: true })).toBeVisible()
  await expect(dialog.getByLabel('Tên đề', { exact: true })).toHaveValue('Giữ bản nháp')
  expect(state.requests.filter(r => r.method === 'POST' && r.path === '/api/v1/teacher/quizzes')).toHaveLength(1)
  expect(state.requests.some(r => r.path.endsWith('/publish'))).toBe(false)
})

test('hiding one published placement test keeps the others published', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  state.quizzes.push(seedPlacement(state.quizzes[0], createdId, 'Bài cũ', '2026-10-18T00:00:00Z'),
    seedPlacement(state.quizzes[0], '50000000-0000-0000-0000-000000000009', 'Bài mới', '2026-10-20T00:00:00Z'))
  await page.goto('/console/staff/mock-exams')
  await expect(examRow(page, 'Bài mới').getByText('Đã xuất bản', { exact: true })).toBeVisible()
  // the exam tab lists exams only, never a lesson quiz
  await expect(page.getByRole('heading', { name: 'Quiz được giao', exact: true })).toHaveCount(0)
  await examRow(page, 'Bài mới').getByRole('button', { name: 'Ẩn đề', exact: true }).click()
  await expect(examRow(page, 'Bài mới').getByText('Bản nháp', { exact: true })).toBeVisible()
  await expect(examRow(page, 'Bài cũ').getByText('Đã xuất bản', { exact: true })).toBeVisible()
  expect(state.unmatched).toEqual([])
})

test('existing placement with attempts only saves mutable metadata and keeps questions locked', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  state.quizzes.push({ ...seedPlacement(state.quizzes[0], createdId, 'Bài đã có lượt', '2026-10-20T00:00:00Z'), status: 'DRAFT', attemptCount: 1 })
  await page.goto(`/console/staff/mock-exams/${createdId}/edit`)
  await openEditorSettings(page)
  await expect(page.getByLabel('Thời gian làm bài (phút)', { exact: true })).toBeDisabled()
  await closeEditorSettings(page)
  await expect(questionRail(page).getByRole('button', { name: 'Thêm câu hỏi', exact: true })).toHaveCount(0)
  await questionRail(page).getByRole('button', { name: /^Câu 1(,|$)/ }).click()
  await expect(page.getByRole('textbox', { name: 'Nội dung câu hỏi', exact: true })).toHaveCount(0)
  await openEditorSettings(page)
  await page.getByLabel('Tên đề', { exact: true }).fill('Đổi tên')
  await page.getByLabel('Mô tả', { exact: true }).fill('Mô tả mới')
  await closeEditorSettings(page)
  await saveEditor(page)
  await expect(page.getByRole('heading', { name: 'Đổi tên', exact: true })).toBeVisible()
  const writes = state.requests.filter(r => r.method !== 'GET')
  expect(writes).toHaveLength(1)
  expect(writes[0].body).toEqual({ title: 'Đổi tên', description: 'Mô tả mới' })
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

// Both exam kinds open in the one exam editor, also on the placement tests' old address; a lesson quiz does not.
test('the exam editor opens a mock exam on the old placement address and refuses a lesson quiz', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  await page.goto(`/console/staff/placements/${QUIZ_IDS.exam}/edit`)
  await waitForEditor(page)
  // A draft never written as a sheet is written as one when it first opens, and only then.
  await expect.poll(() => sheetSaves(state, QUIZ_IDS.exam).length).toBe(1)
  await page.goto(`/console/staff/mock-exams/${QUIZ_IDS.quiz}/edit`)
  await expect(page.getByText('Bài kiểm tra không thuộc loại đang mở.', { exact: false })).toBeVisible()
  await expect(page.getByRole('menubar')).toHaveCount(0)
  expect(state.requests.filter(r => r.method !== 'GET').map(r => `${r.method} ${r.path}`)).toEqual([`PUT /api/v1/teacher/quizzes/${QUIZ_IDS.exam}/sheet`])
})

test('placement editor fits mobile and hides the fixed question type', async ({ page }, testInfo) => {
  const state = await installQuizFixture(page, 'STAFF')
  await page.setViewportSize({ width: 390, height: 950 })
  const dialog = await openPlacementCreate(page, 'staff')
  await dialog.getByLabel('Tên đề', { exact: true }).fill('Đầu vào di động')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('placement-create-dialog-mobile.png') })
  await dialog.getByRole('button', { name: 'Tạo và soạn câu hỏi', exact: true }).click()
  // The paper is written on its sheet on a phone too; a placement question is a choice question, so no type is asked.
  await expect(quizSheet(page)).toBeVisible()
  await writeSheetQuestion(page, '3 + 4 bằng bao nhiêu?', ['7', '8', '9', '10'], 0)
  await expect(page.getByRole('button', { name: /Loại câu hỏi$/ })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('placement-mobile.png'), fullPage: true })
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})
