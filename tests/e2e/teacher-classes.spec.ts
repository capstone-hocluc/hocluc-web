import { expect, test, type Page } from '@playwright/test'
import { installQuizFixture, QUIZ_IDS } from './quiz-permissions-fixture'

const courseId = QUIZ_IDS.course
const roadmapId = QUIZ_IDS.otherCourse
const singleTitle = 'Nền tảng Tiếng Việt'
const roadmapTitle = 'Luyện thi ĐGNL 2027'
const cover = '/images/courses/tv-c01-nen-tang-tieng-viet.png'
const avatar = '/mascot/01.png'
const stamp = '2026-10-17T00:00:00Z'

function pauseResponse() {
  let release = () => {}
  const ready = new Promise<void>((resolve) => { release = resolve })
  return { ready, release }
}

async function installTeacherClasses(page: Page) {
  const state = await installQuizFixture(page, 'TEACHER')
  const courseLoad = pauseResponse()
  const studentLoad = pauseResponse()
  const profileLoad = pauseResponse()
  const rosterPages: string[] = []
  const labelRequests: string[] = []
  const outline = {
    id: courseId, title: singleTitle, courseType: 'SECTION', imageUrl: cover, categoryName: 'Tiếng Việt',
    status: 'PUBLISHED', studentCount: 21, primaryInstructor: true, targetExam: 'VNUHCM_DGNL',
    phases: [], sections: [],
  }
  const roadmap = {
    id: roadmapId, title: roadmapTitle, courseType: 'MAIN', imageUrl: null,
    status: 'DRAFT', studentCount: 0, primaryInstructor: false,
    phases: [{ id: 'phase-1' }], sections: [{ id: 'link-1' }, { id: 'link-2' }],
  }
  const chapter = {
    id: QUIZ_IDS.chapter, courseId, title: 'Đọc hiểu', lessonCount: 2, published: true, sequence: 1,
    domainCodes: ['CHAPTER_LABEL'],
  }
  await page.route('**/api/v1/admin/courses**', async (route) => {
    const { pathname } = new URL(route.request().url())
    const base = '/api/v1/admin/courses'
    if (pathname === base) {
      await courseLoad.ready
      return route.fulfill({ json: { success: true, data: { content: [outline, roadmap], totalPages: 1 } } })
    }
    if (pathname === `${base}/${courseId}` || pathname === `${base}/${roadmapId}`) {
      const data = pathname.endsWith(courseId) ? outline : roadmap
      return route.fulfill({ json: { success: true, data } })
    }
    return route.fallback()
  })
  await page.route(`**/api/v1/courses/${courseId}/chapters`, (route) =>
    route.fulfill({ json: { success: true, data: Array.from({ length: 10 }, (_, index) =>
      index === 0 ? chapter : {
        ...chapter, id: `chapter-${index + 1}`, title: `Chương ${index + 1}`, sequence: index + 1,
      }
    ) } })
  )
  await page.route(`**/api/v1/chapters/${QUIZ_IDS.chapter}/lessons`, (route) =>
    route.fulfill({ json: { success: true, data: [
      { id: QUIZ_IDS.lesson, title: 'Tìm ý chính', published: true, sequence: 1, contentType: 'TEXT',
        labels: { skills: [{ code: 'LESSON_LABEL', primary: true }] } },
      { id: QUIZ_IDS.nextLesson, title: 'Suy luận từ văn bản', published: true, sequence: 2, contentType: 'TEXT' },
    ] } })
  )
  await page.route('**/api/v1/authoring/lessons/*/labels', (route) => {
    labelRequests.push(route.request().url())
    return route.fulfill({ status: 403, json: { success: false } })
  })
  await page.route(`**/api/v1/teacher/courses/${courseId}/students?*`, async (route) => {
    const pageNumber = new URL(route.request().url()).searchParams.get('page') ?? ''
    rosterPages.push(pageNumber)
    await studentLoad.ready
    const content = pageNumber === '0' ? [
      { studentId: 'student-1', fullName: 'Nguyễn Quỳnh An', avatarUrl: avatar, enrolledAt: stamp,
        progressPercentage: 63, email: 'student@example.invalid', phone: '0912345678' },
      { studentId: 'student-2', fullName: 'Trần Đức Minh', avatarUrl: null, enrolledAt: stamp,
        progressPercentage: null },
    ] : [
      { studentId: 'student-21', fullName: 'Lê Thu Hà', avatarUrl: null, enrolledAt: stamp,
        progressPercentage: 0 },
    ]
    return route.fulfill({ json: { success: true, data: { content, totalPages: 2 } } })
  })
  await page.route(`**/api/v1/teacher/courses/${courseId}/students/student-1`, async (route) => {
    await profileLoad.ready
    return route.fulfill({ json: { success: true, data: {
      studentId: 'student-1', fullName: 'Nguyễn Quỳnh An', avatarUrl: avatar, email: null,
      courseId, courseTitle: singleTitle,
      account: {
        firstName: 'Nguyễn Quỳnh', lastName: 'An', status: 'ACTIVE', createdAt: stamp, lastLoginAt: stamp,
        studentProfile: { id: 'school-profile-1', schoolName: 'THPT Nguyễn Du', targetUniversity: 'Đại học Quốc gia', grade: 12 },
      },
      enrollment: { status: 'ACTIVE', type: 'PURCHASED', enrolledAt: stamp, startedAt: stamp, completedAt: null, expiresAt: null },
      progress: { lessonCount: 8, completedLessonCount: 5, percentage: 62.5, lastActivityAt: '2026-11-02T03:00:00Z' },
      chapters: [{ courseId, courseTitle: singleTitle, chapterId: QUIZ_IDS.chapter, title: 'Đọc hiểu',
        lessonCount: 2, completedLessonCount: 1 }],
      quizzes: [{ quizId: QUIZ_IDS.quiz, title: 'Kiểm tra chương Đọc hiểu', type: 'CHAPTER', attemptCount: 1,
        bestPercentage: 90, lastPercentage: 90, passed: true, lastSubmittedAt: '2026-11-01T03:00:00Z' }],
      competency: null,
    } } })
  })
  await page.route(`**/api/v1/teacher/courses/${courseId}/students/student-1/mastery`, (route) =>
    route.fulfill({ json: { success: true, data: {
      masteredCount: 1, developingCount: 0, weakCount: 0, dueReviewCount: 0, weakSkills: [], skills: [], subjects: [],
    } } })
  )
  await page.route(`**/api/v1/teacher/courses/${courseId}/students/student-1/roadmap`, (route) =>
    route.fulfill({ json: { success: true, data: {
      hasEnrolledCourse: true, selectedCourseId: courseId, selectedCourseTitle: singleTitle,
      enrolledCourses: [{ courseId, title: singleTitle, courseType: 'SECTION', selected: true }],
      coverage: { totalLessons: 2, labelledLessons: 2, coverageRatio: 1 },
      nextAction: { type: 'STUDY_LESSON', lessonTitle: 'Suy luận từ văn bản' },
      phases: [], weakSkills: [], reviewQueue: [],
    } } })
  )
  return { state, courseLoad, studentLoad, profileLoad, rosterPages, labelRequests }
}

