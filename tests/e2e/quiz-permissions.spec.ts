import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { expect, test, type Page } from '@playwright/test'
import { closeEditorSettings, editorSettings, installQuizFixture, openEditorSettings, publishEditor, QUIZ_IDS, quizSheet, quizToken, retypeSheetStem,
  saveEditor, sheetQuestionLines, sheetSaves, waitForEditor, writeSheetQuestion } from './quiz-permissions-fixture'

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
    // A server answer that leaves out the quiz as saved is not taken for a save.
    if (mode === 'invalid-response') await page.route(`**/api/v1/teacher/quizzes/${QUIZ_IDS.quiz}/sheet`, route => {
      if (route.request().method() !== 'PUT') return route.fallback()
      return route.fulfill({ json: { success: true, data: { content: route.request().postDataJSON().content, version: 1, ids: {}, editor: null } } })
    })
    await page.goto(`/console/staff/placements/${QUIZ_IDS.quiz}/edit`)
    await waitForEditor(page)
    if (mode !== 'unchanged') await retypeSheetStem(page, 1, 'Câu hỏi được phân công', 'Câu hỏi vừa chỉnh sửa')
    await publishEditor(page)
    if (mode === 'invalid-response') {
      await expect(page.getByText('Trang đề chưa lưu được. Xem thông báo dưới trang giấy rồi thử lại.', { exact: true })).toBeVisible()
      await expect(page.getByText('Không lưu được trang đề.', { exact: true })).toBeVisible()
      expect(writes(state).some(r => r.path.endsWith('/publish'))).toBe(false)
      expect(state.questions[0].questionText).toBe('Câu hỏi được phân công')
    } else {
      await expect(page.getByRole('table').getByText('Đã xuất bản', { exact: true })).toBeVisible()
      expect(writes(state).some(r => r.path.endsWith('/publish'))).toBe(true)
      // The sheet sends a question's words only when they changed, and never a difficulty.
      const rewritten = sheetSaves(state, QUIZ_IDS.quiz).flatMap(save => save.body.questions as Array<{ id?: string; question?: object }>)
        .filter(item => item.question)
      expect(rewritten.filter(item => Object.hasOwn(item.question!, 'difficulty'))).toEqual([])
      if (mode === 'edited') {
        expect(rewritten.at(-1)).toMatchObject({ id: QUIZ_IDS.question, question: { questionText: 'Câu hỏi vừa chỉnh sửa', questionType: 'SINGLE_CHOICE' } })
        expect(state.questions[0].questionText).toBe('Câu hỏi vừa chỉnh sửa')
      } else {
        expect(rewritten).toEqual([])
      }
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
    // Every kind is written on its sheet: the question with its right option marked, and no type to pick.
    const line = sheetQuestionLines(page).first()
    await expect(line).toHaveText('Câu 1. Câu hỏi được phân công')
    await expect(quizSheet(page).locator('[data-choice-grid] [data-exam-correct="true"]')).toHaveCount(1)
    await expect(quizSheet(page).locator('[data-choice-grid] [data-exam-correct="true"]')).toContainText('Lựa chọn A')
    await expect(page.getByRole('button', { name: new RegExp(`${label}$`) })).toHaveCount(0)
    // Opening the draft writes its first sheet, which names the question by id alone: nothing of it is rewritten.
    await expect.poll(() => sheetSaves(state, id).length).toBe(1)
    expect(sheetSaves(state, id)[0].body.questions).toEqual([{ id: QUIZ_IDS.question }])
    expect(state.questions[0]).toMatchObject({ questionType: 'SINGLE_CHOICE', correctLabels: 'A' })
    expect(writes(state)).toHaveLength(1)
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
      await expect(sheetQuestionLines(page).first()).toHaveText('Câu 1. Câu hỏi được phân công')
      await expect(page.getByRole('button', { name: /Dạng đáp án$|Loại câu hỏi$/ })).toHaveCount(0)
      await expect.poll(() => sheetSaves(state, id).length).toBe(1)
      await saveEditor(page)
      await expect(page.getByRole('heading', { name: 'Bài kiểm tra', exact: true })).toBeVisible()
      expect(JSON.stringify(state.questions[0])).toBe(original)
    }
    // Each sheet read the question back as it is stored, so each save named it by id alone.
    const saved = [...sheetSaves(state, QUIZ_IDS.quiz), ...sheetSaves(state, QUIZ_IDS.exam)].map(save => save.body.questions)
    expect(saved.length).toBeGreaterThanOrEqual(2)
    for (const questions of saved) expect(questions).toEqual([{ id: QUIZ_IDS.question }])
    expect(writes(state).some(request => request.path.includes('/questions'))).toBe(false)
    expect(state.pageErrors).toEqual([])
  })
}

