import { expect, test, type Route } from '@playwright/test'
import { installQuizFixture, QUIZ_IDS } from './quiz-permissions-fixture'

const title = 'Đề thi thử ba câu'
const studentName = 'Hồ Minh Quân'
const startedAt = '2026-11-18T04:00:00Z'
const submittedAt = '2026-11-18T04:00:05Z'

const answer = (route: Route, data: unknown) => route.fulfill({ json: { success: true, data } })

for (const [scenario, passed] of [['with a pass mark', true], ['without a pass mark', null]] as const) {
  test(`manager sees the verdict and five-second duration ${scenario}`, async ({ page }, testInfo) => {
    const state = await installQuizFixture(page, 'MANAGER')
    Object.assign(state.quizzes[0], { title, attemptCount: 1, passingPercentage: passed == null ? null : 75 })
    const base = `**/api/v1/teacher/quizzes/${state.quizzes[0].id}`
    await page.route(`${base}/attempts`, route => answer(route, [{
      attemptId: QUIZ_IDS.attempt, studentId: QUIZ_IDS.user, studentName, studentEmail: null,
      status: 'GRADED', mode: 'EXAM', attemptNumber: 1, score: 3, percentage: 100,
      correctCount: 3, totalQuestions: 3, timeSpentSeconds: 5, startedAt, submittedAt, passed,
    }]))
    await page.route(`${base}/stats`, route => answer(route, {
      gradedAttempts: 1, inProgressAttempts: 0, practiceAttempts: 0, averagePercentage: 100,
      passRate: passed == null ? null : 100,
    }))

    await page.goto('/console/manager/attempts')
    const row = page.getByRole('row', { name: new RegExp(studentName) })
    await expect(row.getByRole('cell', { name: '100%', exact: true })).toBeVisible()
    await expect(row.getByRole('cell', { name: '3/3', exact: true })).toBeVisible()
    await expect(row.getByRole('cell', { name: '5 giây', exact: true })).toBeVisible()
    await expect(row.getByRole('cell', { name: passed ? 'Đạt' : '—', exact: true }).last()).toBeVisible()
    await expect(row.getByText('Chưa đạt', { exact: true })).toHaveCount(0)
    await expect(page.locator('.dashboard-stat').filter({ hasText: 'Tỉ lệ đạt' }))
      .toHaveText(passed ? '100%Tỉ lệ đạt' : '—Tỉ lệ đạt')
    await row.screenshot({ path: testInfo.outputPath(passed ? 'fixed-attempt-row.png' : 'attempt-without-pass-mark.png') })
    expect(state.unmatched).toEqual([])
    expect(state.pageErrors).toEqual([])
  })

  test(`student sees the verdict and five-second duration ${scenario}`, async ({ page }) => {
    const state = await installQuizFixture(page, 'STUDENT')
    state.studentStatus = 'GRADED'
    await page.route(`**/api/v1/assessments/quizzes/${QUIZ_IDS.quiz}`, route => answer(route, {
      id: QUIZ_IDS.quiz, title, type: 'EXAM', passingPercentage: passed == null ? null : 75,
      showAnswers: false, questions: [], attempts: [{
        attemptId: QUIZ_IDS.attempt, attemptNumber: 1, status: 'GRADED', mode: 'EXAM',
        score: 3, maxScore: 3, percentage: 100, timeSpentSeconds: 5, passed, startedAt, submittedAt,
      }],
    }))

    await page.goto(`/student/assessments/attempts/${QUIZ_IDS.attempt}/review`)
    const summary = page.getByRole('region', { name: 'Kết quả bài kiểm tra' })
    await expect(summary.getByText('100%', { exact: true })).toBeVisible()
    await expect(summary.getByText('Thời gian làm bài: 5 giây')).toBeVisible()
    await expect(summary.getByText('Kết quả: Đạt', { exact: true })).toHaveCount(passed ? 1 : 0)
    await expect(summary.getByText('Kết quả: Chưa đạt', { exact: true })).toHaveCount(0)
    expect(state.unmatched).toEqual([])
    expect(state.pageErrors).toEqual([])
  })
}
