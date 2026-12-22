import { expect, test, type Page, type Route } from '@playwright/test'
import { editorMenuItem, installQuizFixture, QUIZ_IDS, waitForEditor } from './quiz-permissions-fixture'

const labelsUrl = `**/api/v1/teacher/quizzes/${QUIZ_IDS.quiz}/labels`
const choices = [{ id: 'area-toan', name: 'Toán học' }, { id: 'area-anh', name: 'Tiếng Anh' }]
const rail = (page: Page) => page.getByRole('navigation', { name: 'Danh sách câu hỏi' })

type View = { status: string | null; areas: unknown }
const ok = (route: Route, view: View) => route.fulfill({ json: { success: true, data: { labels: [], patterns: [], progress: null, ...view } } })
const asked = (areaId: string | null, areaName: string | null, checked = true, source: string | null = null) =>
  ({ questionId: QUIZ_IDS.question, areaId, areaName, source, checked })

const placement = (state: Awaited<ReturnType<typeof installQuizFixture>>) =>
  Object.assign(state.quizzes[0], { type: 'PLACEMENT', courseId: null, chapterId: null, lessonId: null })

// Rendered FE workflows against a fail-closed API fixture, not BE/integration proof.
test('the list shows the area the job decides, without a reload', async ({ page }) => {
  test.setTimeout(45_000)
  const state = await installQuizFixture(page, 'STAFF')
  placement(state)
  let reads = 0
  await page.route(labelsUrl, route => {
    reads += 1
    // the job is still looking for the first reads, then has placed the question
    return reads < 3
      ? ok(route, { status: 'RUNNING', areas: { choices, questions: [asked(null, null, false)] } })
      : ok(route, { status: 'DONE', areas: { choices, questions: [asked('area-toan', 'Toán học', true, 'AUTO')] } })
  })
  await page.goto(`/console/staff/placements/${QUIZ_IDS.quiz}/edit`)
  await waitForEditor(page)

  await expect(rail(page).getByText('Đang xác định', { exact: true })).toBeVisible()
  await expect(rail(page).getByRole('button', { name: 'Lĩnh vực của câu 1: Toán học' })).toBeVisible({ timeout: 15_000 })
  await expect(rail(page).getByText('Đang xác định', { exact: true })).toHaveCount(0)
  expect(state.unmatched).toEqual([])
})

test('a question the AI could not place is orange and a person picks its area from the five', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  placement(state)
  let current = asked(null, null, true, 'AUTO')
  await page.route(labelsUrl, route => ok(route, { status: 'DONE', areas: { choices, questions: [current] } }))
  let picked: unknown = null
  await page.route(`${labelsUrl}/${QUIZ_IDS.question}/area`, route => {
    picked = route.request().postDataJSON()
    current = asked('area-anh', 'Tiếng Anh', true, 'MANUAL')
    return route.fulfill({ json: { success: true, data: current } })
  })
  await page.goto(`/console/staff/placements/${QUIZ_IDS.quiz}/edit`)
  await waitForEditor(page)

  const unknown = rail(page).getByRole('button', { name: 'Lĩnh vực của câu 1: Chưa rõ lĩnh vực' })
  await expect(unknown).toBeVisible()
  await unknown.click()
  await expect(page.getByRole('menu').getByRole('menuitem')).toHaveText(['Toán học', 'Tiếng Anh'])
  await page.getByRole('menu').getByRole('menuitem', { name: 'Tiếng Anh', exact: true }).click()

  await expect(rail(page).getByRole('button', { name: 'Lĩnh vực của câu 1: Tiếng Anh' })).toBeVisible()
  expect(picked).toEqual({ areaId: 'area-anh' })
  expect(state.unmatched).toEqual([])
})

test('publishing a placement exam shows its areas, warns about the unplaced questions and still publishes', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  placement(state)
  await page.route(labelsUrl, route => ok(route, { status: 'DONE', areas: { choices, questions: [
    asked('area-toan', 'Toán học'), { ...asked('area-toan', 'Toán học'), questionId: 'q2' },
    { ...asked('area-anh', 'Tiếng Anh'), questionId: 'q3' }, { ...asked(null, null), questionId: 'q4' },
  ] } }))
  await page.goto(`/console/staff/placements/${QUIZ_IDS.quiz}/edit`)
  await waitForEditor(page)

  await (await editorMenuItem(page, 'Tệp', 'Lưu và xuất bản')).click()
  const dialog = page.getByRole('dialog', { name: 'Xuất bản đề đánh giá đầu vào?' })
  await expect(dialog.getByText('Toán học 2 · Tiếng Anh 1 · Chưa rõ lĩnh vực 1', { exact: true })).toBeVisible()
  await expect(dialog.getByText(/1 câu “Chưa rõ lĩnh vực” sẽ không được tính vào biểu đồ năng lực theo lĩnh vực/)).toBeVisible()
  await dialog.getByRole('button', { name: 'Xuất bản', exact: true }).click()

  await expect(page.getByRole('table').getByText('Đã xuất bản', { exact: true })).toBeVisible()
  expect(state.requests.some(r => r.path.endsWith('/publish'))).toBe(true)
})

