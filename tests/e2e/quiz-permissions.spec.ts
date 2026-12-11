import { expect, test, type Page, type Locator } from '@playwright/test'
import { closeEditorMenu, closeEditorSettings, editorMenuItem, editorSettings, installQuizFixture, openEditorSettings, publishEditor, QUIZ_IDS, quizToken, saveEditor, waitForEditor } from './quiz-permissions-fixture'

const writes = (state: Awaited<ReturnType<typeof installQuizFixture>>) => state.requests.filter(r => r.path.startsWith('/api/v1/teacher/') && r.method !== 'GET')
const questionRail = (page: Page) => page.getByRole('navigation', { name: 'Danh sách câu hỏi' })
const railQuestion = (page: Page, number: number) => questionRail(page).getByRole('button', { name: new RegExp(`^Câu ${number}(,|$)`) })
const questionStem = (page: Page) => page.getByRole('textbox', { name: 'Nội dung câu hỏi', exact: true })

test('BE response without difficulty supports adding, updating and ordering questions', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`)
  await waitForEditor(page)
  const result = await page.evaluate(async quizId => {
    const servicePath = '/src/services/teacherQuizService.ts'
    const service = await import(servicePath)
    const original = await service.getTeacherQuiz(quizId)
    const created = await service.addTeacherQuizQuestions(quizId, [{ questionText: 'Câu vừa thêm', questionType: 'SINGLE_CHOICE',
      options: [{ text: 'A', correct: true }, { text: 'B', correct: false }] }])
    const updated = await service.updateTeacherQuizQuestion(created[0].id, { questionText: 'Câu đã sửa', questionType: 'SINGLE_CHOICE',
      options: [{ text: 'A', correct: true }, { text: 'B', correct: false }] })
    const expectedIds = [updated.id, ...original.questions.map((q: { id: string }) => q.id)]
    const ordered = await service.reorderTeacherQuizQuestions(quizId, expectedIds)
    return { expectedIds, orderedIds: ordered.map((q: { id: string }) => q.id), text: updated.questionText,
      includesDifficulty: [...created, updated, ...ordered].some((q: object) => Object.hasOwn(q, 'difficulty')) }
  }, QUIZ_IDS.quiz)
  expect(result.orderedIds).toEqual(result.expectedIds)
  expect(result.text).toBe('Câu đã sửa')
  expect(result.includesDifficulty).toBe(false)
  expect(state.pageErrors).toEqual([])
})

for (const mode of ['unchanged', 'edited', 'invalid-response'] as const) {
  test(`placement saves BE question DTO without difficulty: ${mode}`, async ({ page }) => {
    const state = await installQuizFixture(page, 'STAFF')
    Object.assign(state.quizzes[0], { type: 'PLACEMENT', courseId: null, chapterId: null, lessonId: null })
    if (mode === 'invalid-response') await page.route(`**/api/v1/teacher/questions/${QUIZ_IDS.question}`, route => {
      const { id, ...invalid } = state.questions[0]
      void id
      return route.fulfill({ json: { success: true, data: invalid } })
    })
    await page.goto(`/console/staff/placements/${QUIZ_IDS.quiz}/edit`)
    await waitForEditor(page)
    if (mode !== 'unchanged') {
      await page.locator('[data-exam-item]', { hasText: /^Câu 1\. / }).click()
      await page.getByRole('textbox', { name: 'Nội dung câu hỏi', exact: true }).fill('Câu hỏi vừa chỉnh sửa')
    }
    await publishEditor(page)
    if (mode === 'invalid-response') {
      await expect(page.getByText('Máy chủ có thể đã nhận một phần thay đổi câu hỏi', { exact: false })).toBeVisible()
      await expect(await editorMenuItem(page, 'Tệp', 'Lưu và xuất bản')).toBeDisabled()
      await closeEditorMenu(page)
      expect(writes(state).some(r => r.path.endsWith('/publish'))).toBe(false)
    } else {
      await expect(page.getByRole('table').getByText('Đã xuất bản', { exact: true })).toBeVisible()
      expect(writes(state).some(r => r.path.endsWith('/publish'))).toBe(true)
      const questionUpdates = writes(state).filter(r => r.path === `/api/v1/teacher/questions/${QUIZ_IDS.question}`)
      expect(questionUpdates).toHaveLength(mode === 'unchanged' ? 0 : 1)
      if (mode === 'edited') expect(state.questions[0].questionText).toBe('Câu hỏi vừa chỉnh sửa')
    }
    expect(state.pageErrors).toEqual([])
  })
}

for (const [path, id, label] of [
  ['quizzes', QUIZ_IDS.quiz, 'Dạng đáp án'],
  ['mock-exams', QUIZ_IDS.exam, 'Loại câu hỏi'],
  ['placements', QUIZ_IDS.quiz, 'Loại câu hỏi'],
] as const) {
  test(`${path}: editor hides the fixed question type and keeps the answer`, async ({ page }) => {
    const state = await installQuizFixture(page, 'STAFF')
    if (path === 'placements') Object.assign(state.quizzes[0], { type: 'PLACEMENT', courseId: null, chapterId: null, lessonId: null })
    await page.goto(`/console/staff/${path}/${id}/edit`)
    await waitForEditor(page)
    // Every kind opens a question from the sheet, in the panel beside it.
    await page.locator('[data-exam-item]', { hasText: /^Câu 1\. / }).click()
    await expect(page.getByRole('article', { name: 'Câu 1', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: new RegExp(`${label}$`) })).toHaveCount(0)
    await expect(page.getByLabel('Đánh dấu lựa chọn A là đáp án đúng', { exact: true })).toBeChecked()
    expect(state.questions[0].questionType).toBe('SINGLE_CHOICE')
    expect(writes(state)).toEqual([])
  })
}

for (const type of ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER', 'LONG_ANSWER'] as const) {
  test(`${type}: the shared editor leaves existing questions unchanged on metadata save`, async ({ page }) => {
    test.setTimeout(60_000)
    const state = await installQuizFixture(page, 'STAFF')
    state.questions[0].questionType = type
    if (type === 'SHORT_ANSWER' || type === 'LONG_ANSWER') state.questions[0].options = []
    if (type === 'MULTIPLE_CHOICE') state.questions[0].options.forEach(option => { option.correct = true })
    const original = JSON.stringify(state.questions[0])
    for (const [path, id] of [['quizzes', QUIZ_IDS.quiz], ['mock-exams', QUIZ_IDS.exam]]) {
      await page.goto(`/console/staff/${path}/${id}/edit`)
      await waitForEditor(page)
      await page.locator('[data-exam-item]', { hasText: /^Câu 1\. / }).click()
      await expect(page.getByRole('article', { name: 'Câu 1', exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: /Dạng đáp án$|Loại câu hỏi$/ })).toHaveCount(0)
      if (path === 'quizzes' && (type === 'MULTIPLE_CHOICE' || type === 'LONG_ANSWER')) {
        await expect(questionStem(page)).toBeEditable()
      } else {
        await expect(questionStem(page)).toHaveCount(0)
        await expect(page.getByRole('button', { name: 'Sửa', exact: true })).toHaveCount(0)
      }
      await saveEditor(page)
      await expect(page.getByRole('heading', { name: 'Bài kiểm tra', exact: true })).toBeVisible()
      expect(JSON.stringify(state.questions[0])).toBe(original)
    }
    expect(writes(state).some(request => request.path.includes('/questions'))).toBe(false)
    expect(state.pageErrors).toEqual([])
  })
}
// An open create dialog hides the page behind it from the accessibility tree, so only one of the two scopes offers the field.
async function select(page: Page, label: string, option: string) {
  const scope = page.locator('main').or(page.getByRole('dialog', { name: /^Tạo / }))
  await scope.getByRole('button', { name: new RegExp(`${label}$`) }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
  // A menu still fading out stays stuck open if another menu or dialog opens over it, so wait as a person would.
  await expect(page.locator('[data-hocluc-select-menu]')).toHaveCount(0)
}

async function dragQuestionCell(page: Page, handle: Locator, target: Locator) {
  await handle.scrollIntoViewIfNeeded()
  await handle.hover()
  const source = await handle.boundingBox()
  if (!source) throw new Error('Question drag handle is not visible')
  const x = source.x + source.width / 2, y = source.y + source.height / 2
  await page.mouse.down()
  await page.mouse.move(x + 15, y, { steps: 10 })
  await target.scrollIntoViewIfNeeded()
  const destination = await target.boundingBox()
  if (!destination) throw new Error('Question drop target is not visible')
  const dropX = destination.x + Math.min(80, destination.width / 2)
  const top = Math.max(120, destination.y), bottom = Math.min(page.viewportSize()!.height - 20, destination.y + destination.height)
  const dropY = (top + bottom) / 2
  await page.mouse.move(dropX, dropY, { steps: 15 })
  await page.mouse.move(dropX + 2, dropY + 2)
  await page.mouse.up()
}

for (const [role, area] of [['STAFF', 'staff'], ['MANAGER', 'manager'], ['ADMINISTRATOR', 'admin']] as const) {
  test(`${role}: legacy quiz URL restores permissions and survives reload`, async ({ page }) => {
    const state = await installQuizFixture(page, role)
    await page.goto(`/${area}/quizzes`)
    await expect(page).toHaveURL(new RegExp(`/console/${area}/quizzes$`))
    await expect(page.getByRole('button', { name: 'Tạo bài kiểm tra', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Quiz được giao', exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('button', { name: 'Tạo bài kiểm tra', exact: true })).toBeVisible()
    expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
  })

  test(`${role}: shared quiz editor, publish, duplicate, delete, and attempts`, async ({ page }) => {
    // Combined authoring and attempt-review flow includes several full page navigations.
    test.setTimeout(60_000)
    const state = await installQuizFixture(page, role)
    await page.goto(`/console/${area}/quizzes`)
    const row = page.getByRole('row').filter({ has: page.getByRole('heading', { name: 'Quiz được giao', exact: true }) })
    await expect(row.getByRole('button').first()).toHaveAccessibleName('Xem nội dung')
    await expect(row.getByRole('button').nth(1)).toHaveAccessibleName('Chỉnh sửa')
    await expect(row.getByRole('button').last()).toHaveAccessibleName('Xóa quiz')
    await row.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click()
    await openEditorSettings(page)
    await page.getByLabel('Tên bài kiểm tra', { exact: true }).fill(`Quiz ${role}`)
    await closeEditorSettings(page)
    await saveEditor(page)
    // The editor closes back to the list, and the list says what was saved.
    await expect(page).toHaveURL(new RegExp(`/console/${area}/quizzes$`))
    await expect(page.getByRole('status').filter({ hasText: 'Đã lưu thay đổi quiz.' })).toBeVisible()
    const updated = page.getByRole('row').filter({ has: page.getByRole('heading', { name: `Quiz ${role}`, exact: true }) })
    await updated.getByRole('button', { name: 'Xuất bản', exact: true }).click()
    await expect(updated.getByText('Đã xuất bản', { exact: true })).toBeVisible()
    await updated.getByRole('button', { name: 'Sao chép thành bản nháp' }).click()
    const copy = page.getByRole('row').filter({ has: page.getByRole('heading', { name: `Quiz ${role} bản sao`, exact: true }) })
    await copy.getByRole('button', { name: 'Xóa quiz', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Xóa quiz', exact: true }).click()
    await expect(copy).toHaveCount(0)
    state.quizzes[0].attemptCount = 1
    await page.goto(`/console/${area}/attempts`)
    await expect(page.getByText('Student QA', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Xem bài làm', exact: true }).click()
    await expect(page.getByText(/Đúng 1\/1/)).toBeVisible()
    expect(writes(state).some(r => r.method === 'PUT')).toBe(true)
    expect(writes(state).some(r => r.path.endsWith('/publish'))).toBe(true)
    expect(writes(state).some(r => r.path.endsWith('/duplicate'))).toBe(true)
    expect(writes(state).some(r => r.method === 'DELETE')).toBe(true)
    expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
  })

  test(`${role}: direct new quiz URL loads authenticated draft courses and lessons`, async ({ page }) => {
    const state = await installQuizFixture(page, role)
    await page.goto(`/console/${area}/quizzes/new`)
    const dialog = page.getByRole('dialog', { name: 'Tạo bài kiểm tra' })
    await expect(dialog).toBeVisible()
    await select(page, 'Khóa học', 'Khóa được phân công')
    await select(page, 'Chương', 'Chương nháp')
    await select(page, 'Bài học', 'Bài nháp')
    await dialog.getByLabel('Tên bài kiểm tra', { exact: true }).fill(`Quiz mới ${role}`)
    await dialog.getByRole('button', { name: /Thêm thiết lập/ }).click()
    await dialog.getByText('Cho phép xem đáp án sau khi nộp', { exact: true }).click()
    await expect(dialog.getByRole('checkbox', { name: 'Cho phép xem đáp án sau khi nộp' })).toBeChecked()
    await dialog.getByRole('button', { name: 'Tạo và soạn câu hỏi', exact: true }).click()
    await waitForEditor(page)
    // the fixture shares one question list between quizzes, so the new question is the second one
    await page.getByRole('button', { name: 'Thêm câu hỏi', exact: true }).last().click()
    await page.getByRole('textbox', { name: 'Nội dung câu hỏi', exact: true }).last().fill('Câu mới')
    for (const letter of ['A', 'B', 'C', 'D']) await page.getByLabel(`Lựa chọn ${letter}`, { exact: true }).fill(`Nội dung ${letter}`)
    await page.getByLabel('Đánh dấu lựa chọn A là đáp án đúng', { exact: true }).last().check()
    await saveEditor(page)
    await expect(page.getByRole('row').filter({ has: page.getByRole('heading', { name: `Quiz mới ${role}`, exact: true }) })).toBeVisible()
    expect(writes(state).find(r => r.path === '/api/v1/teacher/quizzes')?.body).toMatchObject({ type: 'QUICK', lessonId: QUIZ_IDS.lesson, showAnswers: true })
    expect(writes(state).some(r => r.path.endsWith('/questions'))).toBe(true)
    expect(state.requests.some(r => r.path === '/api/v1/courses/main')).toBe(false)
    expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
  })

  test(`${role}: exam authoring uses shared screens`, async ({ page }) => {
    const state = await installQuizFixture(page, role)
    await page.goto(`/console/${area}/mock-exams/new`)
    await expect(page.getByLabel('Tên đề', { exact: true })).toBeVisible()
    // The kind is chosen first; a mock exam then asks for its course.
    await page.getByRole('dialog', { name: 'Tạo đề' }).getByText('Thi thử', { exact: true }).click()
    await select(page, 'Khóa học chính', 'Khóa được phân công')
    expect(state.requests.find(r => r.path === '/api/v1/admin/courses')?.query).toContain('type=MAIN')
    expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
  })

  for (const [type, label] of [['LESSON', 'Kiểm tra cuối bài'], ['CHAPTER', 'Kiểm tra cuối chương']] as const) {
    test(`${role}: create and edit ${type} with immutable type and target`, async ({ page }) => {
      test.setTimeout(60_000)
      const state = await installQuizFixture(page, role)
      await page.goto(`/console/${area}/quizzes/new`)
      await expect(page.getByRole('dialog', { name: 'Tạo bài kiểm tra' })).toBeVisible()
      await select(page, 'Loại bài kiểm tra', label)
      await select(page, 'Khóa học', 'Khóa được phân công')
      await select(page, 'Chương', type === 'CHAPTER' ? 'Chương chưa có bài' : 'Chương nháp')
      if (type === 'LESSON') await select(page, 'Bài học', 'Bài nháp')
      else await expect(page.getByRole('button', { name: /Bài học$/ })).toHaveCount(0)
      await page.getByRole('dialog').getByLabel('Tên bài kiểm tra', { exact: true }).fill(`${label} QA`)
      await page.getByRole('button', { name: 'Tạo và soạn câu hỏi', exact: true }).click()
      await waitForEditor(page)
      await page.getByRole('button', { name: 'Quay lại danh sách quiz', exact: true }).click()
      const row = page.getByRole('row').filter({ has: page.getByRole('heading', { name: `${label} QA`, exact: true }) })
      await expect(row.getByText(label, { exact: true })).toBeVisible()
      const payload = writes(state).find(r => r.method === 'POST' && r.path === '/api/v1/teacher/quizzes')!.body
      expect(payload).toMatchObject(type === 'LESSON' ? { type, lessonId: QUIZ_IDS.lesson } : { type, chapterId: QUIZ_IDS.otherChapter })
      expect(payload).not.toHaveProperty('courseId')
      expect(payload).not.toHaveProperty(type === 'LESSON' ? 'chapterId' : 'lessonId')
      if (type === 'CHAPTER') expect(state.requests.some(r => r.path.endsWith('/lessons'))).toBe(false)
      await row.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click()
      await expect(page.locator('main').getByRole('button', { name: /Loại bài kiểm tra$|Chương$|Bài học$|Khóa học$/ })).toHaveCount(0)
      await openEditorSettings(page)
      await expect(editorSettings(page).getByText(label, { exact: true })).toBeVisible()
      await page.getByLabel('Tên bài kiểm tra', { exact: true }).fill(`${label} đã sửa`)
      await closeEditorSettings(page)
      await saveEditor(page)
      await expect(page.getByRole('heading', { name: `${label} đã sửa`, exact: true })).toBeVisible()
      const update = writes(state).find(r => r.method === 'PUT')!.body
      for (const key of ['type', 'courseId', 'chapterId', 'lessonId']) expect(update).not.toHaveProperty(key)
      expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
    })
  }
}

for (const [screen, type] of [['quizzes', 'QUICK'], ['mock-exams', 'EXAM']] as const) {
  test(`Staff can configure answer review for a published ${type} with attempts`, async ({ page }) => {
    const state = await installQuizFixture(page, 'STAFF')
    const quiz = state.quizzes.find(item => item.type === type)!
    quiz.status = 'PUBLISHED'
    quiz.attemptCount = 1
    await page.goto(`/console/staff/${screen}`)
    const row = page.getByRole('row').filter({ has: page.getByRole('heading', { name: quiz.title, exact: true }) })
    await row.getByRole('button', { name: 'Cấu hình xem đáp án' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Bật xem đáp án' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(writes(state)).toMatchObject([{ method: 'PUT', path: `/api/v1/teacher/quizzes/${quiz.id}`, body: { showAnswers: true } }])
    expect(Object.keys(writes(state)[0].body)).toEqual(['showAnswers'])
    expect(quiz.status).toBe('PUBLISHED')
  })
}

test('Quiz type and hierarchy changes preserve content and clear invalid child targets', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  await page.goto('/console/staff/quizzes/new')
  await expect(page.getByRole('dialog', { name: 'Tạo bài kiểm tra' })).toBeVisible()
  await page.getByLabel('Tên bài kiểm tra', { exact: true }).fill('Nội dung giữ lại')
  await select(page, 'Khóa học', 'Khóa được phân công')
  await select(page, 'Chương', 'Chương nháp')
  await select(page, 'Bài học', 'Bài nháp')
  await select(page, 'Loại bài kiểm tra', 'Kiểm tra cuối bài')
  await expect(page.getByRole('button', { name: /Bài học$/ })).toContainText('Bài nháp')
  await select(page, 'Loại bài kiểm tra', 'Kiểm tra cuối chương')
  await expect(page.getByRole('button', { name: /Bài học$/ })).toHaveCount(0)
  await select(page, 'Loại bài kiểm tra', 'Quiz nhanh')
  await expect(page.getByRole('button', { name: /Bài học$/ })).toContainText('Chọn bài học')
  await select(page, 'Bài học', 'Bài nháp')
  await select(page, 'Chương', 'Chương chưa có bài')
  await expect(page.getByRole('button', { name: /Bài học$/ })).toContainText('Chọn bài học')
  await select(page, 'Khóa học', 'Khóa nháp ngoài phân công')
  await expect(page.getByRole('button', { name: /Chương$/ })).toContainText('Chọn chương')
  await expect(page.getByRole('button', { name: /Bài học$/ })).toBeDisabled()
  await expect(page.getByLabel('Tên bài kiểm tra', { exact: true })).toHaveValue('Nội dung giữ lại')
  expect(writes(state)).toEqual([])
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

test('Removed teacher quiz and exam URLs show the console 404', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'TEACHER')
  for (const url of [
    '/console/teacher/quizzes',
    '/console/teacher/mock-exams',
    `/console/teacher/quizzes/${QUIZ_IDS.quiz}`,
  ]) {
    await page.goto(url)
    await expect(page).toHaveURL(url)
    await expect(page.getByRole('heading', { name: 'Không tìm thấy trang', exact: true })).toBeVisible()
  }
  expect(state.requests.filter(r => r.path.startsWith('/api/v1/teacher/quizzes') || r.path.startsWith('/api/v1/teacher/questions') || r.path.startsWith('/api/v1/teacher/attempts'))).toEqual([])
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

for (const [type, reason, message] of [
  ['LESSON', 'LESSON_NOT_COMPLETED', 'Bạn cần hoàn thành bài học trước khi làm bài kiểm tra này.'],
  ['CHAPTER', 'CHAPTER_NOT_COMPLETED', 'Bạn cần hoàn thành tất cả bài học đã xuất bản trong chương trước khi làm bài kiểm tra này.'],
  ['QUICK', 'NOT_OPEN_YET', 'Bài kiểm tra chưa đến thời gian mở.'],
  ['QUICK', 'CLOSED', 'Bài kiểm tra đã hết thời gian mở.'],
  ['QUICK', 'NO_ATTEMPTS_LEFT', 'Bạn đã hết lượt làm bài kiểm tra này.'],
] as const) {
  test(`Student displays BE lock ${reason} and does not start an attempt`, async ({ page }) => {
    const state = await installQuizFixture(page, 'STUDENT')
    state.quizzes[0].type = type; state.studentLockReason = reason
    await page.goto(`/student/assessments/quizzes/${QUIZ_IDS.quiz}`)
    await expect(page.getByText(message, { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Bắt đầu làm bài', exact: true })).toHaveCount(0)
    expect(state.requests.some(r => r.method === 'POST')).toBe(false)
    expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
  })
}

test('Teacher course list uses BE assignment scope and stays read-only without quiz or assignment actions', async ({ page }) => {
  const state = await installQuizFixture(page, 'TEACHER')
  await page.goto('/console/teacher/courses')
  await page.getByRole('button', { name: /Khóa được phân công/ }).click()
  await expect(page.getByText('Chương nháp', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Bài kiểm tra', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Bài tập', exact: true })).toHaveCount(0)
  expect(state.requests.some(r => r.path === '/api/v1/admin/courses')).toBe(true)
  expect(state.requests.some(r => r.path === '/api/v1/courses/main')).toBe(false)
  expect(writes(state)).toEqual([])
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

test('Removed teacher editor URLs show the console 404 before mounting editors', async ({ page }) => {
  // five full page loads, each fetching every dev module through the fixture's route
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'TEACHER')
  for (const url of ['/console/teacher/quizzes/new', `/console/teacher/quizzes/${QUIZ_IDS.quiz}/edit`,
    '/console/teacher/mock-exams/new', `/console/teacher/mock-exams/${QUIZ_IDS.exam}/edit`,
    `/console/teacher/my-courses/${QUIZ_IDS.course}/quiz/new`]) {
    await page.goto(url)
    await expect(page).toHaveURL(url)
    await expect(page.getByRole('heading', { name: 'Không tìm thấy trang', exact: true })).toBeVisible()
  }
  expect(state.requests.filter(r => r.path.startsWith('/api/v1/teacher/quizzes') || r.path.startsWith('/api/v1/teacher/questions') || r.path.startsWith('/api/v1/teacher/attempts'))).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('BE write 403 is displayed; the client does not retry it or report success', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`)
  await openEditorSettings(page)
  await page.getByLabel('Tên bài kiểm tra', { exact: true }).fill('Bị từ chối')
  await closeEditorSettings(page)
  state.denyNextWrite = true
  await saveEditor(page)
  await expect(page.getByText('Không có quyền ghi quiz.', { exact: true })).toBeVisible()
  expect(writes(state)).toHaveLength(1)
  expect(state.quizzes[0].title).toBe('Quiz được giao')
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