test('a part keeps its title, subject and suggested minutes through the sheet saves', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  state.sections = [{ id: 'section-math', parentId: null, title: 'Toán học', sequence: 1, categoryId: 'category-1', categoryName: 'Toán',
    suggestedMinutes: 30, questionCount: 1, firstQuestion: 1, lastQuestion: 1, children: [] }]
  state.questions[0].sectionId = 'section-math'
  await page.goto(`/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`)
  await waitForEditor(page)
  // The sheet prints the heading in capitals and writes nothing else of the part: opening the draft changes none of it.
  const heading = quizSheet(page).locator('[data-exam-part="section-math"]')
  await expect(heading).toHaveText('TOÁN HỌC')
  await expect.poll(() => sheetSaves(state, QUIZ_IDS.exam).length).toBe(1)
  expect(sheetSaves(state, QUIZ_IDS.exam)[0].body.sections).toMatchObject([{ id: 'section-math', title: 'Toán học', categoryId: 'category-1',
    suggestedMinutes: 30, fromQuestion: 1, toQuestion: 1 }])
  await retypeSheetStem(page, 1, 'Câu hỏi được phân công', 'Câu hỏi đã sửa')
  await expect.poll(() => state.questions[0].questionText).toBe('Câu hỏi đã sửa')
  expect(state.sections).toMatchObject([{ id: 'section-math', title: 'Toán học', categoryId: 'category-1', suggestedMinutes: 30 }])
  expect(state.questions[0].sectionId).toBe('section-math')
  // A heading typed over is the part's new title.
  await heading.click()
  await page.keyboard.press('End')
  await page.keyboard.type(' NÂNG CAO')
  await expect.poll(() => state.sections[0]?.title).toBe('TOÁN HỌC NÂNG CAO')
  expect(state.sections).toMatchObject([{ id: 'section-math', categoryId: 'category-1', suggestedMinutes: 30 }])
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

// An open create dialog hides the page behind it from the accessibility tree, so only one of the two scopes offers the field.
async function select(page: Page, label: string, option: string) {
  const scope = page.locator('main').or(page.getByRole('dialog', { name: /^Tạo / }))
  await scope.getByRole('button', { name: new RegExp(`${label}$`) }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
  // A menu still fading out stays stuck open if another menu or dialog opens over it, so wait as a person would.
  await expect(page.locator('[data-hocluc-select-menu]')).toHaveCount(0)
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
    for (const action of ['Xem nội dung', 'Gắn kỹ năng và micro skill', 'Chỉnh sửa', 'Xuất bản', 'Sao chép thành bản nháp', 'Xóa quiz']) {
      await expect(row.getByRole('button', { name: action, exact: true })).toBeVisible()
    }
    // Only the exam list opens a paper from its title.
    await expect(row.getByRole('button', { name: 'Quiz được giao', exact: true })).toHaveCount(0)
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
    await writeSheetQuestion(page, 'Câu mới', ['Nội dung A', 'Nội dung B', 'Nội dung C', 'Nội dung D'], 0)
    await saveEditor(page)
    await expect(page.getByRole('row').filter({ has: page.getByRole('heading', { name: `Quiz mới ${role}`, exact: true }) })).toBeVisible()
    expect(writes(state).find(r => r.path === '/api/v1/teacher/quizzes')?.body).toMatchObject({ type: 'QUICK', lessonId: QUIZ_IDS.lesson, showAnswers: true })
    expect(state.questions.map(question => [question.questionText, question.correctLabels])).toEqual([['Câu hỏi được phân công', 'A'], ['Câu mới', 'A']])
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
    if (screen === 'quizzes') {
      // The list's settings: the rules stay locked once learners have sat it, answer review still changes.
      await row.getByRole('button', { name: 'Thiết lập' }).click()
      const settings = page.getByRole('dialog', { name: 'Thiết lập bài kiểm tra' })
      await expect(settings.getByLabel('Điểm đạt (%)')).toBeDisabled()
      await settings.getByText('Cho phép xem đáp án sau khi nộp', { exact: true }).click()
      await expect(settings.getByRole('checkbox', { name: 'Cho phép xem đáp án sau khi nộp' })).toBeChecked()
      await settings.getByRole('button', { name: 'Lưu' }).click()
    } else {
      // An exam's switch is on its content page, beside the questions and their answers.
      await expect(row.getByRole('button', { name: 'Cấu hình xem đáp án' })).toHaveCount(0)
      await row.getByRole('button', { name: 'Mở đề', exact: true }).click()
      const answers = page.getByRole('checkbox', { name: 'Cho phép xem đáp án sau khi nộp' })
      await expect(answers).not.toBeChecked()
      await page.getByText('Cho phép xem đáp án sau khi nộp', { exact: true }).click()
      await expect(page.getByRole('status').filter({ hasText: 'Đã lưu cấu hình xem đáp án.' })).toBeVisible()
      await expect(answers).toBeChecked()
      await page.reload()
      await expect(answers).toBeChecked()
    }
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(writes(state)).toMatchObject([{ method: 'PUT', path: `/api/v1/teacher/quizzes/${quiz.id}`, body: { showAnswers: true } }])
    expect(Object.keys(writes(state)[0].body)).toEqual(['showAnswers'])
    expect(quiz.status).toBe('PUBLISHED')
  })
}

