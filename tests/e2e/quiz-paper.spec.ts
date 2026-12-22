import { expect, test, type Page } from '@playwright/test'
import { closeEditorSettings, editorMenuItem, installQuizFixture, openEditorSettings, QUIZ_IDS, sheetQuestionLines, sheetSaves, waitForEditor } from './quiz-permissions-fixture'
import type { QuizSheetSave } from '../../src/services/teacherQuizService'

const option = (id: string, label: string, text: string, correct = false) => ({ id, label, sequence: label.charCodeAt(0) - 64, text, correct })
const question = (id: string, sequence: number, text: string, options: ReturnType<typeof option>[], extra: Record<string, unknown> = {}) => ({
  id, sequence, sectionId: 'section-1', groupId: null, questionText: text, questionType: 'SINGLE_CHOICE', categoryId: null,
  categoryName: null, explanation: null, imageUrl: null, sourcePage: null, marks: 1, marksFixed: false, needsReview: false,
  reviewNote: null, correctLabels: 'A', options, ...extra,
})

test('a quiz is read on the A4 sheets of the exam workspace or as a dense list, answers beside the questions', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  await page.route(`**/api/v1/teacher/quizzes/${QUIZ_IDS.quiz}`, async route => {
    if (route.request().method() !== 'GET') return route.fallback()
    return route.fulfill({
      json: {
        success: true, status: 200,
        data: {
          quiz: { ...state.quizzes[0], durationMinutes: 150 },
          sections: [{ id: 'section-1', parentId: null, title: 'Phần 2. Toán học', sequence: 1, categoryId: null, categoryName: null,
            suggestedMinutes: null, questionCount: 2, firstQuestion: 1, lastQuestion: 2, children: [] }],
          groups: [{ id: 'group-1', sectionId: 'section-1', instruction: null, passage: 'Một trường học có 40 học sinh.', imageUrl: null,
            sourcePage: null, sequence: 1, firstQuestion: 2, lastQuestion: 2, questionIds: ['q-2'] }],
          questions: [
            question('q-1', 1, 'Giải phương trình $x^2 = 4$ với $x > 0$.', [option('o1', 'A', '$2$', true), option('o2', 'B', '$-2$'), option('o3', 'C', '$\\pm 2$'), option('o4', 'D', '$4$')],
              { explanation: 'Vì $2^2 = 4$ và $2 > 0$.' }),
            question('q-2', 2, 'Phát biểu nào sau đây đúng?', [
              option('o5', 'A', 'Số học sinh nam nhiều hơn số học sinh nữ trong lớp học này', true),
              option('o6', 'B', 'Số học sinh nữ nhiều hơn số học sinh nam trong lớp học này'),
              option('o7', 'C', 'Số học sinh nam bằng số học sinh nữ trong toàn bộ lớp học'),
              option('o8', 'D', 'Không đủ dữ kiện để kết luận về số học sinh của lớp học'),
            ], { groupId: 'group-1', needsReview: true, reviewNote: 'Kiểm tra lại số liệu' }),
          ],
        },
      },
    })
  })
  await page.goto('/console/staff/quizzes')
  const viewQuiz = page.getByRole('row', { name: /Quiz được giao/ }).getByRole('button', { name: 'Xem nội dung', exact: true })
  await viewQuiz.click()

  // The sheets come first: the title, time, part, shared passage and numbered questions as the assistant lays them out.
  await expect(page.getByRole('tab', { name: 'Giấy A4', exact: true })).toHaveAttribute('aria-selected', 'true')
  const sheet = page.getByLabel('Đề Quiz được giao (chỉ đọc)')
  await expect(sheet.getByRole('heading', { name: 'QUIZ ĐƯỢC GIAO' })).toBeVisible()
  // Read here, never typed on.
  await expect(sheet).toHaveAttribute('contenteditable', 'false')
  await expect(sheet.getByText('Thời gian làm bài: 150 phút')).toBeVisible()
  await expect(sheet.getByRole('heading', { name: 'PHẦN 2. TOÁN HỌC' })).toBeVisible()
  await expect(sheet.getByText('Dựa vào thông tin dưới đây để trả lời câu 2')).toBeVisible()
  await expect(sheet.getByText('Một trường học có 40 học sinh.')).toBeVisible()
  await expect(sheet.locator('strong', { hasText: 'Câu 1.' })).toBeVisible()
  await expect(sheet.locator('strong', { hasText: 'Câu 2.' })).toBeVisible()
  expect(await sheet.evaluate(element => getComputedStyle(element).fontFamily)).toContain('Times New Roman')
  await expect(page.getByText('1 trang A4')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tải PDF' })).toBeEnabled()

  // A mouse pick does not ring the tab it lands on.
  const listTab = page.getByRole('tab', { name: 'Danh sách', exact: true })
  await listTab.click()
  expect(await listTab.evaluate(element => getComputedStyle(element).outlineStyle)).toBe('none')

  // The list: each question, its options with the right one marked, then its explanation underneath.
  const list = page.getByRole('list', { name: 'Câu hỏi và lời giải' })
  await expect(list.getByText('Phần 2. Toán học')).toBeVisible()
  const first = list.getByRole('listitem', { name: 'Câu 1' })
  await expect(first.getByText('(đáp án đúng)')).toHaveCount(1)
  await expect(first.getByText(/Vì/)).toBeVisible()
  await expect(list.getByText('Dựa vào thông tin dưới đây để trả lời câu 2')).toBeVisible()
  const second = list.getByRole('listitem', { name: 'Câu 2' })
  await expect(second.getByText('Cần rà soát: Kiểm tra lại số liệu')).toBeVisible()
  const [question1, explanation1] = await Promise.all([
    first.getByText(/^Giải phương trình/).boundingBox(),
    first.getByText(/Vì/).boundingBox(),
  ])
  expect(explanation1!.y).toBeGreaterThan(question1!.y + question1!.height)
  // The sheets are not built while the list is shown.
  await expect(page.locator('.exam-doc-sheet')).toHaveCount(0)

  // The choice is kept for the next quiz opened.
  await page.getByRole('button', { name: 'Quay lại danh sách' }).click()
  await viewQuiz.click()
  await expect(page.getByRole('tab', { name: 'Danh sách', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('list', { name: 'Câu hỏi và lời giải' })).toBeVisible()
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

const list = (page: Page) => page.getByRole('complementary', { name: 'Danh sách đề', exact: true })
const listed = (page: Page, title: string) => list(page).getByRole('button', { name: title, exact: true })
const LONG_EXAM = '50000000-0000-0000-0000-0000000000a1'

/** A second exam of the console, long enough for its last questions to stand pages below its first. */
async function addLongExam(page: Page, state: Awaited<ReturnType<typeof installQuizFixture>>, status: 'DRAFT' | 'PUBLISHED' = 'DRAFT') {
  const quiz = { ...state.quizzes[1], id: LONG_EXAM, title: 'Đề thi dài', status, questionCount: 40 }
  state.quizzes.push(quiz)
  const reads = { count: 0, fail: false }
  let version = 0
  const content = {
    quiz, groups: [], pages: [],
    sections: [{ id: 'long-part', parentId: null, title: 'Phần 1. Toán', sequence: 1, categoryId: null, categoryName: null,
      suggestedMinutes: null, questionCount: 40, firstQuestion: 1, lastQuestion: 40, children: [] }],
    questions: Array.from({ length: 40 }, (_, index) => question(`long-${index + 1}`, index + 1, `Đầu bài số ${index + 1}`,
      [option(`l${index}a`, 'A', 'Một', true), option(`l${index}b`, 'B', 'Hai')], { sectionId: 'long-part', needsReview: index === 1 })),
  }
  await page.route(`**/api/v1/teacher/quizzes/${LONG_EXAM}`, async route => {
    if (route.request().method() !== 'GET') return route.fallback()
    reads.count += 1
    if (reads.fail) return route.fulfill({ status: 500, json: { success: false, status: 500, message: 'Máy chủ bận.' } })
    return route.fulfill({ json: { success: true, status: 200, data: content } })
  })
  // The fixture's own sheet save knows the first exam's questions only.
  await page.route(`**/api/v1/teacher/quizzes/${LONG_EXAM}/sheet`, route => route.request().method() === 'PUT'
    ? route.fulfill({ json: { success: true, status: 200, data: { content: null, version: ++version, ids: {}, editor: content } } })
    : route.fallback())
  return reads
}

test('the exam editor lists the other exams, unfolds their questions and opens one at the question picked', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  const reads = await addLongExam(page, state)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`)
  await waitForEditor(page)

  // The open exam is lit and unfolded among the exams; a lesson's quizzes are not listed with them.
  await expect(listed(page, 'Đề thi được giao')).toHaveAttribute('aria-current', 'location')
  await expect(list(page).getByRole('navigation', { name: 'Danh sách câu hỏi' }).getByRole('button', { name: 'Câu 1', exact: true })).toBeVisible()
  await expect(listed(page, 'Đề thi dài')).toBeVisible()
  await expect(listed(page, 'Quiz được giao')).toHaveCount(0)
  expect(reads.count).toBe(0)

  // Another exam's row unfolds its questions, read then; a failed read can be tried again.
  reads.fail = true
  await listed(page, 'Đề thi dài').click()
  await expect(list(page).getByRole('alert')).toContainText('Tải lại')
  reads.fail = false
  await list(page).getByRole('alert').getByRole('button', { name: 'Tải lại' }).click()
  const questions = list(page).getByRole('navigation', { name: 'Câu hỏi của Đề thi dài' })
  await expect(questions.getByRole('button', { name: /^Câu \d+/ })).toHaveCount(40)
  await expect(questions.getByRole('button', { name: 'Câu 2, cần rà soát', exact: true })).toContainText('Đầu bài số 2')
  await expect(questions.getByRole('button', { name: 'Thêm câu hỏi' })).toHaveCount(0)
  expect(new URL(page.url()).pathname).toContain(QUIZ_IDS.exam)

  await questions.getByRole('button', { name: 'Câu 35', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/mock-exams/${LONG_EXAM}/edit$`))
  const line = page.locator('[data-exam-item="long-35"]')
  await expect(line).toBeInViewport()
  await expect(listed(page, 'Đề thi dài')).toHaveAttribute('aria-current', 'location')
  await expect(list(page).getByRole('button', { name: 'Câu 35', exact: true })).toHaveAttribute('aria-current', 'true')
  // The sheet stays there once its pages are laid out.
  await page.waitForTimeout(1000)
  await expect(line).toBeInViewport()

  // The row's own button opens an exam at its top.
  await list(page).getByRole('button', { name: 'Mở trình soạn Đề thi được giao', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/mock-exams/${QUIZ_IDS.exam}/edit$`))
  await waitForEditor(page)
  expect(state.pageErrors).toEqual([])
})

test('a published exam opens at the question picked in the list', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  await addLongExam(page, state, 'PUBLISHED')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`)
  await waitForEditor(page)
  await listed(page, 'Đề thi dài').click()
  await list(page).getByRole('button', { name: 'Câu 35', exact: true }).click()
  await expect(page.getByRole('complementary', { name: 'Câu 35', exact: true })).toBeVisible()
  await expect(page.locator('[data-exam-item="long-35"]')).toBeInViewport()
  expect(state.pageErrors).toEqual([])
})

test('the quiz editor lists quizzes only, with an exam that has no question saying so', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  await page.route(`**/api/v1/teacher/quizzes/${QUIZ_IDS.otherQuiz}`, route => route.fulfill({ json: { success: true, status: 200,
    data: { quiz: state.quizzes[2], sections: [], groups: [], questions: [], pages: [] } } }))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`)
  await waitForEditor(page)
  await expect(listed(page, 'Đề thi được giao')).toHaveCount(0)
  await listed(page, 'Quiz ngoài phân công').click()
  await expect(list(page).getByText('Chưa có câu nào', { exact: true })).toBeVisible()
})

test('leaving for another exam saves the sheet first, and asks when settings or a failed save would be lost', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  await addLongExam(page, state)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`)
  await waitForEditor(page)
  const open = list(page).getByRole('button', { name: 'Mở trình soạn Đề thi dài', exact: true })
  const confirm = page.getByRole('dialog', { name: 'Rời trang khi chưa lưu?' })

  // The save is refused: the words stay on the sheet until the author says otherwise.
  await expect.poll(() => sheetSaves(state, QUIZ_IDS.exam).length).toBe(1)
  await sheetQuestionLines(page).first().click()
  await page.keyboard.type('mới')
  const typed = await sheetQuestionLines(page).first().textContent()
  let refuse = true
  await page.route(`**/api/v1/teacher/quizzes/${QUIZ_IDS.exam}/sheet`, route => refuse && route.request().method() === 'PUT'
    ? route.fulfill({ status: 500, json: { success: false, status: 500, message: 'Máy chủ bận.' } }) : route.fallback())
  await open.click()
  await expect(confirm).toBeVisible()
  await confirm.getByRole('button', { name: 'Ở lại' }).click()
  await expect(sheetQuestionLines(page).first()).toHaveText(typed!)
  expect(new URL(page.url()).pathname).toContain(QUIZ_IDS.exam)

  // Typed and left at once: the words are saved on the way out.
  refuse = false
  await sheetQuestionLines(page).first().click()
  await page.keyboard.type('hơn')
  const last = (await sheetQuestionLines(page).first().textContent())!.replace(/^Câu 1\. /, '')
  await open.click()
  await expect(page).toHaveURL(new RegExp(`/mock-exams/${LONG_EXAM}/edit$`))
  expect(state.questions[0].questionText).toBe(last)

  // Settings are saved by hand only, so they ask.
  await waitForEditor(page)
  await openEditorSettings(page)
  await page.getByLabel('Tên đề', { exact: true }).fill('Tên chưa lưu')
  await closeEditorSettings(page)
  await listed(page, 'Đề thi được giao').click()
  await list(page).getByRole('navigation', { name: 'Câu hỏi của Đề thi được giao' }).getByRole('button', { name: 'Câu 1', exact: true }).click()
  await expect(confirm).toBeVisible()
  await confirm.getByRole('button', { name: 'Rời trang' }).click()
  await expect(page).toHaveURL(new RegExp(`/mock-exams/${QUIZ_IDS.exam}/edit$`))
})