test('a late save after the role changed is discarded and sends no follow-up question writes', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`)
  await openEditorSettings(page)
  await page.getByLabel('Tên bài kiểm tra', { exact: true }).fill('Đang lưu')
  await closeEditorSettings(page)
  let release!: () => void
  state.writeGate = new Promise<void>(resolve => { release = resolve })
  await saveEditor(page)
  await expect.poll(() => writes(state).length).toBe(1)
  await page.evaluate(async token => {
    const path = '/src/lib/api.ts'
    ;(await import(path)).setTokens({ accessToken: token })
  }, quizToken('TEACHER'))
  // Profile invalidation now lets the outer management guard block the old role's URL.
  await expect(page.getByRole('heading', { name: 'Bạn không có quyền truy cập' })).toBeVisible()
  await expect(page.getByLabel('Tên bài kiểm tra', { exact: true })).toHaveCount(0)
  const lateResponse = page.waitForResponse(response => response.request().method() === 'PUT'
    && new URL(response.url()).pathname === `/api/v1/teacher/quizzes/${QUIZ_IDS.quiz}`)
  release()
  await (await lateResponse).finished()
  await page.goto('/console/teacher/quizzes')
  await expect(page.getByRole('heading', { name: 'Không tìm thấy trang', exact: true })).toBeVisible()
  expect(writes(state)).toHaveLength(1)
  expect(state.pageErrors).toEqual([])
})

test('Mentor cannot open quiz screens even with direct console URLs', async ({ page }) => {
  const state = await installQuizFixture(page, 'MENTOR')
  await page.goto('/console/mentor/quizzes')
  await expect(page.getByRole('heading', { name: '403 · Không có quyền truy cập' })).toBeVisible()
  expect(state.requests.filter(r => r.path.startsWith('/api/v1/teacher/quizzes') || r.path.startsWith('/api/v1/teacher/questions') || r.path.startsWith('/api/v1/teacher/attempts'))).toEqual([])
})

test('Student quiz detail adapts its history and score columns as the sidebar and viewport change', async ({ page }) => {
  const state = await installQuizFixture(page, 'STUDENT')
  state.studentStatus = 'GRADED'
  await page.setViewportSize({ width: 1600, height: 950 })
  await page.goto('/student/assessments/quizzes/' + QUIZ_IDS.quiz)
  const details = page.getByRole('region', { name: 'Thông tin bài thi', exact: true })
  const score = page.getByRole('complementary', { name: 'Điểm số bài thi', exact: true })
  await expect(page.getByRole('region', { name: 'Lịch sử làm bài', exact: true })).toBeVisible()
  const expandedWidth = (await details.boundingBox())!.width
  expect((await score.boundingBox())!.x).toBeGreaterThan((await details.boundingBox())!.x + expandedWidth)
  await page.getByRole('button', { name: 'Thu gọn thanh điều hướng' }).click()
  await expect.poll(async () => (await details.boundingBox())!.width).toBe(expandedWidth + 168)
  await page.setViewportSize({ width: 390, height: 844 })
  expect((await score.boundingBox())!.y).toBeLessThan((await details.boundingBox())!.y)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await expect(details.getByRole('button', { name: 'Bắt đầu làm bài' })).toBeVisible()
})

test('Student returns to the course exam tab after submitting and reloading the result', async ({ page }) => {
  test.setTimeout(60_000)
  await installQuizFixture(page, 'STUDENT')
  const studyPath = `/student/courses/${QUIZ_IDS.course}/study`
  await page.goto(studyPath)
  await page.getByRole('tab', { name: 'Bài thi', exact: true }).click()
  await page.getByRole('button', { name: 'Xem đề Đề thi được giao' }).click()
  await page.getByRole('button', { name: 'Bắt đầu làm bài', exact: true }).click()
  await page.getByRole('radio', { name: 'Đáp án Student' }).click()
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).first().click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Nộp bài', exact: true }).click()
  await expect(page).toHaveURL(/\/review$/)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Quay lại bài kiểm tra', exact: true }).click()
  await expect(page).toHaveURL(`/student/assessments/quizzes/${QUIZ_IDS.exam}`)
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click()
  await expect(page).toHaveURL(`${studyPath}?tab=exams`)
  await expect(page.getByRole('tab', { name: 'Bài thi', selected: true })).toBeVisible()
})

test('Student takes a quiz alone on screen, is asked before leaving and told what is unanswered', async ({ page }) => {
  test.setTimeout(60_000)
  await installQuizFixture(page, 'STUDENT')
  const quizPath = `/student/assessments/quizzes/${QUIZ_IDS.quiz}`
  await page.goto(quizPath)
  await page.getByRole('button', { name: 'Bắt đầu làm bài', exact: true }).click()
  await expect(page).toHaveURL(/\/attempts\/[^/]+$/)
  await expect(page.getByRole('heading', { name: 'Quiz Student' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Thu gọn thanh điều hướng' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Nộp bài', exact: true }).first().click()
  const submit = page.getByRole('alertdialog')
  await expect(submit).toContainText('chưa làm')
  await expect(submit).toContainText('(câu 1)')
  await submit.getByRole('button', { name: 'Làm tiếp', exact: true }).click()

  await page.getByRole('button', { name: 'Thoát bài kiểm tra', exact: true }).click()
  const leave = page.getByRole('alertdialog')
  await expect(leave).toContainText('Bài chưa nộp')
  await leave.getByRole('button', { name: 'Tiếp tục làm bài', exact: true }).click()
  await expect(page).toHaveURL(/\/attempts\/[^/]+$/)

  await page.goBack()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Rời đi', exact: true }).click()
  await expect(page).toHaveURL(quizPath)
})

test('Student exits a quiz to its course content or lesson and can return from a direct quiz URL', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STUDENT')
  state.quizzes[0].courseId = QUIZ_IDS.otherCourse
  const studyPath = `/student/courses/${QUIZ_IDS.course}/study`
  const lessonPath = `/student/courses/${QUIZ_IDS.otherCourse}/study/lessons/${QUIZ_IDS.lesson}`
  const quizPath = `/student/assessments/quizzes/${QUIZ_IDS.quiz}`
  await page.goto(studyPath)
  await page.getByRole('button', { name: /Quiz được giao/ }).click()
  await page.getByRole('button', { name: 'Bắt đầu làm bài', exact: true }).click()
  await page.getByRole('button', { name: 'Thoát bài kiểm tra', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Rời đi', exact: true }).click()
  await expect(page).toHaveURL(quizPath)
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click()
  await expect(page).toHaveURL(studyPath)
  await expect(page.getByRole('tab', { name: 'Nội dung học', selected: true })).toBeVisible()

  await page.getByRole('button', { name: 'Tiếp tục học', exact: true }).click()
  await expect(page).toHaveURL(lessonPath)
  await page.getByRole('button', { name: /Quiz được giao/ }).click()
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click()
  await expect(page).toHaveURL(lessonPath)
  await page.getByRole('main').getByRole('button', { name: 'Khóa học', exact: true }).click()
  await expect(page).toHaveURL(studyPath)

  await page.goto(quizPath)
  await expect(page.getByRole('heading', { name: 'Quiz Student' })).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click()
  await expect(page).toHaveURL(lessonPath)
})

test('Student resumes lessons, unlocks the lesson and chapter quizzes, and sees the daily star', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STUDENT', { trackLessonProgress: true })
  const studyPath = `/student/courses/${QUIZ_IDS.course}/study`
  const lessonPath = `/student/courses/${QUIZ_IDS.otherCourse}/study/lessons`
  const resume = page.getByRole('button', { name: 'Tiếp tục học', exact: true })
  const lessonQuiz = page.getByRole('button', { name: /Quiz được giao/ })
  const chapterQuiz = page.getByRole('button', { name: /Quiz cuối chương/ })
  const complete = page.getByRole('button', { name: 'Đánh dấu hoàn thành' })

  await page.goto(studyPath)
  await expect(page.getByText('Quiz cuối chương', { exact: true })).toBeVisible()
  await expect(chapterQuiz).toHaveCount(0)
  await resume.click()
  await expect(page).toHaveURL(`${lessonPath}/${QUIZ_IDS.lesson}`)
  await expect(page.getByText('Quiz được giao', { exact: true })).toBeVisible()
  await expect(lessonQuiz).toHaveCount(0)
  await expect(page.getByRole('button', { name: '0 Star', exact: true })).toBeVisible()

  await complete.click()
  await expect(page.getByText('Tiến độ bài học: 100%')).toBeVisible()
  await expect(lessonQuiz).toBeVisible()
  await expect(page.getByRole('button', { name: '1 Star', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Chuỗi 1 ngày', exact: true })).toBeVisible()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Tiến độ bài học: 100%')).toBeVisible()
  await expect(lessonQuiz).toBeVisible()

  const backToCourse = page.getByRole('main').getByRole('button', { name: 'Khóa học', exact: true })
  await backToCourse.click()
  await expect(page).toHaveURL(studyPath)
  await expect(page.getByText('1/2 bài học', { exact: true }).first()).toBeVisible()
  await expect(chapterQuiz).toHaveCount(0)
  await resume.click()
  await expect(page).toHaveURL(`${lessonPath}/${QUIZ_IDS.nextLesson}`)
  await complete.click()
  await expect(page.getByText('Chương đã hoàn thành')).toBeVisible()
  await backToCourse.click()
  await page.getByRole('button', { name: 'Chương học 2/2', exact: true }).click()
  await expect(chapterQuiz).toBeVisible()
  await page.getByRole('button', { name: '1 Star', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Ví Star', exact: true })).toBeVisible()
  await expect(page.getByText('Học trong ngày', { exact: true })).toHaveCount(1)
  expect(state.completedLessons.size).toBe(2)
})

test('Student quiz start, answer, submit and review still use the assessment API', async ({ page }) => {
  const state = await installQuizFixture(page, 'STUDENT')
  await page.goto(`/student/assessments/quizzes/${QUIZ_IDS.quiz}`)
  await expect(page.getByRole('button', { name: '0 Star', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Bắt đầu làm bài', exact: true }).click()
  await page.getByRole('radio', { name: 'Đáp án Student' }).click()
  await expect(page.getByText('Đã lưu', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).first().click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Nộp bài', exact: true }).click()
  await expect(page).toHaveURL(/\/review$/)
  await expect(page.getByText('Lời giải: Giải thích đáp án Student', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '1 Star', exact: true })).toBeVisible()
  expect(state.requests.some(r => r.path.endsWith('/answers'))).toBe(true)
  expect(state.requests.some(r => r.path.endsWith('/submit'))).toBe(true)
  expect(state.requests.some(r => r.path.startsWith('/api/v1/teacher/'))).toBe(false)
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

test('Student can retry a failed answer and reopen the score when the answer key is hidden', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STUDENT')
  state.studentShowAnswers = false
  state.studentAnswerFailures = 1
  await page.goto(`/student/assessments/quizzes/${QUIZ_IDS.quiz}`)
  await page.getByRole('button', { name: 'Bắt đầu làm bài', exact: true }).click()
  await page.getByRole('radio', { name: 'Đáp án Student' }).click()
  const retryAnswer = page.getByRole('button', { name: 'Lưu lại đáp án' })
  await expect(retryAnswer).toBeVisible()

  const confirmSubmit = async () => {
    await page.getByRole('button', { name: 'Nộp bài', exact: true }).first().click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Nộp bài', exact: true }).click()
  }
  await confirmSubmit()
  await expect(retryAnswer).toBeEnabled()
  expect(state.requests.filter(r => r.path.endsWith('/submit'))).toHaveLength(0)

  await retryAnswer.click()
  await expect(page.getByText('Đã lưu', { exact: true })).toBeVisible()
  await confirmSubmit()
  await expect(page).toHaveURL(/\/review$/)
  await expect(page.getByText('Điểm: 1/1')).toBeVisible()
  await expect(page.getByText('Bài kiểm tra này không hiển thị đáp án sau khi nộp.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Chi tiết bài làm' })).toHaveCount(0)

  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Điểm: 1/1')).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại bài kiểm tra' }).click()
  await page.getByRole('button', { name: 'Xem kết quả', exact: true }).click()
  await expect(page.getByText('Điểm: 1/1')).toBeVisible()
  expect(state.requests.filter(r => r.path.endsWith('/submit'))).toHaveLength(1)
  expect(state.requests.filter(r => r.path.endsWith('/review'))).toHaveLength(0)
  expect(state.pageErrors).toEqual([])
})

test('Student auto-submits at the deadline when an answer could not be saved', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STUDENT')
  state.studentShowAnswers = false
  state.studentAnswerFailures = 1
  const now = new Date('2026-11-10T08:00:00Z')
  state.studentDeadline = new Date(now.getTime() + 60_000).toISOString()
  await page.clock.install({ time: now })
  await page.goto(`/student/assessments/quizzes/${QUIZ_IDS.quiz}`)
  await page.getByRole('button', { name: 'Bắt đầu làm bài', exact: true }).click()
  await page.getByRole('radio', { name: 'Đáp án Student' }).click()
  await expect(page.getByRole('button', { name: 'Lưu lại đáp án' })).toBeVisible()
  await page.clock.fastForward(60_000)
  await expect(page).toHaveURL(/\/review$/)
  await expect(page.getByText('Điểm: 0/1')).toBeVisible({ timeout: 15_000 })
  expect(state.requests.filter(r => r.path.endsWith('/submit'))).toHaveLength(1)
  expect(state.requests.filter(r => r.path.endsWith('/review'))).toHaveLength(0)
  expect(state.pageErrors).toEqual([])
})

test('Student still reaches the result when the time runs out while asked about leaving', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STUDENT')
  state.studentShowAnswers = false
  const now = new Date('2026-11-10T08:00:00Z')
  state.studentDeadline = new Date(now.getTime() + 60_000).toISOString()
  await page.clock.install({ time: now })
  await page.goto(`/student/assessments/quizzes/${QUIZ_IDS.quiz}`)
  await page.getByRole('button', { name: 'Bắt đầu làm bài', exact: true }).click()
  await page.getByRole('button', { name: 'Thoát bài kiểm tra', exact: true }).click()
  await expect(page.getByRole('alertdialog')).toContainText('Bài chưa nộp')
  await page.clock.fastForward(60_000)
  await expect(page).toHaveURL(/\/review$/)
  expect(state.requests.filter(r => r.path.endsWith('/submit'))).toHaveLength(1)
  expect(state.pageErrors).toEqual([])
})

test('Teacher write service backstop rejects every mutation before any HTTP request', async ({ page }) => {
  const state = await installQuizFixture(page, 'TEACHER')
  await page.goto('/console/teacher/dashboard')
  await expect(page.getByRole('heading', { name: 'Không gian giảng dạy', exact: true })).toBeVisible()
  const statuses = await page.evaluate(async ids => {
    const modulePath = '/src/services/teacherQuizService.ts'
    const service = await import(modulePath)
    const operations = [
      () => service.createTeacherQuiz({ type: 'EXAM', title: 'Không được ghi', courseId: ids.course }),
      () => service.updateTeacherQuiz(ids.quiz, { title: 'Không được ghi' }),
      () => service.deleteTeacherQuiz(ids.quiz),
      () => service.publishTeacherQuiz(ids.quiz),
      () => service.unpublishTeacherQuiz(ids.quiz),
      () => service.duplicateTeacherQuiz(ids.quiz),
      () => service.addTeacherQuizQuestions(ids.quiz, [{ questionText: 'Không được ghi' }]),
      () => service.updateTeacherQuizQuestion(ids.question, { questionText: 'Không được ghi' }),
      () => service.deleteTeacherQuizQuestion(ids.question),
      () => service.reorderTeacherQuizQuestions(ids.quiz, [ids.question]),
      () => service.setTeacherQuizLayout(ids.quiz, []),
      () => service.markTeacherQuestionsReviewed(ids.quiz, [ids.question]),
    ]
    const results = []
    for (const operation of operations) {
      try { await operation(); results.push(200) } catch (error) { results.push((error as { status: number }).status) }
    }
    return results
  }, QUIZ_IDS)
  expect(statuses).toEqual(Array(12).fill(403))
  expect(writes(state)).toEqual([])
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

test('Student cannot enter a console quiz editor through a direct URL', async ({ page }) => {
  const state = await installQuizFixture(page, 'STUDENT')
  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`)
  await expect(page.getByRole('heading', { name: 'Bạn không có quyền truy cập', exact: true })).toBeVisible()
  expect(state.requests.filter(r => r.path.startsWith('/api/v1/teacher/quizzes') || r.path.startsWith('/api/v1/teacher/questions') || r.path.startsWith('/api/v1/teacher/attempts'))).toEqual([])
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