const examUrl = `/console/staff/mock-exams/${QUIZ_IDS.exam}`
const copyId = '50000000-0000-0000-0000-000000000005'
const examTitle = (page: Page) => page.getByRole('row').getByRole('button', { name: 'Đề thi được giao', exact: true })
const openExam = (page: Page) => page.getByRole('row').filter({ hasText: 'Đề thi được giao' }).getByRole('button', { name: 'Mở đề', exact: true })
const answerSwitch = (page: Page) => page.getByRole('checkbox', { name: 'Cho phép xem đáp án sau khi nộp' })

for (const from of ['title', 'action'] as const) {
  test(`opening a draft exam from its ${from} goes straight to the editor, which has the answer setting`, async ({ page }) => {
    const state = await installQuizFixture(page, 'STAFF')
    await page.goto('/console/staff/mock-exams')
    for (const old of ['Xem nội dung', 'Chỉnh sửa', 'Tạo bản nháp sửa', 'Cấu hình xem đáp án']) {
      await expect(page.getByRole('button', { name: old, exact: true })).toHaveCount(0)
    }
    await (from === 'title' ? examTitle(page) : openExam(page)).click()
    await expect(page).toHaveURL(`${examUrl}/edit`)
    await waitForEditor(page)
    await openEditorSettings(page)
    await expect(answerSwitch(page)).toBeEnabled()
    expect(writes(state).some(r => r.path.endsWith('/duplicate'))).toBe(false)
    expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
  })
}