test('a course quiz shows no area', async ({ page }) => {
  await installQuizFixture(page, 'STAFF')
  await page.route(labelsUrl, route => ok(route, { status: 'DONE', areas: null }))
  await page.goto(`/console/staff/quizzes/${QUIZ_IDS.quiz}/edit`)
  await waitForEditor(page)
  await expect(rail(page).getByRole('button', { name: /^Câu 1/ })).toBeVisible()
  await expect(rail(page).getByRole('button', { name: /^Lĩnh vực của câu/ })).toHaveCount(0)
  await expect(page.getByText('Chưa rõ lĩnh vực')).toHaveCount(0)
})

test('an exam students have taken still lets a person change a question area', async ({ page }) => {
  const state = await installQuizFixture(page, 'STAFF')
  placement(state)
  Object.assign(state.quizzes[0], { locked: true, attemptCount: 1 })
  let current = asked(null, null, true, 'AUTO')
  await page.route(labelsUrl, route => ok(route, { status: 'DONE', areas: { choices, questions: [current] } }))
  let picked: unknown = null
  await page.route(`${labelsUrl}/${QUIZ_IDS.question}/area`, route => {
    picked = route.request().postDataJSON()
    current = asked('area-toan', 'Toán học', true, 'MANUAL')
    return route.fulfill({ json: { success: true, data: current } })
  })
  await page.goto(`/console/staff/placements/${QUIZ_IDS.quiz}/edit`)
  await waitForEditor(page)

  await rail(page).getByRole('button', { name: 'Lĩnh vực của câu 1: Chưa rõ lĩnh vực' }).click()
  await page.getByRole('menu').getByRole('menuitem', { name: 'Toán học', exact: true }).click()
  await expect(rail(page).getByRole('button', { name: 'Lĩnh vực của câu 1: Toán học' })).toBeVisible()
  expect(picked).toEqual({ areaId: 'area-toan' })
  expect(state.unmatched).toEqual([])
})

test('a published placement exam read on the list lets staff place its questions and follows the job', async ({ page }) => {
  test.setTimeout(45_000)
  const state = await installQuizFixture(page, 'STAFF')
  placement(state)
  Object.assign(state.quizzes[0], { status: 'PUBLISHED' })
  let reads = 0
  let current = asked(null, null, false)
  await page.route(labelsUrl, route => {
    reads += 1
    // the job is still looking at first, then leaves the question unplaced
    return reads < 3
      ? ok(route, { status: 'RUNNING', areas: { choices, questions: [current] } })
      : ok(route, { status: 'DONE', areas: { choices, questions: [asked(null, null, true, 'AUTO')] } })
  })
  let picked: unknown = null
  await page.route(`${labelsUrl}/${QUIZ_IDS.question}/area`, route => {
    picked = route.request().postDataJSON()
    current = asked('area-anh', 'Tiếng Anh', true, 'MANUAL')
    return route.fulfill({ json: { success: true, data: current } })
  })
  await page.goto('/console/staff/mock-exams')
  await page.getByRole('row').filter({ hasText: state.quizzes[0].title }).getByRole('button', { name: 'Mở đề', exact: true }).click()

  const list = page.getByRole('list', { name: 'Lĩnh vực của từng câu' })
  await expect(list.getByRole('button', { name: 'Lĩnh vực của câu 1: Đang xác định' })).toBeVisible()
  await expect(list.getByRole('button', { name: 'Lĩnh vực của câu 1: Chưa rõ lĩnh vực' })).toBeVisible({ timeout: 15_000 })
  await list.getByRole('button', { name: 'Lĩnh vực của câu 1: Chưa rõ lĩnh vực' }).click()
  await page.getByRole('menu').getByRole('menuitem', { name: 'Tiếng Anh', exact: true }).click()
  await expect(list.getByRole('button', { name: 'Lĩnh vực của câu 1: Tiếng Anh' })).toBeVisible()
  expect(picked).toEqual({ areaId: 'area-anh' })
  expect(state.unmatched).toEqual([])
})
