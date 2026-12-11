import { expect, test, type Page } from '@playwright/test'
import { installQuizFixture } from './quiz-permissions-fixture'

async function install(page: Page, role: 'STAFF' | 'TEACHER', author = role === 'STAFF') {
  const state = await installQuizFixture(page, role)
  let status = 'DRAFT'
  let version = 1
  let conflict = false
  let body: Record<string, unknown> = {}
  const calls: Array<{ method: string; path: string; body: Record<string, unknown> }> = []
  const detail = () => ({
    id: 'q-1',
    sourceCode: null,
    sourceTitle: null,
    sourceNumber: null,
    year: null,
    round: null,
    text: (body.question as { questionText?: string })?.questionText ?? '',
    passage: null,
    explanation: null,
    imageUrl: null,
    passageImageUrl: null,
    hasFigure: false,
    hasFormula: false,
    answerSource: 'NONE',
    reviewNeeded: false,
    reviewNotes: null,
    extractConfidence: null,
    label: null,
    reviewStatus: null,
    status,
    origin: 'MANUAL',
    difficulty: body.difficulty ?? 'TB',
    questionType: 'SINGLE_CHOICE',
    categoryId: 'category-1',
    categoryName: 'Toán học',
    headVersionNo: version,
    approvedVersionNo: null,
    createdByName: 'QA',
    canEdit: true,
    canReview: true,
    options: (
      (body.question as { options?: Array<{ text: string; correct: boolean }> })?.options ?? []
    ).map((option, i) => ({ ...option, label: String.fromCharCode(65 + i) })),
  })
  await page.route('**/api/v1/categories', (route) =>
    route.fulfill({
      json: {
        success: true,
        status: 200,
        data: [{ id: 'category-1', name: 'Toán học', active: true, parentId: null, sortOrder: 1 }],
      },
    })
  )
  await page.route('**/api/v1/ai-assistant/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const ok = (data: unknown) => route.fulfill({ json: { success: true, status: 200, data } })
    if (route.request().method() !== 'GET') return route.fulfill({ status: 404, json: { success: false, status: 404, message: 'unmatched' } })
    if (path.endsWith('/conversations')) {
      return ok({ content: [{ id: 'conv-1', title: 'Câu Toán về đạo hàm', createdAt: '2026-12-09T08:00:00Z', updatedAt: '2026-12-09T08:00:00Z' }],
        pageNumber: 0, pageSize: 50, totalElements: 1, totalPages: 1, last: true })
    }
    if (path.endsWith('/conv-1/messages')) return ok([])
    if (path.endsWith('/conv-1/draft')) {
      return ok({
        draft: { id: 'draft-1', conversationId: 'conv-1', name: 'Câu Toán về đạo hàm', examFormat: 'VACT_2025', status: 'DRAFT', config: {}, createdAt: '2026-12-09T08:00:00Z', updatedAt: '2026-12-09T08:00:00Z' },
        items: [{
          id: 'item-1', sectionCode: 'P2', groupKey: null, position: 1, source: 'AI', kept: true, checkResult: null,
          question: {
            text: 'Đạo hàm của $x^2$ là gì?', difficulty: 'KHO', explanation: 'Vì $(x^n)\' = n x^{n-1}$.',
            options: [{ label: 'A', text: '$x$' }, { label: 'B', text: '$2x$', correct: true }, { label: 'C', text: '$x^2$' }, { label: 'D', text: '$2$' }],
          },
        }],
        run: null,
      })
    }
    return ok([])
  })
  await page.route('**/api/v1/question-bank/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    const method = req.method()
    const payload =
      method === 'POST' || method === 'PUT' ? (req.postDataJSON() as Record<string, unknown>) : {}
    calls.push({ method, path, body: payload })
    const ok = (data: unknown) => route.fulfill({ json: { success: true, status: 200, data } })
    if (path.endsWith('/me/scopes'))
      return ok({
        administrator: false,
        authorSubjectIds: author ? ['category-1'] : [],
        reviewerSubjectIds: [],
      })
    if (path.endsWith('/stats'))
      return ok({
        // the same empty counts answer both the whole bank and ?reviewable=true
        total: 0,
        needsReview: 0,
        unlabelled: 0,
        byPart: {},
        byYear: {},
        byAnswerSource: {},
        bySubject: [],
      })
    if (
      path.endsWith('/patterns') ||
      path.endsWith('/sources') ||
      path.endsWith('/versions') ||
      path.endsWith('/events')
    )
      return ok([])
    if (path.endsWith('/submit')) {
      status = 'IN_REVIEW'
      return ok(detail())
    }
    if (path.endsWith('/questions') && method === 'POST') {
      body = payload
      return ok(detail())
    }
    if (path.endsWith('/questions') && method === 'GET')
      return ok({
        content: body.question ? [detail()] : [],
        pageNumber: 0,
        pageSize: 20,
        totalElements: body.question ? 1 : 0,
        totalPages: 1,
        last: true,
      })
    if (path.endsWith('/q-1') && method === 'GET') return ok(detail())
    if (path.endsWith('/q-1') && method === 'PUT') {
      if (conflict)
        return route.fulfill({
          status: 409,
          json: { success: false, status: 409, message: 'Conflict' },
        })
      body = payload
      version++
      return ok(detail())
    }
    return route.fulfill({
      status: 404,
      json: { success: false, status: 404, message: 'unmatched' },
    })
  })
  return {
    state,
    calls,
    setConflict: () => {
      conflict = true
    },
  }
}