for (const [kind, change] of [
  ['published', { status: 'PUBLISHED' }], ['archived', { status: 'ARCHIVED' }], ['already sat', { attemptCount: 1 }],
] as const) {
  test(`opening an exam that is ${kind} only reads it; the copy is made on request`, async ({ page }) => {
    const state = await installQuizFixture(page, 'STAFF')
    const exam = state.quizzes[1]
    Object.assign(exam, change)
    const status = exam.status
    await page.goto('/console/staff/mock-exams')
    await examTitle(page).click()
    await expect(page).toHaveURL(examUrl)
    const copy = page.getByRole('button', { name: 'Tạo bản nháp sửa', exact: true })
    await expect(copy).toBeVisible()
    await expect(answerSwitch(page)).toHaveCount(status === 'ARCHIVED' ? 0 : 1)
    // It is an address: a reload stays on it and Back returns to the list.
    await page.reload()
    await expect(copy).toBeVisible()
    await page.goBack()
    await expect(examTitle(page)).toBeVisible()
    await openExam(page).click()
    await expect(copy).toBeVisible()
    expect(writes(state)).toEqual([])
    await copy.click()
    await expect(page).toHaveURL(`/console/staff/mock-exams/${copyId}/edit`)
    await waitForEditor(page)
    expect(writes(state).filter(r => r.path.endsWith('/duplicate'))).toHaveLength(1)
    expect(writes(state).filter(r => r.path.includes(exam.id) && !r.path.endsWith('/duplicate'))).toEqual([])
    expect(exam.status).toBe(status)
    await saveEditor(page)
    await expect(page).toHaveURL('/console/staff/mock-exams')
    expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
  })
}

test('an exam hidden from the list is still changed through a copy after it was read', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  state.quizzes[1].status = 'PUBLISHED'
  await page.goto('/console/staff/mock-exams')
  await page.getByRole('button', { name: 'Ẩn đề', exact: true }).click()
  await expect(page.getByRole('row').getByText('Bản nháp', { exact: true })).toBeVisible()
  for (let visit = 0; visit < 2; visit++) {
    await openExam(page).click()
    await expect(page.getByRole('button', { name: 'Tạo bản nháp sửa', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Quay lại danh sách', exact: true }).click()
  }
  expect(writes(state).map(r => r.path.split('/').at(-1))).toEqual(['unpublish'])
})

test('a refused write on the exam content page is reported and changes nothing', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  state.quizzes[1].status = 'PUBLISHED'
  await page.goto(examUrl)
  const refused = page.getByRole('alert').filter({ hasText: 'Không có quyền ghi quiz.' })
  state.denyNextWrite = true
  await page.getByText('Cho phép xem đáp án sau khi nộp', { exact: true }).click()
  await expect(refused).toBeVisible()
  await expect(answerSwitch(page)).not.toBeChecked()
  await page.reload()
  await expect(answerSwitch(page)).toBeVisible()
  state.denyNextWrite = true
  await page.getByRole('button', { name: 'Tạo bản nháp sửa', exact: true }).click()
  await expect(refused).toBeVisible()
  await expect(page).toHaveURL(examUrl)
  expect(state.quizzes).toHaveLength(3)
})

test('a role that only reads quizzes opens an exam without any write control', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  // No role reads the exam list without writing today, so the write permission is taken from the module that grants it.
  const source = readFileSync('src/lib/permissions.ts', 'utf8')
  expect(source).toContain("'QUIZ_WRITE',")
  const { outputText } = ts.transpileModule(source.replaceAll("'QUIZ_WRITE',", ''),
    { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext } })
  await page.route('**/src/lib/permissions.ts*', route => route.fulfill({ contentType: 'text/javascript', body: outputText }))
  await page.goto('/console/staff/mock-exams')
  await expect(page.getByRole('button', { name: 'Tạo đề', exact: true })).toHaveCount(0)
  await expect(page.getByRole('row').filter({ hasText: 'Đề thi được giao' }).getByRole('button'))
    .toHaveText(['Đề thi được giao', ''])
  // Even a draft is only read.
  await openExam(page).click()
  await expect(page).toHaveURL(examUrl)
  await expect(page.getByText('Chế độ xem', { exact: true })).toBeVisible()
  await expect(page.locator('.exam-doc-sheet')).toBeVisible()
  await expect(page.getByRole('button', { name: /Tạo bản nháp sửa|Chỉnh sửa/ })).toHaveCount(0)
  await expect(answerSwitch(page)).toHaveCount(0)
  expect(writes(state)).toEqual([])
})