for (const role of ['STAFF'] as const) {
  for (const width of [1440, 390]) {
    test(`${role}: quiz UI fits ${width}px and uses the shared list and detail components`, async ({ page }, testInfo) => {
      // This visual pass visits up to four pages and captures each one; keep its
      // budget separate from the single-flow tests, without automatic retries.
      test.setTimeout(60_000)
      const state = await installQuizFixture(page, role)
      const area = role.toLowerCase()
      await page.setViewportSize({ width, height: 950 })
      for (const screen of ['quizzes', 'mock-exams']) {
        await page.goto(`/console/${area}/${screen}`, { waitUntil: 'domcontentloaded' })
        await expect(page.getByRole('heading', { name: screen === 'quizzes' ? 'Quiz được giao' : 'Đề thi được giao', exact: true })).toBeVisible()
        await expect(page.getByRole('table')).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
        await page.screenshot({ path: testInfo.outputPath(`${screen}-${width}.png`), fullPage: true })
      }
      await page.goto(`/console/${area}/quizzes/${QUIZ_IDS.quiz}`, { waitUntil: 'domcontentloaded' })
      // Both ways of reading the quiz fit the screen: the A4 sheet scrolls inside its own box.
      await expect(page.locator('.exam-doc-sheet')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.screenshot({ path: testInfo.outputPath(`detail-paper-${width}.png`), fullPage: true })
      await page.getByRole('tab', { name: 'Danh sách', exact: true }).click()
      // It follows the words "Giải thích." on the same line.
      await expect(page.getByText('Giải thích được phép đọc')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.screenshot({ path: testInfo.outputPath(`detail-${width}.png`), fullPage: true })
      if (role === 'STAFF') {
        await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`, { waitUntil: 'domcontentloaded' })
        await waitForEditor(page)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
        await page.screenshot({ path: testInfo.outputPath(`editor-${width}.png`), fullPage: true })
      }
      expect(writes(state)).toEqual([])
      expect(state.pageErrors).toEqual([])
    })
  }
}

test('quiz list search, status filter and empty state keep their controls available', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  await page.goto('/console/staff/quizzes')
  const search = page.getByRole('searchbox')
  await search.fill('Không tồn tại')
  await expect(page.getByText('Không có kết quả phù hợp. Thử từ khóa hoặc bộ lọc khác.')).toBeVisible()
  await search.fill('Quiz được giao')
  await expect(page.getByRole('heading', { name: 'Quiz được giao', exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Lọc trạng thái/ }).click()
  await page.getByRole('option', { name: 'Đã xuất bản', exact: true }).click()
  await expect(page.getByText('Không có kết quả phù hợp. Thử từ khóa hoặc bộ lọc khác.')).toBeVisible()
  expect(writes(state)).toEqual([])
})

test('quiz rail add focuses the new question and dragging keeps saved and new question IDs in order', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`, { waitUntil: 'domcontentloaded' })
  const add = questionRail(page).getByRole('button', { name: 'Thêm câu hỏi', exact: true })
  await add.click()
  await expect(questionStem(page)).toBeFocused()
  await questionStem(page).fill('Câu mới kéo lên đầu')
  for (const letter of ['A', 'B', 'C', 'D']) await page.getByLabel(`Lựa chọn ${letter}`, { exact: true }).fill(`Đáp án ${letter}`)
  await page.getByLabel('Đánh dấu lựa chọn A là đáp án đúng', { exact: true }).last().check()
  await dragQuestionCell(page, railQuestion(page, 2), railQuestion(page, 1))
  await expect(page.locator('[data-exam-item]', { hasText: /^Câu 1\. Câu mới kéo lên đầu/ })).toBeVisible()
  await expect(page.locator('[data-exam-item]', { hasText: /^Câu 2\. Câu hỏi được phân công/ })).toBeVisible()
  await saveEditor(page)
  await expect(page.getByRole('heading', { name: 'Bài kiểm tra', exact: true })).toBeVisible()
  const order = writes(state).find(request => request.path.endsWith('/questions/order'))
  expect(order?.body.questionIds).toEqual([state.questions[0].id, QUIZ_IDS.question])
  expect(state.questions[0].questionText).toBe('Câu mới kéo lên đầu')
  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`)
  await railQuestion(page, 1).click()
  await expect(questionStem(page)).toHaveAttribute('data-value', 'Câu mới kéo lên đầu')
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

test('quiz keyboard reorder preserves content, omits empty new questions and handles reorder 403', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  state.questions.push({ ...state.questions[0], id: '60000000-0000-0000-0000-000000000009', sequence: 2, questionText: 'Câu thứ hai' })
  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`)
  await railQuestion(page, 2).press('ArrowUp')
  await expect(page.locator('[data-exam-item]', { hasText: /^Câu 1\. Câu thứ hai/ })).toBeVisible()
  await page.getByRole('button', { name: 'Thêm câu hỏi', exact: true }).last().click()
  state.denyNextOrder = true
  await saveEditor(page)
  await expect(page.getByText('Không có quyền sắp xếp câu hỏi.', { exact: true })).toBeVisible()
  await expect(page.locator('[data-exam-item]', { hasText: /^Câu 1\. Câu thứ hai/ })).toBeVisible()
  expect(writes(state).filter(request => request.path.endsWith('/questions/order'))).toHaveLength(1)
  expect(state.questions[0].id).toBe(QUIZ_IDS.question)
  await saveEditor(page)
  await expect(page.getByRole('heading', { name: 'Bài kiểm tra', exact: true })).toBeVisible()
  expect(state.questions.map(question => question.questionText)).toEqual(['Câu thứ hai', 'Câu hỏi được phân công'])
  expect(state.questions).toHaveLength(2)
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

test('quiz with attempts locks question creation and reordering', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  state.quizzes[0].attemptCount = 1
  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`)
  await expect(railQuestion(page, 1)).toBeVisible()
  await expect(questionRail(page).getByRole('button', { name: 'Thêm câu hỏi', exact: true })).toHaveCount(0)
  await expect(railQuestion(page, 1)).not.toHaveAttribute('draggable', 'true')
  await railQuestion(page, 1).click()
  await expect(page.getByRole('button', { name: /Đưa câu hỏi/ })).toHaveCount(0)
  await expect(questionStem(page)).toHaveCount(0)
  expect(writes(state)).toEqual([])
})

test('exam workspace moves a question up inside its section and persists the order on save', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  state.questions.push({ ...state.questions[0], id: '60000000-0000-0000-0000-000000000009', sequence: 2, questionText: 'Câu thi thứ hai' })
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.goto(`/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`, { waitUntil: 'domcontentloaded' })
  await waitForEditor(page)
  await page.getByRole('navigation').getByRole('button', { name: /^Câu 2(,|$)/ }).click()
  await expect(page.getByRole('textbox', { name: 'Nội dung câu hỏi', exact: true })).toHaveAttribute('data-value', 'Câu thi thứ hai')
  await page.getByRole('button', { name: 'Đưa câu hỏi lên', exact: true }).click()
  await expect(page.getByRole('article', { name: 'Câu 1' })).toBeVisible()
  await expect(page.locator('[data-exam-item]', { hasText: /Câu 1\. Câu thi thứ hai/ })).toHaveAttribute('data-quiz-selected', '')
  await expect(page.getByRole('textbox', { name: 'Nội dung câu hỏi', exact: true })).toHaveAttribute('data-value', 'Câu thi thứ hai')
  await saveEditor(page)
  await expect(page.getByRole('heading', { name: 'Bài kiểm tra', exact: true })).toBeVisible()
  expect(writes(state).find(request => request.path.endsWith('/questions/order'))?.body.questionIds).toEqual(['60000000-0000-0000-0000-000000000009', QUIZ_IDS.question])
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

test('a mock exam question opens from the paper and live stem edits survive saving', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  const editUrl = `/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`
  const revised = 'Nội dung câu hỏi đã cập nhật'
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.goto(editUrl, { waitUntil: 'domcontentloaded' })
  await waitForEditor(page)

  const question = page.locator('[data-exam-item]', { hasText: /^Câu 1\. / })
  const side = page.getByRole('complementary', { name: 'Câu 1', exact: true })
  const stem = side.getByRole('textbox', { name: 'Nội dung câu hỏi', exact: true })
  await expect(side).toHaveCount(0)
  await question.click()
  await expect(question).toHaveAttribute('data-quiz-selected', '')
  await expect(side).toBeVisible()
  await expect(stem).toHaveAttribute('data-value', state.questions[0].questionText)
  await stem.fill(revised)
  await expect(question).toContainText(revised)

  await page.getByRole('button', { name: 'Thu về trong console', exact: true }).click()
  await expect(stem).toHaveAttribute('data-value', revised)
  await expect(question).toContainText(revised)
  // The settings open in a dialog over the editor: the question beside the sheet stays as it is.
  await openEditorSettings(page)
  await expect(editorSettings(page).getByRole('textbox', { name: 'Tên đề', exact: true })).toBeVisible()
  await closeEditorSettings(page)
  await question.click()
  await expect(stem).toHaveAttribute('data-value', revised)
  await side.getByRole('button', { name: 'Đóng', exact: true }).click()
  await expect(side).toHaveCount(0)
  // The assistant came back beside the sheet; put it away, or on the narrower screen it lies over the editor.
  await page.getByRole('button', { name: 'Trợ lý AI', exact: true }).click()
  await page.setViewportSize({ width: 1100, height: 950 })
  await question.click()
  const drawer = page.getByRole('dialog', { name: 'Câu 1', exact: true })
  await expect(drawer.getByRole('textbox', { name: 'Nội dung câu hỏi', exact: true })).toHaveAttribute('data-value', revised)
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)

  await saveEditor(page)
  await expect(page.getByRole('heading', { name: 'Bài kiểm tra', exact: true })).toBeVisible()
  await page.goto(editUrl, { waitUntil: 'domcontentloaded' })
  await expect(question).toContainText(revised)
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('a draft question is typed over on the paper: its words reach the draft, the rest of the sheet refuses typing', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  const editUrl = `/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`
  const original = state.questions[0].questionText
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.goto(editUrl, { waitUntil: 'domcontentloaded' })
  await waitForEditor(page)

  const question = page.locator('[data-exam-item]', { hasText: /^Câu 1\. / })
  const side = page.getByRole('complementary', { name: 'Câu 1', exact: true })
  const stem = side.getByRole('textbox', { name: 'Nội dung câu hỏi', exact: true })
  const fields = () => side.locator('textarea, input, [contenteditable=true]').evaluateAll((items) => items.map((item) => (item instanceof HTMLInputElement || item instanceof HTMLTextAreaElement ? item.value : item.getAttribute('data-value') ?? '')))
  await question.click()
  await expect(stem).toHaveAttribute('data-value', original)

  // Words typed on the sheet go to the draft, and the caret stays where it was for the next ones.
  await page.keyboard.press('End')
  await page.keyboard.type(' thêm')
  await expect(stem).toHaveAttribute('data-value', `${original} thêm`)
  await page.keyboard.type(' chữ')
  await expect(stem).toHaveAttribute('data-value', `${original} thêm chữ`)
  await expect(page.getByText('Chưa lưu', { exact: true })).toBeVisible()

  // The number is not the author's to type over.
  await page.keyboard.press('Home')
  await page.keyboard.type('Z')
  await expect(question).toHaveText(`Câu 1. ${original} thêm chữ`)
  await expect(page.getByRole('status').filter({ hasText: 'Trên trang giấy chỉ gõ được vào nội dung câu hỏi' })).toBeVisible()
  await page.keyboard.press('End')
  await page.keyboard.type('.')
  await expect(stem).toHaveAttribute('data-value', `${original} thêm chữ.`)

  // Enter breaks the line inside the stem; the question stays one question and the caret stays on its new line.
  await page.keyboard.press('Enter')
  await page.keyboard.type('dòng hai')
  await expect(stem).toHaveAttribute('data-value', `${original} thêm chữ.\ndòng hai`)
  await expect(page.locator('[data-exam-item]')).toHaveCount(state.questions.length)

  // A question stores no italics. Bold is stored, as the tag a question's text carries, and undo takes it back.
  await page.keyboard.press('Shift+ArrowLeft')
  await page.keyboard.press('Control+i')
  await expect(question.locator('em')).toHaveCount(0)
  await page.keyboard.press('Control+b')
  await expect(stem).toHaveAttribute('data-value', `${original} thêm chữ.\ndòng ha<b>i</b>`)
  await page.keyboard.press('Control+z')
  await expect(stem).toHaveAttribute('data-value', `${original} thêm chữ.\ndòng hai`)

  // An option is typed over the same way.
  await page.locator('[data-label="A"]', { hasText: 'Lựa chọn A' }).click()
  await page.keyboard.press('End')
  await page.keyboard.type(' mới')
  await expect.poll(fields).toContain('Lựa chọn A mới')

  // What the panel changes is written onto the sheet.
  await stem.fill('Viết lại từ bảng bên')
  await expect(question).toHaveText('Câu 1. Viết lại từ bảng bên')

  await saveEditor(page)
  await expect(page.getByRole('heading', { name: 'Bài kiểm tra', exact: true })).toBeVisible()
  await page.goto(editUrl, { waitUntil: 'domcontentloaded' })
  await expect(question).toHaveText('Câu 1. Viết lại từ bảng bên')
  await expect(page.locator('[data-label="A"]', { hasText: 'Lựa chọn A mới' })).toBeVisible()
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('typing on the paper writes back only what was typed: formulas, marks and the other options stay as stored', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  const stemText = 'Cho $x^2+1$ và $$\\int_0^1 x\\,dx$$, chất $\\ce{H2O}$ giá 5\\$ khi a < b, <u>gạch</u> và <b>đậm</b>\ndòng hai'
  const optionTexts = ['$\\frac{1}{2}$ đơn vị', '<u>x</u> và y < 2']
  state.questions[0].questionText = stemText
  state.questions[0].options.forEach((option, index) => { option.text = optionTexts[index] })
  const editUrl = `/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.goto(editUrl, { waitUntil: 'domcontentloaded' })
  await waitForEditor(page)

  const question = page.locator('[data-exam-item]', { hasText: /^Câu 1\. / })
  const side = page.getByRole('complementary', { name: 'Câu 1', exact: true })
  const stem = side.getByRole('textbox', { name: 'Nội dung câu hỏi', exact: true })
  const fields = () => side.locator('textarea, input, [contenteditable=true]').evaluateAll((items) => items.map((item) => (item instanceof HTMLInputElement || item instanceof HTMLTextAreaElement ? item.value : item.getAttribute('data-value') ?? '')))
  // The end of the stem's last line.
  const box = (await question.boundingBox())!
  await question.click({ position: { x: box.width - 4, y: box.height - 4 } })
  await expect(stem).toHaveAttribute('data-value', stemText)
  await page.keyboard.type('x')
  await expect(stem).toHaveAttribute('data-value', `${stemText}x`)
  expect(await fields()).toEqual(expect.arrayContaining(optionTexts))

  await page.locator('[data-label="B"]').click()
  await page.keyboard.press('End')
  await page.keyboard.type('z')
  await expect.poll(fields).toContain(`${optionTexts[1]}z`)
  await expect(stem).toHaveAttribute('data-value', `${stemText}x`)
  expect(await fields()).toContain(optionTexts[0])

  await saveEditor(page)
  await expect(page.getByRole('heading', { name: 'Bài kiểm tra', exact: true })).toBeVisible()
  expect(state.questions[0].questionText).toBe(`${stemText}x`)
  expect(state.questions[0].options.map((option) => option.text)).toEqual([optionTexts[0], `${optionTexts[1]}z`])
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('the paper takes no typing where it could not write the words back as stored, or where nothing may change', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  // Bold written as **…** and a formula inside an underline: the sheet would spell both another way.
  const stemText = 'Chọn **đáp án** đúng với <u>a $x$ b</u>'
  state.questions[0].questionText = stemText
  const editUrl = `/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.goto(editUrl, { waitUntil: 'domcontentloaded' })
  await waitForEditor(page)

  const sheet = page.locator('.exam-doc-content')
  const question = page.locator('[data-exam-item]', { hasText: /^Câu 1\. / })
  const side = page.getByRole('complementary', { name: 'Câu 1', exact: true })
  const stem = side.getByRole('textbox', { name: 'Nội dung câu hỏi', exact: true })
  const refused = page.getByRole('status').filter({ hasText: 'Trên trang giấy chỉ gõ được vào nội dung câu hỏi' })
  await expect(sheet).toHaveAttribute('contenteditable', 'true')
  const formula = question.locator('[data-math]')
  await expect(formula).toBeVisible()
  await expect(formula.locator('[data-math-pending]')).toHaveCount(0)
  const before = await question.textContent()
  await question.click()
  await page.keyboard.press('End')
  await page.keyboard.type('x')
  await expect(refused).toBeVisible()
  await expect(question).toHaveText(before!)
  await expect(stem).toHaveAttribute('data-value', stemText)
  await expect(page.getByText('Chưa lưu', { exact: true })).toHaveCount(0)
  // Its panel still changes it, and the sheet shows the change.
  await stem.fill('Viết lại ở bảng bên')
  await expect(question).toHaveText('Câu 1. Viết lại ở bảng bên')

  // A published exam is read, not typed on.
  state.quizzes.find((quiz) => quiz.id === QUIZ_IDS.exam)!.status = 'PUBLISHED'
  await page.goto(editUrl, { waitUntil: 'domcontentloaded' })
  await waitForEditor(page)
  await expect(question).toBeVisible()
  await expect(sheet).toHaveAttribute('contenteditable', 'false')
  await question.click()
  await expect(side.getByRole('article', { name: 'Câu 1', exact: true })).toBeVisible()
  await expect(stem).toHaveCount(0)
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('a picture and a table on a sheet that takes typing stay as they are', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  const first = state.questions[0]
  first.imageUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
  state.questions.push({
    ...first, id: '60000000-0000-0000-0000-000000000777', sequence: 2, imageUrl: null,
    questionText: 'Cho bảng sau\n| x | y |\n|---|---|\n| 1 | 2 |',
    options: first.options.map((option, index) => ({ ...option, id: `table-option-${index}` })),
  })
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.goto(`/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`, { waitUntil: 'domcontentloaded' })
  await waitForEditor(page)

  const sheet = page.locator('.exam-doc-content')
  const refused = page.getByRole('status').filter({ hasText: 'Trên trang giấy chỉ gõ được vào nội dung câu hỏi' })
  await expect(sheet).toHaveAttribute('contenteditable', 'true')
  const picture = sheet.locator('img')
  await expect(picture).toHaveCount(1)
  await picture.click()
  await page.keyboard.press('Delete')
  await expect(refused).toBeVisible()
  await expect(picture).toHaveCount(1)
  await picture.dblclick()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // A stem that holds a table is changed in its panel: neither its words nor its cells take typing here.
  const cell = sheet.locator('td', { hasText: /^1$/ })
  await cell.click()
  await page.keyboard.type('9')
  await expect(cell).toHaveText('1')
  const withTable = page.locator('[data-exam-item]', { hasText: /^Câu 2\. / })
  await withTable.click()
  await page.keyboard.press('End')
  await page.keyboard.type('x')
  await expect(withTable).toHaveText('Câu 2. Cho bảng sau')
  // The picture's own question still takes typing in its stem.
  const withPicture = page.locator('[data-exam-item]', { hasText: /^Câu 1\. / })
  await withPicture.click()
  await page.keyboard.press('End')
  await page.keyboard.type('!')
  await expect(withPicture).toHaveText(`Câu 1. ${first.questionText}!`)
  await expect(page.locator('[data-exam-item]')).toHaveCount(2)
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('mobile question controls add and move questions without overflow', async ({ page }, testInfo) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  await page.setViewportSize({ width: 390, height: 950 })
  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Danh sách câu', exact: true }).click()
  await questionRail(page).getByRole('button', { name: 'Thêm câu hỏi', exact: true }).click()
  await expect(questionStem(page)).toBeFocused()
  await questionStem(page).fill('Câu hỏi vừa thêm')
  await page.getByRole('button', { name: 'Đưa câu hỏi lên', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Câu 1', exact: true })).toBeVisible()
  await expect(questionStem(page)).toHaveAttribute('data-value', 'Câu hỏi vừa thêm')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('question-controls-mobile.png'), fullPage: true })
  expect(writes(state)).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('mobile quiz type form and combined filters fit the current console layout', async ({ page }, testInfo) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  await page.setViewportSize({ width: 390, height: 950 })
  await page.goto('/console/staff/quizzes/new')
  await expect(page.getByRole('dialog', { name: 'Tạo bài kiểm tra' })).toBeVisible()
  await select(page, 'Loại bài kiểm tra', 'Kiểm tra cuối bài')
  await select(page, 'Khóa học', 'Khóa được phân công')
  await select(page, 'Chương', 'Chương nháp')
  await select(page, 'Bài học', 'Bài nháp')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('quiz-type-form-mobile.png'), fullPage: true })
  await page.getByRole('dialog').getByRole('button', { name: 'Hủy', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await select(page, 'Lọc loại bài kiểm tra', 'Quiz nhanh')
  await select(page, 'Lọc trạng thái', 'Bản nháp')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('quiz-type-filters-mobile.png'), fullPage: true })
  expect(writes(state)).toEqual([])
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

test('a teacher reads an assigned course\'s content without skill suggestions, which are never fetched', async ({ page }) => {
  const state = await installQuizFixture(page, 'TEACHER')
  const suggestionRequests: string[] = []
  // Even a teacher who could label the subject: suggestions are authoring work, not teaching.
  await page.route('**/api/v1/question-bank/me/scopes', route =>
    route.fulfill({ json: { success: true, data: { administrator: true, authorSubjectIds: [], reviewerSubjectIds: [] } } }))
  await page.route('**/api/v1/authoring/**', route => {
    const url = new URL(route.request().url())
    if (!url.pathname.includes('skill-suggestions')) return route.fallback()
    suggestionRequests.push(`${route.request().method()} ${url.pathname}`)
    return route.fulfill({ json: { success: true, data: { courseId: QUIZ_IDS.course, run: null, suggestions: [] } } })
  })
  await page.goto('/console/teacher/courses')
  await page.getByRole('button', { name: /Khóa được phân công/ }).click()
  await expect(page.getByText('Chương nháp', { exact: true })).toBeVisible()
  await page.waitForLoadState('networkidle')

  await expect(page.getByRole('heading', { name: 'Gợi ý kỹ năng' })).toHaveCount(0)
  expect(suggestionRequests).toEqual([])
  expect(state.requests.filter(r => r.path.includes('skill-suggestions'))).toEqual([])
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

test('staff can review and replace a skill chip on a locked quiz', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  Object.assign(state.quizzes[0], { locked: true, attemptCount: 1 })
  const url = `**/api/v1/teacher/quizzes/${QUIZ_IDS.quiz}/labels`
  const first = {
    questionId: QUIZ_IDS.question, patternCode: 'MA.Q01', primarySkillCode: 'MA.S01',
    microSkillCode: null, state: 'LABELLED', source: 'JEV', confidence: 0.5, counts: false,
  }
  await page.route(url, route => route.fulfill({ json: { success: true, data: {
    labels: [first],
    patterns: [
      { code: 'MA.Q01', name: 'Phương trình', subject: 'Toán' },
      { code: 'MA.Q02', name: 'Hàm số', subject: 'Toán' },
    ],
    status: 'DONE', progress: '1/1',
  } } }))
  await page.route(`${url}/${QUIZ_IDS.question}`, route => {
    expect(route.request().postDataJSON()).toEqual({ patternCode: 'MA.Q02' })
    return route.fulfill({ json: { success: true, data: {
      ...first, patternCode: 'MA.Q02', primarySkillCode: 'MA.S02', source: 'MANUAL', confidence: null, counts: true,
    } } })
  })

  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`)
  await page.locator('[data-exam-item]', { hasText: /^Câu 1\. / }).click()
  await expect(page.getByText('MA.S01 · Chờ duyệt', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Sửa nhãn' }).click()
  await page.getByLabel('Dạng câu để gắn kỹ năng').selectOption('MA.Q02')
  await page.getByRole('button', { name: 'Lưu nhãn' }).click()
  await expect(page.getByText('MA.S02', { exact: true })).toBeVisible()
})