test('staff authors, submits, edits and handles a concurrent save', async ({ page }) => {
  const { calls, setConflict, state } = await install(page, 'STAFF')
  await page.goto('/console/staff/question-bank')
  await page.getByRole('button', { name: 'Soạn câu' }).click()
  await page.getByLabel('Nội dung câu hỏi').fill('Một cộng một bằng mấy?')
  for (const [i, letter] of ['A', 'B', 'C', 'D'].entries())
    await page.getByRole('textbox', { name: `Lựa chọn ${letter}`, exact: true }).fill(String(i + 1))
  await page.getByLabel('Đánh dấu lựa chọn B là đáp án đúng').click()
  await page.getByRole('button', { name: /Chọn môn Môn học$/ }).click()
  await page.getByRole('option', { name: 'Toán học' }).click()
  await page.getByRole('button', { name: /Chọn độ khó Độ khó$/ }).click()
  await page.getByRole('option', { name: 'Trung bình' }).click()
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  const draftStatus = page.getByText('Nháp', { exact: true })
  await expect(draftStatus).toHaveCount(1)
  await expect(draftStatus).toBeVisible()
  const post = calls.find((call) => call.path.endsWith('/questions') && call.method === 'POST')
  expect(post?.body).toEqual({
    question: {
      questionText: 'Một cộng một bằng mấy?',
      questionType: 'SINGLE_CHOICE',
      explanation: null,
      categoryId: 'category-1',
      options: [1, 2, 3, 4].map((n, i) => ({ text: String(n), correct: i === 1 })),
    },
    difficulty: 'TB',
    changeNote: null,
  })
  const submit = page.getByRole('button', { name: 'Gửi duyệt', exact: true })
  await expect(submit).toHaveCount(1)
  await expect(submit).toBeEnabled()
  await submit.click()
  const reviewStatus = page.getByText('Chờ duyệt', { exact: true })
  await expect(reviewStatus).toHaveCount(1)
  await expect(reviewStatus).toBeVisible()
  expect(calls.some((call) => call.path.endsWith('/q-1/submit') && call.method === 'POST')).toBe(
    true
  )
  await page.getByLabel('Nội dung câu hỏi').fill('Một cộng một bằng bao nhiêu?')
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect
    .poll(() => calls.find((call) => call.method === 'PUT')?.body.expectedVersionNo)
    .toBe(1)
  await expect(page.getByText('Đã lưu câu hỏi.')).toBeVisible()
  setConflict()
  await page.getByLabel('Nội dung câu hỏi').fill('Câu mới')
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(
    page.getByText('Câu hỏi đã được người khác thay đổi. Hãy tải lại trước khi lưu.')
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tải lại' })).toBeVisible()
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('the editor names its place, goes back by its arrow and takes a question the assistant wrote', async ({ page }) => {
  const { calls, state } = await install(page, 'STAFF')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/console/staff/question-bank')
  await page.getByRole('button', { name: 'Soạn câu' }).click()

  // Ngân hàng câu hỏi > Soạn câu, and an arrow back beside the title instead of a button on the right.
  await expect(page.getByRole('link', { name: 'Ngân hàng câu hỏi', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Soạn câu', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Soạn câu' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Quay lại', exact: true })).toHaveCount(0)

  // The assistant's chat is beside the editor and starts empty: an earlier conversation opens only when picked.
  await expect(page.getByRole('textbox', { name: 'Tin nhắn cho trợ lý AI' })).toBeVisible()
  await expect(page.getByText('Bạn muốn soạn câu hỏi nào?')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Đưa câu 1 vào ô soạn' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Cuộc trò chuyện', exact: true }).click()
  await page.getByRole('button', { name: 'Câu Toán về đạo hàm' }).click()
  await page.getByLabel('Nội dung câu hỏi').fill('Câu đang gõ dở')
  await page.getByRole('button', { name: 'Đưa câu 1 vào ô soạn' }).click()
  // Words already in the editor are only replaced once the author agrees.
  const ask = page.getByRole('dialog', { name: 'Thay nội dung đang soạn?' })
  await ask.getByRole('button', { name: 'Giữ nội dung' }).click()
  await expect(page.getByLabel('Nội dung câu hỏi')).toHaveAttribute('data-value', 'Câu đang gõ dở')
  await page.getByRole('button', { name: 'Đưa câu 1 vào ô soạn' }).click()
  await ask.getByRole('button', { name: 'Thay', exact: true }).click()
  await expect(page.getByLabel('Nội dung câu hỏi')).toHaveAttribute('data-value', 'Đạo hàm của $x^2$ là gì?')
  await expect(page.getByRole('textbox', { name: 'Lựa chọn B' })).toHaveAttribute('data-value', '$2x$')
  await expect(page.getByLabel('Đánh dấu lựa chọn B là đáp án đúng')).toBeChecked()

  // The subject is the author's to choose; then it saves as a question they wrote.
  await page.getByRole('button', { name: /Chọn môn Môn học$/ }).click()
  await page.getByRole('option', { name: 'Toán học' }).click()
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(page.getByText('Nháp', { exact: true })).toBeVisible()
  const post = calls.find((call) => call.path.endsWith('/questions') && call.method === 'POST')
  expect(post?.body).toEqual({
    question: {
      questionText: 'Đạo hàm của $x^2$ là gì?',
      questionType: 'SINGLE_CHOICE',
      explanation: "Vì $(x^n)' = n x^{n-1}$.",
      categoryId: 'category-1',
      options: [['$x$', false], ['$2x$', true], ['$x^2$', false], ['$2$', false]].map(([text, correct]) => ({ text, correct })),
    },
    difficulty: 'KHO',
    changeNote: null,
  })

  await page.getByRole('button', { name: 'Quay lại Ngân hàng câu hỏi' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ngân hàng câu hỏi' })).toBeVisible()
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('staff without author scope cannot start authoring', async ({ page }) => {
  await install(page, 'STAFF', false)
  await page.goto('/console/staff/question-bank')
  await expect(page.getByText('Tổng số câu')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Soạn câu' })).toHaveCount(0)
})