test('a lesson quiz read on its own page gets no exam controls', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  for (const screen of ['quizzes', 'mock-exams']) {
    await page.goto(`/console/staff/${screen}/${QUIZ_IDS.quiz}`)
    await expect(page.locator('.exam-doc-sheet')).toBeVisible()
    await expect(page.getByRole('button', { name: /Tạo bản nháp sửa|Chỉnh sửa/ })).toHaveCount(0)
    await expect(answerSwitch(page)).toHaveCount(0)
  }
  expect(writes(state)).toEqual([])
})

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
  ['QUICK', 'NO_ATTEMPTS_LEFT', 'Đã hết lượt làm bài'],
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
  await waitForEditor(page)
  // Opening the draft writes its first sheet; the refused write comes after it.
  await expect.poll(() => writes(state).length).toBe(1)
  await openEditorSettings(page)
  await page.getByLabel('Tên bài kiểm tra', { exact: true }).fill('Bị từ chối')
  await closeEditorSettings(page)
  state.denyNextWrite = true
  await saveEditor(page)
  await expect(page.getByText('Không có quyền ghi quiz.', { exact: true })).toBeVisible()
  expect(writes(state)).toHaveLength(2)
  expect(state.quizzes[0].title).toBe('Quiz được giao')
  expect(state.unmatched).toEqual([]); expect(state.pageErrors).toEqual([])
})