test('the list is put away and brought back as in the AI workspace, a drawer on a narrow screen', async ({ page }) => {
  await addLongExam(page, await installQuizFixture(page, 'STAFF'))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`)
  await waitForEditor(page)
  const show = page.getByRole('button', { name: 'Hiện danh sách đề', exact: true })
  await expect(show).toBeHidden()
  await expect(page.getByRole('separator', { name: 'Kéo để đổi độ rộng danh sách đề' })).toHaveAttribute('aria-valuenow', '240')
  await list(page).getByRole('button', { name: 'Thu gọn danh sách đề', exact: true }).click()
  await expect(list(page)).toHaveCount(0)
  await show.click()
  await expect(list(page)).toBeVisible()

  await page.setViewportSize({ width: 1100, height: 900 })
  await page.reload()
  await waitForEditor(page)
  await expect(list(page)).toHaveCount(0)
  await show.click()
  await expect(page.getByRole('dialog', { name: 'Đề thi', exact: true })).toBeVisible()
  await list(page).getByRole('button', { name: 'Câu 1', exact: true }).click()
  await expect(list(page)).toHaveCount(0)

  // Going to another exam closes the drawer too, so the question about unsaved settings is in view.
  await openEditorSettings(page)
  await page.getByLabel('Tên đề', { exact: true }).fill('Tên chưa lưu')
  await closeEditorSettings(page)
  await show.click()
  await list(page).getByRole('button', { name: 'Mở trình soạn Đề thi dài', exact: true }).click()
  await expect(list(page)).toHaveCount(0)
  await page.getByRole('dialog', { name: 'Rời trang khi chưa lưu?' }).getByRole('button', { name: 'Rời trang' }).click()
  await expect(page).toHaveURL(new RegExp(`/mock-exams/${LONG_EXAM}/edit$`))
})

test('the micro skills open from the tools menu once the sheet is saved', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`)
  await waitForEditor(page)
  await expect(page.getByRole('button', { name: 'Gắn micro skill' })).toHaveCount(0)
  await expect.poll(() => sheetSaves(state, QUIZ_IDS.exam).length).toBe(1)
  await sheetQuestionLines(page).first().click()
  await page.keyboard.type('mới')
  await (await editorMenuItem(page, 'Công cụ', 'Gắn micro skill…')).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(state.questions[0].questionText).toContain('mới')
})

