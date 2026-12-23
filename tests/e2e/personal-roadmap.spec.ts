import { expect, test } from '@playwright/test'
import type { Course } from '../../src/services/courseService'
import type { CourseCompetency } from '../../src/services/freeExamService'
import { CHAT_ID, installChatFixture } from './chat-fixture'
import { fixtureProblems, IDS, installCrudFixture } from './core-crud-fixture'
import {
  buildEmptyPersonalRoadmap,
  buildPersonalRoadmap,
  installPersonalRoadmapRoutes,
  PERSONAL_ROADMAP_IDS,
} from './personal-roadmap-fixture'
import { installQuizFixture, QUIZ_IDS } from './quiz-permissions-fixture'

test('student navigates via menu entry and sees populated personal roadmap with next step, phases, weak skills and review queue', async ({
  page,
}) => {
  const quiz = await installQuizFixture(page, 'STUDENT')
  const roadmap = await installPersonalRoadmapRoutes(page)

  await page.goto('/student/learning-profile', { waitUntil: 'domcontentloaded' })
  const sidebar = page.getByRole('navigation', { name: 'Điều hướng học sinh', exact: true })
  const menuEntry = sidebar.getByRole('button', { name: 'Lộ trình học', exact: true })
  await expect(menuEntry).toBeVisible()
  await menuEntry.click()
  await expect(page).toHaveURL('/student/roadmap')

  await expect(page.getByRole('heading', { name: 'Lộ trình học', exact: true })).toBeVisible()

  const nextStep = page.getByRole('region', { name: 'Bài học tiếp theo', exact: true })
  await expect(nextStep).toContainText('Bài 1: Khảo sát hàm số bậc hai')
  await expect(nextStep).toContainText('Kỹ năng Hàm số bậc hai đang dưới ngưỡng đạt.')
  await expect(nextStep.getByRole('button', { name: 'Học ngay', exact: true })).toBeVisible()

  // Each phase folds; the first one with lessons left starts open and counts mastered lessons as done.
  const firstPhase = page.getByRole('button', { name: '01 Giai đoạn 1: Nền tảng 2/3 bài · 67% (gồm bài đã vững)', exact: true })
  await expect(firstPhase).toHaveAttribute('aria-expanded', 'true')
  const lesson = (title: string) => page.getByRole('article').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
  await expect(lesson('Bài 1: Khảo sát hàm số bậc hai')).toContainText('Cần củng cố')
  await expect(lesson('Bài 2: Tập xác định và tính đơn điệu')).toContainText('Hoàn thành')

  // A later phase starts folded; its lesson not yet learnt says so once opened.
  const secondPhase = page.getByRole('button', { name: '02 Giai đoạn 2: Luyện đề 0/1 bài · 0%', exact: true })
  await expect(secondPhase).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByText('Bài 4: Đề tổng hợp chương', { exact: true })).toHaveCount(0)
  await secondPhase.click()
  await expect(lesson('Bài 4: Đề tổng hợp chương')).toContainText('Chưa học')

  // Lessons skipped because their skills are mastered start collapsed.
  await expect(page.getByText('Bài 3: Hoán vị và tổ hợp', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Đã vững (1 bài bỏ qua)', exact: true }).click()
  await expect(page.getByText('Bài 3: Hoán vị và tổ hợp', { exact: true })).toBeVisible()
  await expect(
    page.getByText('Bạn đã vững toàn bộ kỹ năng trong bài này.', { exact: true })
  ).toBeVisible()

  // Weak skills and skills due for review open in their own dialogs, grouped by subject.
  await page.getByRole('button', { name: 'Kỹ năng cần củng cố', exact: true }).click()
  const weakDialog = page.getByRole('dialog', { name: 'Kỹ năng cần củng cố' })
  await expect(weakDialog.getByRole('button', { name: 'Toán học 2 kỹ năng', exact: true })).toHaveAttribute('aria-expanded', 'true')
  await expect(weakDialog.getByRole('listitem').filter({ hasText: 'Hàm số bậc hai' }).getByLabel('Độ chính xác: 35%')).toBeVisible()
  await expect(weakDialog.getByRole('listitem').filter({ hasText: 'Bất phương trình bậc hai' }).getByLabel('Độ chính xác: 40%')).toBeVisible()
  await weakDialog.getByRole('button', { name: 'Đóng', exact: true }).click()
  await expect(weakDialog).toHaveCount(0)

  await page.getByRole('button', { name: 'Kỹ năng cần ôn tập', exact: true }).click()
  const reviewDialog = page.getByRole('dialog', { name: 'Kỹ năng cần ôn tập' })
  const reviewRow = reviewDialog.getByRole('listitem').filter({ hasText: 'Biến đổi đại số cơ bản' })
  await expect(reviewRow.getByLabel('Nguy cơ quên: 72%')).toBeVisible()
  await expect(reviewRow.getByRole('button', { name: 'Ôn', exact: true })).toBeVisible()
  await reviewDialog.getByRole('button', { name: 'Đóng', exact: true }).click()
  await expect(reviewDialog).toHaveCount(0)

  // Switching enrolled course requests the roadmap for that courseId.
  await page.getByRole('button', { name: 'Chọn khóa học trong lộ trình', exact: true }).click()
  await page.getByRole('option', { name: 'ĐGNL Tăng tốc 2027', exact: true }).click()
  await expect
    .poll(() =>
      roadmap.requests.some(
        (req) =>
          req.path === '/api/v1/learning/roadmap/me' &&
          req.courseId === PERSONAL_ROADMAP_IDS.courseSecond
      )
    )
    .toBe(true)

  expect(quiz.unmatched).toEqual([])
  expect(quiz.pageErrors).toEqual([])
})

test('the roadmap progress panel puts the target score and the current score on one bar', async ({ page }, testInfo) => {
  const quiz = await installQuizFixture(page, 'STUDENT')
  const roadmap = await installPersonalRoadmapRoutes(page)
  // Before any mock exam the bar starts from the placement estimate.
  Object.assign(roadmap.goalGap, { targetScore: 1000, estimatedScore: 600, estimateSource: 'PLACEMENT', daysLeft: 120 })

  await page.goto('/student/roadmap', { waitUntil: 'domcontentloaded' })
  const goal = page.getByRole('region', { name: 'Mục tiêu điểm', exact: true })
  await expect(goal.getByRole('img', { name: 'Đầu vào (ước tính) 600, mục tiêu 1.000 trên 1.200 điểm', exact: true })).toBeVisible()
  await expect(goal).toContainText('Còn thiếu 400 điểm')
  await expect(goal).toContainText('Còn 120 ngày thi')
  await expect(goal).toContainText('Thi thử trong khóaChưa làm đề')
  await expect(goal).toContainText('Bài đầu vào600 điểm')

  // The course's one mock exam was sat at best 75%, which is 900 on the 1200 scale, and takes over the bar.
  Object.assign(quiz.quizzes[1], { bestPercentage: 75, attemptsUsed: 1 })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(goal.getByRole('img', { name: 'Thi thử 900, mục tiêu 1.000 trên 1.200 điểm', exact: true })).toBeVisible()
  await expect(goal).toContainText('Còn thiếu 100 điểm')
  await expect(goal).toContainText('Thi thử trong khóa900 điểm')
  await page.getByRole('heading', { name: 'Tiến độ học', exact: true }).locator('xpath=..').screenshot({ path: testInfo.outputPath('goal-bar.png') })

  expect(quiz.unmatched).toEqual([])
  expect(quiz.pageErrors).toEqual([])
})

test('the roadmap target bar says when the target is reached, and asks for a target when there is none', async ({ page }) => {
  const quiz = await installQuizFixture(page, 'STUDENT')
  const roadmap = await installPersonalRoadmapRoutes(page)
  Object.assign(quiz.quizzes[1], { bestPercentage: 75, attemptsUsed: 1 })
  roadmap.goalGap.targetScore = 850

  await page.goto('/student/roadmap', { waitUntil: 'domcontentloaded' })
  const goal = page.getByRole('region', { name: 'Mục tiêu điểm', exact: true })
  await expect(goal).toContainText('Đã đạt mục tiêu')

  // Without a target the panel asks for one.
  roadmap.goalGap.targetScore = null
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(goal.getByRole('button', { name: 'Đặt điểm mục tiêu', exact: true })).toBeVisible()

  expect(quiz.unmatched).toEqual([])
  expect(quiz.pageErrors).toEqual([])
})

test('student roadmap shows layout-matched loading skeleton while request is pending', async ({
  page,
}) => {
  await installQuizFixture(page, 'STUDENT')
  const roadmap = await installPersonalRoadmapRoutes(page)
  let release!: () => void
  roadmap.roadmapGate = new Promise<void>((resolve) => {
    release = resolve
  })

  await page.goto('/student/roadmap', { waitUntil: 'domcontentloaded' })
  const skeleton = page.getByRole('status', { name: 'Đang tải lộ trình học', exact: true })
  await expect(skeleton).toBeVisible()

  release()
  await expect(skeleton).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Bài học tiếp theo', exact: true })).toBeVisible()
})

test('student roadmap renders empty state when student has no enrolled course or graded attempts', async ({
  page,
}) => {
  const quiz = await installQuizFixture(page, 'STUDENT')
  const roadmap = await installPersonalRoadmapRoutes(page)
  roadmap.roadmap = buildEmptyPersonalRoadmap()

  await page.goto('/student/roadmap', { waitUntil: 'domcontentloaded' })
  await expect(
    page.getByRole('region', { name: 'Đánh giá năng lực đầu vào', exact: true })
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Làm đề đánh giá', exact: true })).toBeVisible()
  await expect(page.getByText('Bạn chưa đăng ký khóa học nào', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Khám phá khóa học', exact: true })).toBeVisible()

  // An enrolled course with no phases and nothing weak or due offers neither skill dialog.
  roadmap.roadmap = buildPersonalRoadmap({
    phases: [],
    weakSkills: [],
    reviewQueue: [],
    nextAction: {
      type: 'TAKE_PLACEMENT',
      reason: 'Chưa có bài làm đã chấm.',
      courseId: PERSONAL_ROADMAP_IDS.courseMain,
      lessonId: null,
      lessonTitle: null,
      quizId: null,
      quizTitle: null,
      skillCode: null,
      skillNameVi: null,
    },
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Khóa học này chưa có bài học nào.', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Tiến độ học', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Kỹ năng cần (củng cố|ôn tập)$/ })).toHaveCount(0)

  expect(quiz.pageErrors).toEqual([])
})

test('student roadmap shows error state on API failure and recovers on retry', async ({ page }) => {
  await installQuizFixture(page, 'STUDENT')
  const roadmap = await installPersonalRoadmapRoutes(page)
  roadmap.roadmapStatus = 500

  await page.goto('/student/roadmap', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Không thể tải lộ trình học', { exact: true })).toBeVisible()

  roadmap.roadmapStatus = 200
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Bài học tiếp theo', exact: true })).toBeVisible()
})

test('non-student roles cannot open the student roadmap page', async ({ page }) => {
  const quiz = await installQuizFixture(page, 'STAFF')
  const roadmap = await installPersonalRoadmapRoutes(page)

  await page.goto('/student/roadmap', { waitUntil: 'domcontentloaded' })
  await expect(
    page.getByRole('heading', { name: 'Trang này dành cho học viên', exact: true })
  ).toBeVisible()
  expect(roadmap.requests.filter((r) => r.path.startsWith('/api/v1/learning/roadmap'))).toHaveLength(
    0
  )
  await page.getByRole('button', { name: 'Về khu vực của tôi', exact: true }).click()
  await expect(page).not.toHaveURL(/\/student\/roadmap/)
  expect(quiz.pageErrors).toEqual([])
})

test('learning profile shows skill mastery summary card and suggested courses show weak-skill counts', async ({
  page,
}) => {
  const quiz = await installQuizFixture(page, 'STUDENT')
  await installPersonalRoadmapRoutes(page)

  // Provide student goals and BE-shaped suggested courses on top of quiz fixture.
  await page.route('**/api/v1/users/profiles', (route) =>
    route.fulfill({
      json: {
        success: true,
        status: 200,
        data: {
          id: QUIZ_IDS.user,
          role: 'STUDENT',
          displayName: 'Học viên QA',
          firstName: 'Học viên',
          lastName: 'QA',
          email: 'student@example.invalid',
          status: 'ACTIVE',
          emailVerified: true,
          studentProfile: { targetExam: 'VNUHCM_DGNL', targetExamYear: 2027 },
        },
      },
    })
  )
  await page.route('**/api/v1/courses/my', (route) =>
    route.fulfill({ json: { success: true, status: 200, data: [] } })
  )
  const suggested: Course[] = [
    {
      id: PERSONAL_ROADMAP_IDS.courseMain,
      title: 'ĐGNL Toàn diện 2027',
      description: 'Khóa ôn tổng hợp',
      courseType: 'MAIN',
      targetExam: 'VNUHCM_DGNL',
      price: 2990000,
      recommended: true,
      purchased: false,
      matchedWeakSkillCount: 2,
      totalWeakSkillCount: 3,
      matchedWeakSkillNames: ['Hàm số bậc hai', 'Bất phương trình bậc hai', 'Xác suất'],
      recommendationReason: 'Phù hợp củng cố 2/3 kỹ năng yếu trọng tâm.',
    },
  ]
  await page.route('**/api/v1/courses/main/suggested', (route) =>
    route.fulfill({ json: { success: true, status: 200, data: suggested } })
  )

  // The skill details sit under the placement result, so the student needs a graded placement sitting first.
  await page.route('**/api/v1/learning/placement-plan/me', (route) => route.fulfill({ json: { success: true, status: 200, data: {
    status: 'READY', currency: 'VND', separateTotal: 0, steps: [], bundles: [],
    placementQuiz: { quizId: 'placement-general', title: 'Đề đánh giá QA', durationMinutes: 30, attemptsUsed: 1, maxAttempts: 2, locked: false, lockReason: null, inProgressAttemptId: null },
    result: { resultId: 'result-general', quizId: 'placement-general', quizTitle: 'Đề đánh giá QA', takenAt: '2026-12-01T08:00:00Z', overallPercentage: 60,
      level: 'INTERMEDIATE', autoSubmitted: false, subjects: [
        { categoryId: 'cat-math', categoryName: 'Toán học', correctCount: 6, totalCount: 10, percentage: 60, level: 'INTERMEDIATE', needsWork: true, fewQuestions: false },
      ] },
  } } }))
  const general: CourseCompetency = {
    courseId: null, courseTitle: 'Đánh giá chung', studentId: QUIZ_IDS.user,
    examCount: 1, totalQuestions: 10, correctCount: 6, wrongCount: 4, score: 6, maxScore: 10, overallPercentage: 60,
    timeSpentSeconds: 600, level: 'INTERMEDIATE', weakCategoryId: 'cat-math', weakCategoryName: 'Toán học',
    strongCategoryId: 'cat-math', strongCategoryName: 'Toán học',
    categories: [{ categoryId: 'cat-math', categoryName: 'Toán học', correctCount: 6, wrongCount: 4, totalCount: 10, score: 6, percentage: 60 }],
    exams: [{ quizId: 'placement-general', quizTitle: 'Đề đánh giá QA', attemptId: 'attempt-general', submittedAt: '2026-12-01T08:00:00Z', score: 6, maxScore: 10, percentage: 60 }],
    pendingExams: [],
  }
  await page.route('**/api/v1/assessments/competency/me', (route) =>
    route.fulfill({ json: { success: true, status: 200, data: general } })
  )

  await page.goto('/student/learning-profile', { waitUntil: 'domcontentloaded' })

  await page.getByText('Chi tiết mức độ nắm vững kỹ năng', { exact: true }).click()
  const masteryCard = page.getByRole('region', { name: 'Mức độ nắm vững kỹ năng', exact: true })
  await expect(masteryCard).toBeVisible()
  await expect(masteryCard).toContainText('Đã vững')
  await expect(masteryCard).toContainText('Đang cải thiện')
  await expect(masteryCard).toContainText('Cần củng cố')
  await expect(masteryCard).toContainText('Chưa đủ dữ liệu')
  await expect(masteryCard).toContainText('Hàm số bậc hai')
  await expect(masteryCard).toContainText('35%')

  const suggestedSection = page.getByRole('region', { name: 'Khóa học đề xuất cho bạn', exact: true })
  await expect(suggestedSection).toContainText('Khớp 2/3 kỹ năng yếu')
  await expect(suggestedSection).toContainText('Phù hợp củng cố 2/3 kỹ năng yếu trọng tâm.')

  await masteryCard.getByRole('button', { name: 'Xem lộ trình học', exact: true }).click()
  await expect(page).toHaveURL('/student/roadmap')

  expect(quiz.unmatched).toEqual([])
  expect(quiz.pageErrors).toEqual([])
})

for (const [role, path] of [
  ['ADMINISTRATOR', '/console/admin/learners'],
  ['STAFF', '/console/staff/learners'],
  ['MANAGER', '/console/manager/learners'],
] as const) {
  test(`${role} views the Năng lực & Lộ trình tab in student user detail dialog`, async ({ page }) => {
    const crud = await installCrudFixture(page, role)
    crud.users[IDS.student] = {
      id: IDS.student,
      role: 'STUDENT',
      status: 'ACTIVE',
      firstName: 'Học viên',
      lastName: 'QA',
      displayName: 'Học viên QA',
      email: 'student@example.invalid',
      emailVerified: true,
    }
    const roadmap = await installPersonalRoadmapRoutes(page)

    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await page.getByRole('row', { name: /Học viên QA/ }).click()

    const dialog = page.getByRole('dialog', { name: 'Chi tiết tài khoản', exact: true })
    const diagnosticTab = dialog.getByRole('tab', { name: 'Năng lực & Lộ trình', exact: true })
    await expect(diagnosticTab).toBeVisible()
    await diagnosticTab.click()

    await expect(dialog.getByText('Đã vững', { exact: true }).first()).toBeVisible()
    await expect(dialog.getByText('Đang cải thiện', { exact: true }).first()).toBeVisible()
    await expect(dialog.getByText('Cần củng cố', { exact: true }).first()).toBeVisible()
    await expect(dialog.getByText('Cần ôn tập', { exact: true }).first()).toBeVisible()

    // Weak skills sub-tab
    await expect(dialog.getByRole('tab', { name: 'Điểm yếu (2)', exact: true })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    const weakTabPanel = dialog.getByRole('tabpanel', { name: 'Điểm yếu (2)', exact: true })
    await expect(weakTabPanel.getByText('Hàm số bậc hai', { exact: true })).toBeVisible()
    await expect(weakTabPanel.getByText('Chặn 1 kỹ năng', { exact: true })).toBeVisible()

    // All skills sub-tab
    await dialog.getByRole('tab', { name: 'Kỹ năng (3)', exact: true }).click()
    await expect(dialog.getByRole('button', { name: /Lọc theo môn học/ })).toBeVisible()
    await expect(dialog.getByText('Hoán vị và tổ hợp', { exact: true })).toBeVisible()

    // Roadmap sub-tab
    await dialog.getByRole('tab', { name: 'Lộ trình', exact: true }).click()
    await expect(dialog.getByText('Giai đoạn 1: Nền tảng', { exact: true })).toBeVisible()
    await expect(dialog.getByText('Hàng đợi ôn tập', { exact: true })).toBeVisible()
    await expect(dialog.getByText('Nguy cơ quên 72%', { exact: true })).toBeVisible()

    expect(
      roadmap.requests.some(
        (req) => req.path === `/api/v1/learning/mastery/students/${IDS.student}`
      )
    ).toBe(true)
    expect(
      roadmap.requests.some(
        (req) => req.path === `/api/v1/learning/roadmap/students/${IDS.student}`
      )
    ).toBe(true)
    expect(fixtureProblems(page)).toMatchObject({
      unmatchedRequests: [],
      pageErrors: [],
      consoleErrors: [],
    })
  })
}

test('non-student user detail dialog does not expose the Năng lực & Lộ trình tab', async ({
  page,
}) => {
  await installCrudFixture(page, 'ADMINISTRATOR')
  const roadmap = await installPersonalRoadmapRoutes(page)
  await page.goto('/console/admin/users', { waitUntil: 'domcontentloaded' })
  await page.getByRole('row', { name: /Giáo viên QA/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Chi tiết tài khoản', exact: true })
  await expect(dialog.getByRole('tab', { name: 'Năng lực & Lộ trình', exact: true })).toHaveCount(0)
  expect(roadmap.requests).toHaveLength(0)
})

test('TEACHER has no access to student user list or diagnostic tab', async ({ page }) => {
  const quiz = await installQuizFixture(page, 'TEACHER')
  const roadmap = await installPersonalRoadmapRoutes(page)
  await page.goto('/console/teacher/learners', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Không gian giảng dạy', exact: true })).toBeVisible()
  await expect(page.locator('aside nav').getByRole('button', { name: 'Học viên', exact: true })).toHaveCount(0)
  expect(roadmap.requests).toHaveLength(0)
  expect(quiz.pageErrors).toEqual([])
})

test('MENTOR has no access to admin student user list or diagnostic tab', async ({ page }) => {
  const quiz = await installQuizFixture(page, 'MENTOR')
  const roadmap = await installPersonalRoadmapRoutes(page)
  await page.goto('/console/mentor/learners', { waitUntil: 'domcontentloaded' })
  await expect(
    page.getByRole('heading', { name: '403 · Không có quyền truy cập', exact: true })
  ).toBeVisible()
  expect(roadmap.requests).toHaveLength(0)
  expect(quiz.pageErrors).toEqual([])
})

test('mentor assigned students screen loads real students from API and opens diagnostic dialog', async ({
  page,
}) => {
  const quiz = await installQuizFixture(page, 'MENTOR')
  const roadmap = await installPersonalRoadmapRoutes(page)

  await page.goto('/console/mentor/students', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Học viên', exact: true })).toBeVisible()
  await expect(page.getByText('Nguyễn Minh An', { exact: true })).toBeVisible()
  await expect(page.getByText('minhan@example.invalid', { exact: true })).toBeVisible()
  await expect(page.getByText('2 kỹ năng', { exact: true })).toBeVisible()
  await expect(page.getByText('Hàm số bậc hai', { exact: true })).toBeVisible()
  await expect(page.getByText('1 kỹ năng', { exact: true })).toBeVisible()

  await page.getByText('Nguyễn Minh An', { exact: true }).click()
  const dialog = page.getByRole('dialog', {
    name: 'Năng lực học viên · Nguyễn Minh An',
    exact: true,
  })
  await expect(dialog).toBeVisible()
  await expect(
    dialog.getByText('Sai 7/10 câu khảo sát parabol và cực trị.', { exact: true })
  ).toBeVisible()
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click()
  await expect(dialog).toHaveCount(0)

  // Empty API response renders empty state instead of hardcoded mock students.
  roadmap.mentorStudents = []
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Chưa có học viên nào được phân công.', { exact: true })).toBeVisible()
  expect(roadmap.requests.some((req) => req.path === '/api/v1/learning/mentor/students')).toBe(true)
  expect(quiz.pageErrors).toEqual([])
})

test('mentor opens Năng lực học viên dialog from chat workspace', async ({ page }) => {
  const mentorChat = await installChatFixture(page, 'MENTOR')
  const mentorRoadmap = await installPersonalRoadmapRoutes(page)

  await page.goto(`/console/mentor/chat?conversationId=${CHAT_ID}`, {
    waitUntil: 'domcontentloaded',
  })
  const openBtn = page.getByRole('button', { name: 'Năng lực học viên', exact: true })
  await expect(openBtn).toBeVisible()
  await openBtn.click()

  const dialog = page.getByRole('dialog', {
    name: 'Năng lực học viên · Học viên QA',
    exact: true,
  })
  await expect(dialog).toBeVisible()
  await expect(
    dialog
      .getByRole('tabpanel', { name: 'Điểm yếu (2)', exact: true })
      .getByText('Hàm số bậc hai', { exact: true })
  ).toBeVisible()
  await dialog.getByRole('tab', { name: 'Lộ trình', exact: true }).click()
  await expect(dialog.getByText('Giai đoạn 1: Nền tảng', { exact: true })).toBeVisible()
  expect(
    mentorRoadmap.requests.some((req) => req.path === '/api/v1/learning/mastery/students/student')
  ).toBe(true)
  expect(
    mentorRoadmap.requests.some((req) => req.path === '/api/v1/learning/roadmap/students/student')
  ).toBe(true)
  expect(mentorChat.unmatched).toEqual([])
  expect(mentorChat.pageErrors).toEqual([])
})

test('student does not see Năng lực học viên button in chat workspace', async ({ page }) => {
  const studentChat = await installChatFixture(page, 'STUDENT')
  await installPersonalRoadmapRoutes(page)
  await page.goto(`/student/chat?conversationId=${CHAT_ID}`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /Bài toán xác suất QA/ }).click()
  await expect(page.getByText('Lời giải riêng tư QA', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Năng lực học viên', exact: true })).toHaveCount(0)
  expect(studentChat.unmatched).toEqual([])
  expect(studentChat.pageErrors).toEqual([])
})
