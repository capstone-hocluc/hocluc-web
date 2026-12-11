import { expect, test, type Page } from '@playwright/test'
import { installQuizFixture } from './quiz-permissions-fixture'

async function install(
  page: Page,
  role: 'STAFF' | 'TEACHER',
  author = role === 'STAFF',
  seed?: { text: string; options: string[]; passage?: string; imageUrl?: string }
) {
  const state = await installQuizFixture(page, role)
  let status = 'DRAFT'
  let version = 1
  let conflict = false
  let body: Record<string, unknown> = seed ? {
    question: {
      questionText: seed.text,
      options: seed.options.map((text, index) => ({ text, correct: index === 1 })),
    },
  } : {}
  const calls: Array<{ method: string; path: string; body: Record<string, unknown> }> = []
  const detail = () => ({
    id: 'q-1',
    sourceCode: null,
    sourceTitle: null,
    sourceNumber: seed ? 7 : null,
    year: null,
    round: null,
    text: (body.question as { questionText?: string })?.questionText ?? '',
    passage: seed?.passage ?? null,
    explanation: (body.question as { explanation?: string })?.explanation ?? null,
    imageUrl: seed?.imageUrl ?? null,
    passageImageUrl: null,
    hasFigure: Boolean(seed?.imageUrl),
    hasFormula: seed?.text.includes('$') ?? false,
    answerSource: 'NONE',
    reviewNeeded: false,
    reviewNotes: null,
    extractConfidence: null,
    label: null,
    reviewStatus: null,
    status,
    origin: 'MANUAL',
    difficulty: body.difficulty ?? 'TB',
    questionType: (body.question as { questionType?: string })?.questionType ?? 'SINGLE_CHOICE',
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
  await expect(page.getByRole('button', { name: 'Đánh dấu lựa chọn B là đáp án đúng' })).toHaveAttribute('aria-pressed', 'true')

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

for (const hasFigure of [false, true]) {
  const name = hasFigure ? 'figure' : 'formula'
  test(`bank paper editor renders a ${name} and edits on the sheet`, async ({ page }, testInfo) => {
    const imageUrl = '/bank-paper-triangle.svg'
    const { calls } = await install(page, 'STAFF', true, {
      text: hasFigure ? 'Tính độ dài cạnh BC của tam giác ABC.' : 'Đạo hàm của hàm số $f(x)=x^2$ là gì?',
      options: hasFigure ? ['3', '5', '7', '12'] : ['$x$', '$2x$', '$x^2$', '$2$'],
      passage: hasFigure ? 'Cho tam giác ABC vuông tại A, có AB = 3 và AC = 4.' : undefined,
      imageUrl: hasFigure ? imageUrl : undefined,
    })
    if (hasFigure) {
      await page.route(`**${imageUrl}`, (route) => route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 170" width="260" height="170"><path d="M45 135V30L216 135Z M45 119H61V135" fill="none" stroke="#1e293b" stroke-width="2"/><g font-family="serif" font-size="17"><text x="23" y="151">A</text><text x="23" y="30">B</text><text x="224" y="150">C</text><text x="15" y="88">3</text><text x="112" y="157">4</text></g></svg>',
      }))
    }
    await page.setViewportSize({ width: 1680, height: 950 })
    await page.goto('/console/staff/question-bank')
    await page.getByRole('row', { name: /Tính độ dài cạnh|Đạo hàm/ }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Sửa', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Sửa câu hỏi' })).toBeVisible()
    const paper = page.getByRole('article', { name: 'Câu hỏi', exact: true })
    const stem = paper.getByRole('textbox', { name: 'Nội dung câu hỏi' })
    const solution = paper.getByRole('textbox', { name: 'Lời giải' })
    const toolbar = paper.getByRole('toolbar', { name: 'Công cụ định dạng' })
    const correct = (letter: string) => paper.getByRole('button', { name: `Đánh dấu lựa chọn ${letter} là đáp án đúng` })
    const classification = page.getByRole('complementary', { name: 'Phân loại câu hỏi' })

    await expect(paper.getByText('Câu 7:', { exact: true })).toBeVisible()
    await expect(paper.getByRole('list')).toHaveAttribute('data-columns', '4')
    await expect(classification.getByRole('button', { name: 'Lưu', exact: true })).toBeVisible()
    await expect(correct('B')).toHaveAttribute('aria-pressed', 'true')
    await expect(toolbar).toHaveCount(0)
    if (hasFigure) {
      await expect(paper.getByText(/Cho tam giác ABC vuông tại A/)).toBeVisible()
      await expect.poll(() => paper.getByRole('img', { name: 'Hình của câu 7' }).evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
    } else {
      await expect(stem.locator('.katex')).toBeVisible()
    }

    const screenshot = testInfo.outputPath(`bank-question-paper-${name}.png`)
    await expect(page.getByText('Bạn muốn soạn câu hỏi nào?')).toBeVisible()
    await page.mouse.move(0, 0)
    const solutionPlaceholder = () => solution.locator('p').evaluate((p) => getComputedStyle(p, '::before').content)
    await expect.poll(solutionPlaceholder).toBe('none')
    await page.screenshot({ path: screenshot, animations: 'disabled' })
    await testInfo.attach(`paper editor with ${name}`, { path: screenshot, contentType: 'image/png' })

    await stem.focus()
    await expect(toolbar.getByRole('button', { name: 'Chèn công thức' })).toBeVisible()
    await correct('C').click()
    await expect(correct('B')).toHaveAttribute('aria-pressed', 'false')
    await expect(correct('C')).toHaveAttribute('aria-pressed', 'true')
    await expect(toolbar).toHaveCount(0)

    await classification.getByRole('button', { name: /Loại câu hỏi/ }).click()
    await page.getByRole('option', { name: 'Trắc nghiệm nhiều đáp án' }).click()
    await correct('A').click()
    await expect(correct('A')).toHaveAttribute('aria-pressed', 'true')
    await expect(correct('C')).toHaveAttribute('aria-pressed', 'true')

    await paper.getByRole('button', { name: 'Thêm lựa chọn' }).click()
    await expect(paper.getByRole('textbox', { name: 'Lựa chọn E' })).toBeVisible()
    await paper.getByRole('button', { name: 'Bỏ lựa chọn E' }).click()
    await expect(paper.getByRole('textbox', { name: 'Lựa chọn E' })).toHaveCount(0)
    await solution.focus()
    await expect.poll(solutionPlaceholder).toBe('"Nhập lời giải"')
    await solution.fill('Lời giải đã cập nhật.')
    await classification.getByRole('button', { name: 'Lưu', exact: true }).click()
    await expect(page.getByText('Đã lưu câu hỏi.')).toBeVisible()
    expect(calls.find((call) => call.method === 'PUT')?.body).toMatchObject({
      question: { questionType: 'MULTIPLE_CHOICE', explanation: 'Lời giải đã cập nhật.' },
      expectedVersionNo: 1,
    })
  })
}