test('a question keeps its picture however the link to it is signed, and takes another one from the sheet', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  const link = (file: string, signature: string) =>
    `https://files.example.invalid/hocluc/quiz-question/${file}.png?X-Amz-Expires=3600&X-Amz-Signature=${signature}`
  state.questions[0].imageUrl = link('do-thi', 'first')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`)
  await waitForEditor(page)
  const saves = () => sheetSaves(state, QUIZ_IDS.exam).map(({ body }) => body as unknown as QuizSheetSave)
  await expect.poll(() => saves().length).toBe(1)
  expect(saves()[0].questions).toEqual([{ id: QUIZ_IDS.question }])

  // Read again, the quiz has a link signed anew, while the sheet shows the one it was written with.
  state.questions[0].imageUrl = link('do-thi', 'second')
  await page.reload()
  await waitForEditor(page)
  await sheetQuestionLines(page).first().click()
  await page.keyboard.type('mới')
  await expect.poll(() => saves().length).toBe(2)
  expect(saves()[1].questions[0].question?.questionText).toContain('mới')
  expect(saves()[1].questions[0].question).not.toHaveProperty('imageUrl')

  const sheet = state.sheets[QUIZ_IDS.exam]
  sheet.content = JSON.parse(JSON.stringify(sheet.content).replace(link('do-thi', 'first'), link('hinh-khac', 'first')))
  await page.reload()
  await waitForEditor(page)
  await sheetQuestionLines(page).first().click()
  await page.keyboard.type('hơn')
  await expect.poll(() => saves().length).toBe(3)
  expect(saves()[2].questions[0].question?.imageUrl).toBe(link('hinh-khac', 'first'))
})
