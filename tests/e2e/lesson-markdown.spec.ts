import { readFileSync } from 'node:fs'
import { expect, test, type Locator } from '@playwright/test'
import type { CourseContentDraft } from '../../src/services/courseContentImportService'
import { IDS, installCrudFixture } from './core-crud-fixture'
import { installQuizFixture, QUIZ_IDS } from './quiz-permissions-fixture'

test.setTimeout(90_000)

const title = 'Luyện trộn Hình học phẳng, không gian và Oxyz'
const courseTitle = 'Luyện Toán theo chuẩn V-ACT'
const content = String.raw`## Cách làm bài
Bấm giờ **8 phút cho 6 câu**. *Vẽ hình nhanh* ra giấy nháp trước khi tính.

- Xác định điểm và đường thẳng.
- Tính khoảng cách.

| Dữ kiện | Công thức |
| --- | --- |
| Khoảng cách | $d = \dfrac{12}{5}$ |

$$
d = \frac{|ax_0 + by_0 + c|}{\sqrt{a^2+b^2}}
$$

**Câu 1.** Tìm khoảng cách từ điểm $A(1; 2)$ đến đường thẳng.
A. 1 B. 2 C. 12/5 D. 10

> Kiểm tra lại dấu trước khi chọn đáp án.

Ghi kết quả vào ${'`d`'}.

<div data-unsafe-lesson-html>Không hiển thị HTML thô</div>
`

async function expectRenderedLesson(lesson: Locator) {
  await expect(lesson.locator('h2')).toHaveText('Cách làm bài')
  await expect(lesson.locator('strong').filter({ hasText: '8 phút cho 6 câu' })).toBeVisible()
  await expect(lesson.locator('em')).toHaveText('Vẽ hình nhanh')
  await expect(lesson.getByRole('listitem')).toHaveCount(2)
  await expect(lesson.getByRole('table')).toBeVisible()
  await expect(lesson.locator('.katex')).toHaveCount(3)
  await expect(lesson.locator('.katex-display .katex')).toBeVisible()
  await expect(lesson.locator('p').filter({ hasText: 'A. 1 B. 2 C. 12/5 D. 10' })).toHaveCSS('white-space', 'pre-line')
  await expect(lesson.locator('blockquote')).toBeVisible()
  await expect(lesson.locator('code')).toHaveText('d')
  await expect(lesson).not.toContainText(/\*\*|\$/)
  await expect(lesson).not.toContainText('Không hiển thị HTML thô')
  await expect(lesson.locator('[data-unsafe-lesson-html]')).toHaveCount(0)
}

test('student reading lesson renders Markdown and math', async ({ page }, testInfo) => {
  await installQuizFixture(page, 'STUDENT')
  const lessonSummary = { id: QUIZ_IDS.lesson, title, contentType: 'TEXT', sequence: 1 }
  await page.route(`**/api/v1/lessons/${QUIZ_IDS.lesson}`, (route) => route.fulfill({
    json: { success: true, data: {
      ...lessonSummary, content, chapterId: QUIZ_IDS.chapter,
      sectionCourseId: QUIZ_IDS.otherCourse, sectionCourseTitle: courseTitle, owned: true, quizzes: [],
    } },
  }))
  await page.route(`**/api/v1/courses/${QUIZ_IDS.otherCourse}/study`, (route) => route.fulfill({
    json: { success: true, data: { phases: [{ sequence: 1, sections: [{ sequence: 1, chapters: [{
      id: QUIZ_IDS.chapter, title: 'Hình học', sequence: 1, lessonCount: 1, completedLessonCount: 0,
      lessons: [lessonSummary],
    }] }] }] } },
  }))

  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(`/student/courses/${QUIZ_IDS.otherCourse}/study/lessons/${QUIZ_IDS.lesson}`, {
    waitUntil: 'domcontentloaded',
  })
  const viewer = page.getByRole('region', { name: 'Nội dung bài học' })
  await expect(viewer.getByRole('heading', { level: 1 })).toHaveText(title)
  await expectRenderedLesson(viewer)
  await expect(page.getByRole('navigation', { name: 'Nội dung khóa học' }).getByText(title)).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('rendered-lesson.png'), animations: 'disabled' })
})

test('a reading lesson with an added library video shows both the player and its text', async ({ page }) => {
  await installQuizFixture(page, 'STUDENT')
  await page.route(`**/api/v1/lessons/${QUIZ_IDS.lesson}`, route => route.fulfill({ json: {
    success: true, data: { id: QUIZ_IDS.lesson, title, contentType: 'TEXT', content,
      chapterId: QUIZ_IDS.chapter, sectionCourseId: QUIZ_IDS.otherCourse, owned: true, quizzes: [],
      videos: [{ id: 'library-video', title: 'Video bổ sung', sequence: 1, durationSeconds: 2 }],
    },
  } }))
  await page.route('**/videos/library-video/stream-url', route => route.fulfill({ json: {
    success: true, data: { streamUrl: 'https://video-fixture.test/hybrid.mp4', expiresInSeconds: 900 },
  } }))
  await page.route('https://video-fixture.test/hybrid.mp4', route => route.fulfill({
    contentType: 'video/mp4', body: readFileSync(new URL('./fixtures/video-thumbnail.mp4', import.meta.url)),
  }))
  await page.goto(`/student/courses/${QUIZ_IDS.otherCourse}/study/lessons/${QUIZ_IDS.lesson}`)
  const viewer = page.getByRole('region', { name: 'Nội dung bài học' })
  await expect(viewer.locator('video')).toBeVisible()
  await expectRenderedLesson(viewer)
})

test('staff workbook preview renders the same reading lesson', async ({ page }) => {
  const state = await installCrudFixture(page)
  state.courses.find((course) => course.id === IDS.section)!.status = 'PUBLISHED'
  const draft: CourseContentDraft = {
    outcomes: [], errors: [],
    chapters: [{
      title: 'Hình học', description: null,
      lessons: [{ title, type: 'TEXT', content, video: null, preview: false }],
    }],
  }
  await page.route('**/api/v1/admin/courses/content-import/preview', (route) =>
    route.fulfill({ json: { success: true, data: draft } })
  )

  await page.goto(`/console/staff/courses?courseId=${IDS.section}&tab=content`, {
    waitUntil: 'domcontentloaded',
  })
  await page.getByRole('button', { name: 'Nhập từ Excel', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Nhập từ Excel' })
  await dialog.locator('input[accept=".xlsx"]').setInputFiles({
    name: 'noi-dung.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from('Workbook parsed by the API fixture'),
  })
  await dialog.getByRole('button', { name: 'Mở Hình học' }).click()
  await dialog.getByRole('button', { name: 'Xem nội dung', exact: true }).click()
  const row = dialog.getByRole('listitem').filter({ has: page.getByText(title, { exact: true }) }).last()
  await expectRenderedLesson(row)
  await row.getByRole('button', { name: 'Ẩn nội dung', exact: true }).click()
  await expect(row.locator('h2')).toHaveCount(0)
})