test('a late save after the role changed is discarded and sends no follow-up question writes', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`)
  await waitForEditor(page)
  // Opening the draft writes its first sheet; the late save comes after it.
  await expect.poll(() => writes(state).length).toBe(1)
  await openEditorSettings(page)
  await page.getByLabel('Tên bài kiểm tra', { exact: true }).fill('Đang lưu')
  await closeEditorSettings(page)
  let release!: () => void
  state.writeGate = new Promise<void>(resolve => { release = resolve })
  await saveEditor(page)
  await expect.poll(() => writes(state).length).toBe(2)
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
  expect(writes(state)).toHaveLength(2)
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
        // Opening the draft writes its first sheet, and nothing else is written.
        await expect.poll(() => sheetSaves(state, QUIZ_IDS.quiz).length).toBe(1)
      }
      expect(writes(state).filter(request => !request.path.endsWith('/sheet'))).toEqual([])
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

test('a question added from the rail is written on the sheet and kept after reload', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`, { waitUntil: 'domcontentloaded' })
  await waitForEditor(page)
  // The rail's add writes a new "Câu 2." on the sheet, after the questions there are.
  await questionRail(page).getByRole('button', { name: 'Thêm câu hỏi', exact: true }).click()
  await expect(sheetQuestionLines(page)).toHaveText(['Câu 1. Câu hỏi được phân công', /^Câu 2\.\s*$/])
  await writeSheetQuestion(page, 'Câu mới thêm', ['Đáp án A', 'Đáp án B', 'Đáp án C', 'Đáp án D'], 1)
  await saveEditor(page)
  await expect(page.getByRole('heading', { name: 'Bài kiểm tra', exact: true })).toBeVisible()
  expect(state.questions.map(question => [question.questionText, question.correctLabels])).toEqual([['Câu hỏi được phân công', 'A'], ['Câu mới thêm', 'B']])
  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`)
  await expect(sheetQuestionLines(page)).toHaveText(['Câu 1. Câu hỏi được phân công', 'Câu 2. Câu mới thêm'])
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
  // The sheet reads the question back as stored: its first save names it by id alone.
  await expect.poll(() => sheetSaves(state, QUIZ_IDS.exam).length).toBe(1)
  expect(sheetSaves(state, QUIZ_IDS.exam)[0].body.questions).toEqual([{ id: QUIZ_IDS.question }])

  const question = sheetQuestionLines(page).first()
  await expect(question.locator('[data-math]').first()).toBeVisible()
  // The end of the stem's last line.
  const box = (await question.boundingBox())!
  await question.click({ position: { x: box.width - 4, y: box.height - 4 } })
  await page.keyboard.press('End')
  await page.keyboard.type('x')
  const options = quizSheet(page).locator('[data-choice-grid]').first().locator('.exam-choice-body')
  await options.nth(1).click()
  await page.keyboard.press('End')
  await page.keyboard.type('z')

  await saveEditor(page)
  await expect(page.getByRole('heading', { name: 'Bài kiểm tra', exact: true })).toBeVisible()
  expect(state.questions[0].questionText).toBe(`${stemText}x`)
  expect(state.questions[0].options.map((option) => option.text)).toEqual([optionTexts[0], `${optionTexts[1]}z`])
  // Opened again, the sheet shows the formulas as formulas and the words as typed.
  await page.goto(editUrl, { waitUntil: 'domcontentloaded' })
  await expect(sheetQuestionLines(page).first()).toContainText('dòng haix')
  await expect(sheetQuestionLines(page).first().locator('[data-math]').first()).toBeVisible()
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('a published exam is read on its paper, not typed on', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  state.quizzes.find((quiz) => quiz.id === QUIZ_IDS.exam)!.status = 'PUBLISHED'
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.goto(`/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`, { waitUntil: 'domcontentloaded' })
  await waitForEditor(page)
  const question = page.locator('[data-exam-item]', { hasText: /^Câu 1\. / })
  const side = page.getByRole('complementary', { name: 'Câu 1', exact: true })
  await expect(question).toBeVisible()
  await expect(page.locator('.exam-doc-content')).toHaveAttribute('contenteditable', 'false')
  await question.click()
  await expect(side.getByRole('article', { name: 'Câu 1', exact: true })).toBeVisible()
  await expect(side.getByRole('textbox', { name: 'Nội dung câu hỏi', exact: true })).toHaveCount(0)
  expect(writes(state)).toEqual([])
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('a picture and a table on a sheet that takes typing stay as they are', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  const first = state.questions[0]
  first.imageUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
  const tableText = 'Cho bảng sau\n| x | y |\n|---|---|\n| 1 | 2 |'
  state.questions.push({
    ...first, id: '60000000-0000-0000-0000-000000000777', sequence: 2, imageUrl: null, questionText: tableText,
    options: first.options.map((option, index) => ({ ...option, id: `table-option-${index}` })),
  })
  const editUrl = `/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.goto(editUrl, { waitUntil: 'domcontentloaded' })
  await waitForEditor(page)

  // The table written under "Câu 2.", not the answer key at the end of the sheet.
  const questionTable = () => sheetQuestionLines(page).filter({ hasText: /^Câu 2\./ }).locator('xpath=following-sibling::*[1]')
  await expect(quizSheet(page).locator('img')).toHaveCount(1)
  await expect(questionTable().locator('td', { hasText: /^1$/ })).toBeVisible()
  // The sheet reads both questions back as stored: its first save names them by id alone.
  await expect.poll(() => sheetSaves(state, QUIZ_IDS.exam).length).toBe(1)
  expect(sheetSaves(state, QUIZ_IDS.exam)[0].body.questions).toEqual([{ id: QUIZ_IDS.question }, { id: '60000000-0000-0000-0000-000000000777' }])
  // Words typed in the picture's question keep its picture, and the table's question stays as stored.
  const withPicture = sheetQuestionLines(page).filter({ hasText: /^Câu 1\./ })
  await withPicture.click()
  await page.keyboard.press('End')
  await page.keyboard.type('!')
  await expect.poll(() => state.questions[0].questionText).toBe(`${first.questionText}!`)
  expect(state.questions[0].imageUrl).toBe(first.imageUrl)
  expect(state.questions[1].questionText).toBe(tableText)
  // Words typed in a cell write the table back whole, its rule too, so it is still read as a table.
  await questionTable().locator('td', { hasText: /^2$/ }).click()
  await page.keyboard.press('End')
  await page.keyboard.type('0')
  await expect.poll(() => state.questions[1].questionText).toBe('Cho bảng sau\n| x | y |\n| --- | --- |\n| 1 | 20 |')
  // Opened again, the sheet still shows the picture and the table.
  await page.goto(editUrl, { waitUntil: 'domcontentloaded' })
  await expect(quizSheet(page).locator('img')).toHaveCount(1)
  await expect(questionTable().locator('td', { hasText: /^20$/ })).toBeVisible()
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('a shared passage keeps its lead, table, bold words and picture through the sheet saves', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  const picture = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
  state.groups = [{ id: 'group-1', sectionId: null, instruction: null, passage: 'Đọc bảng sau\n| a | b |\n|---|---|\n| 3 | 4 |\n<b>Chú ý</b> đơn vị',
    imageUrl: picture, sourcePage: null, sequence: 1, firstQuestion: 1, lastQuestion: 1, questionIds: [QUIZ_IDS.question] }]
  state.questions[0].groupId = 'group-1'
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.goto(`/console/staff/mock-exams/${QUIZ_IDS.exam}/edit`, { waitUntil: 'domcontentloaded' })
  await waitForEditor(page)
  const sheet = quizSheet(page)
  await expect(sheet.locator('td', { hasText: /^3$/ })).toBeVisible()
  await expect(sheet.locator('strong', { hasText: 'Chú ý' })).toBeVisible()
  await expect(sheet.locator('img')).toHaveCount(1)
  await expect(sheet.getByText('Dựa vào thông tin dưới đây để trả lời câu 1', { exact: true })).toBeVisible()
  // The passage goes back as the sheet shows it: a table with its rule, the bold words bold, and no words for its picture.
  // The lead printed for a passage without one is not stored as its lead.
  await expect.poll(() => sheetSaves(state, QUIZ_IDS.exam).length).toBe(1)
  const [sent] = sheetSaves(state, QUIZ_IDS.exam)[0].body.groups as Array<Record<string, unknown>>
  expect(sent).toEqual({ id: 'group-1', passage: 'Đọc bảng sau\n| a | b |\n| --- | --- |\n| 3 | 4 |\n<b>Chú ý</b> đơn vị' })
  expect(state.groups).toMatchObject([{ id: 'group-1', instruction: null, imageUrl: picture, questionIds: [QUIZ_IDS.question] }])
  expect(state.questions[0].groupId).toBe('group-1')
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('mobile question controls add a question on the sheet without overflow', async ({ page }, testInfo) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'STAFF')
  await page.setViewportSize({ width: 390, height: 950 })
  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`, { waitUntil: 'domcontentloaded' })
  await waitForEditor(page)
  // The list opens as a drawer; adding a question closes it on the new "Câu 2." of the sheet.
  await page.getByRole('button', { name: 'Hiện danh sách đề', exact: true }).click()
  await questionRail(page).getByRole('button', { name: 'Thêm câu hỏi', exact: true }).click()
  await expect(questionRail(page)).toHaveCount(0)
  await writeSheetQuestion(page, 'Câu hỏi vừa thêm', ['Một', 'Hai', 'Ba', 'Bốn'], 0)
  await expect.poll(() => state.questions.map(question => question.questionText)).toEqual(['Câu hỏi được phân công', 'Câu hỏi vừa thêm'])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('question-controls-mobile.png'), fullPage: true })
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

test('the panel beside a locked quiz shows the skill card, the options in one column and the wrong-option labels', async ({ page }, testInfo) => {
  const state = await installQuizFixture(page, 'STAFF')
  Object.assign(state.quizzes[0], { locked: true, attemptCount: 1 })
  const texts = ['ý kiến, quan điểm chính người viết đưa ra', 'tên bài viết', 'câu hỏi mở đầu', 'ví dụ minh họa']
  Object.assign(state.questions[0], {
    questionText: 'Luận điểm trong văn nghị luận là:', explanation: 'Luận điểm là ý kiến, quan điểm chính của người viết.',
    correctLabels: 'A',
    options: texts.map((text, index) => ({ id: `option-${'ABCD'[index]}`, label: 'ABCD'[index], sequence: index + 1, text, correct: index === 0 })),
  })
  const url = `**/api/v1/teacher/quizzes/${QUIZ_IDS.quiz}/labels`
  await page.route(url, route => route.fulfill({ json: { success: true, data: {
    labels: [{ questionId: QUIZ_IDS.question, patternCode: 'TV.Q05', primarySkillCode: 'TV.S03', microSkillCode: 'TV.M022',
      state: 'LABELLED', source: 'JEV', confidence: 0.9, counts: true }],
    patterns: [{ code: 'TV.Q05', name: 'Đọc hiểu nghị luận', subject: 'Tiếng Việt' }],
    status: 'DONE', progress: '1/1',
  } } }))
  await page.route(`${url}/options`, route => route.fulfill({ json: { success: true, data: texts.map((_, index) => ({
    questionId: QUIZ_IDS.question, optionId: `option-${'ABCD'[index]}`, sequence: index + 1, correct: index === 0,
    errorCode: index === 0 ? null : 'MAIN_IDEA', errorCodeName: index === 0 ? null : 'Nhầm ý chính với chi tiết',
    errorCodeConfidence: 0.8, microSkillCode: index === 0 ? null : 'TV.M022', microSkillName: index === 0 ? null : 'Xác định luận điểm',
    microSkillConfidence: 0.8, source: index === 0 ? null : 'JEV',
  })) } }))
  await page.route(`${url}/${QUIZ_IDS.question}/option-choices`, route => route.fulfill({ json: { success: true, data: {
    versionId: null, patternCode: 'TV.Q05', patternName: 'Đọc hiểu nghị luận',
    errorCodes: [{ code: 'MAIN_IDEA', nameVi: 'Nhầm ý chính với chi tiết', description: null }],
    microSkills: [{ code: 'TV.M022', nameVi: 'Xác định luận điểm', description: null }],
  } } }))

  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`)
  await page.locator('[data-exam-item]', { hasText: /^Câu 1\. / }).click()
  const panel = page.getByRole('article', { name: 'Câu 1', exact: true })
  await expect(panel.getByRole('region', { name: 'Nhãn kỹ năng', exact: true })).toContainText('TV.M022')
  const options = panel.getByRole('list', { name: 'Các lựa chọn', exact: true }).getByRole('listitem')
  await expect(options).toHaveCount(4)
  await expect(options.first()).toContainText('(Đáp án đúng)')
  // One column, whatever the width of the panel: B sits under A, not beside it.
  const [first, second] = [await options.nth(0).boundingBox(), await options.nth(1).boundingBox()]
  expect(second!.x).toBe(first!.x)
  expect(second!.y).toBeGreaterThan(first!.y)
  await panel.screenshot({ path: testInfo.outputPath('question-panel.png') })

  const wrongOptions = panel.getByRole('button', { name: 'Micro skill đáp án sai', exact: true })
  await wrongOptions.click()
  await expect(wrongOptions).toHaveAttribute('aria-expanded', 'true')
  await expect(panel.getByText('Nhầm ý chính với chi tiết')).toHaveCount(3)
  await page.mouse.move(0, 0)
  await panel.screenshot({ path: testInfo.outputPath('question-panel-options.png') })
  await expect(wrongOptions).toHaveAttribute('aria-expanded', 'true')
  expect(state.pageErrors).toEqual([])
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