test('teachers browse their class table, see the outline counts, and page through their students', async ({ page }, testInfo) => {
  const { state, courseLoad, studentLoad, profileLoad, rosterPages, labelRequests } = await installTeacherClasses(page)
  await page.goto('/console/teacher/courses')
  try {
    await expect(page.getByText('Đang tải khóa học')).toBeAttached()
    await expect(page.getByRole('columnheader', { name: 'Khóa học' })).toBeVisible()
  } finally {
    courseLoad.release()
  }

  const single = page.getByRole('row', { name: new RegExp(singleTitle) })
  await expect(single.getByRole('cell', { name: '21', exact: true })).toBeVisible()
  await expect(single).toContainText('Khóa lẻ')
  await expect(single).toContainText('Đã xuất bản')
  await expect(single).toContainText('Giáo viên chính')
  await expect(single.locator('img')).toHaveAttribute('src', cover)
  await expect.poll(() => single.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  const roadmap = page.getByRole('row', { name: new RegExp(roadmapTitle) })
  await expect(roadmap.getByRole('cell', { name: '0', exact: true })).toBeVisible()
  await expect(roadmap.getByRole('cell', { name: 'Giáo viên', exact: true })).toBeVisible()
  await expect(roadmap.locator('[role="img"]')).toHaveText('L')
  await expect(page.getByText('VNUHCM_DGNL')).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('teacher-classes-table.png'), fullPage: true })

  await single.getByRole('cell', { name: '21', exact: true }).click()
  await expect(page.getByText('10 chương · 20 bài học')).toBeVisible()
  await page.getByRole('button', { name: 'Mở Đọc hiểu', exact: true }).click()
  await expect(page.getByText('Tìm ý chính')).toBeVisible()
  await expect(page.getByText(/CHAPTER_LABEL|LESSON_LABEL|Không thể tải nhãn/)).toHaveCount(0)
  expect(labelRequests).toEqual([])
  expect(rosterPages).toEqual([])

  await page.getByRole('tab', { name: 'Học viên' }).click()
  try {
    await expect(page.getByText('Đang tải học viên')).toBeAttached()
    await expect(page.getByRole('columnheader', { name: 'Ngày ghi danh' })).toBeVisible()
  } finally {
    studentLoad.release()
  }
  const student = page.getByRole('row', { name: /Nguyễn Quỳnh An/ })
  await expect(student).toContainText('17/10/26')
  await expect(student).toContainText('63%')
  await expect(student.locator('img')).toHaveAttribute('src', avatar)
  await expect(page.getByRole('row', { name: /Trần Đức Minh/ })).toContainText('—')
  await expect(page.getByText(/student@example.invalid|0912345678/)).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('teacher-class-students.png'), fullPage: true })

  await student.click()
  const profile = page.getByRole('dialog', { name: 'Hồ sơ học viên' })
  try {
    await expect(profile.getByRole('status', { name: 'Đang tải hồ sơ học viên' })).toBeVisible()
  } finally {
    profileLoad.release()
  }
  await expect(profile.getByRole('heading', { name: 'Nguyễn Quỳnh An' })).toBeVisible()
  await expect(profile.getByText(/Email|Số điện thoại|Sửa thông tin|Mua online/)).toHaveCount(0)
  await profile.getByRole('tab', { name: 'Hồ sơ', exact: true }).click()
  await expect(profile.getByText('THPT Nguyễn Du')).toBeVisible()
  await expect(profile.getByText('Địa chỉ', { exact: true })).toHaveCount(0)
  await profile.getByRole('tab', { name: 'Năng lực & Lộ trình' }).click()
  await expect(profile.getByText('Đã vững')).toBeVisible()
  await profile.getByRole('tab', { name: 'Lộ trình', exact: true }).click()
  await expect(profile.getByText('Suy luận từ văn bản')).toBeVisible()
  await profile.getByRole('tab', { name: 'Học tập' }).click()
  await expect(profile.getByText('Đại học Quốc gia')).toBeVisible()
  await expect(profile.getByText('Đã hoàn thành 5/8 bài học')).toBeVisible()
  await expect(profile.getByText('Đọc hiểu', { exact: true })).toBeVisible()
  await expect(profile.getByText('Kiểm tra chương Đọc hiểu')).toBeVisible()
  await expect(profile.getByText('90%')).toBeVisible()
  await expect(profile.getByText('Năng lực qua đề thi thử')).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('teacher-student-profile.png'), fullPage: true })
  await page.keyboard.press('Escape')
  await expect(profile).toHaveCount(0)

  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page.getByRole('row', { name: /Lê Thu Hà/ })).toContainText('0%')
  expect([...new Set(rosterPages)]).toEqual(['0', '1'])
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('the roadmap header counts phases and linked courses', async ({ page }) => {
  const { courseLoad, state } = await installTeacherClasses(page)
  courseLoad.release()
  await page.goto('/console/teacher/courses')
  await page.getByRole('button', { name: new RegExp(roadmapTitle) }).click()
  await expect(page.getByText('1 giai đoạn · 2 khóa học')).toBeVisible()
  expect(state.unmatched).toEqual([])
  expect(state.pageErrors).toEqual([])
})
