import { expect, test, type Page } from '@playwright/test'
import { installQuizFixture, QUIZ_IDS } from './quiz-permissions-fixture'
import type { StudentProfile } from '../../src/services/userService'
import type { CourseExamSummary, CourseStudyLiveClass } from '../../src/services/courseService'
import type { LessonDetail, LessonProgress, UpdateLessonProgressRequest } from '../../src/services/lessonService'
import type { PlacementPlan } from '../../src/services/placementPlanService'

// The practice panel on the same tab reads its free exam's history; the course analytics never ask for it.
const FREE_EXAM_ID = 'placement-qa'

const profilePath = '/student/learning-profile'
// The score chart reads as one group that is walked point by point with the arrow keys.
const SCORE_CHART = 'Biểu đồ điểm. Dùng phím mũi tên để xem từng lượt.'

test('Lesson workspace lists chapters and videos, saves the selected video and keeps course navigation', async ({ page }, testInfo) => {
  await installProfile(page)
  const ids = [QUIZ_IDS.lesson, QUIZ_IDS.nextLesson, 'pdf-lesson']
  const titles = ['Bài học nhiều video', 'Bài đọc tài liệu', 'Tài liệu PDF']
  const writes: (UpdateLessonProgressRequest & { lessonId: string })[] = []
  const streams: string[] = []
  let studyStatus = 200
  let lessonStatus = 200
  const videos = [
    { id: 'video-one', lessonId: ids[0], title: 'Video phần 1', durationSeconds: 60, sequence: 1, videoUrl: null, createdAt: null },
    { id: 'video-two', lessonId: ids[0], title: 'Video phần 2', durationSeconds: 120, sequence: 2, videoUrl: null, createdAt: null },
  ]
  const progresses = new Map(ids.map(id => [id, { lessonId: id, status: 'NOT_STARTED', progressPercentage: 0, watchDurationSeconds: 0,
    startedAt: null, completedAt: null, sectionCourseId: QUIZ_IDS.otherCourse, sectionProgressPercentage: 0, chapterCompleted: false,
    ...(id === ids[0] ? { lastVideoId: 'video-one', videos: videos.map(video => ({ videoId: video.id, title: video.title,
      watchedSeconds: 0, durationSeconds: video.durationSeconds, percentage: 0, completed: false })) } : {}),
  } as LessonProgress]))
  await page.route(url => /^\/api\/v1\/lessons\/[^/]+$/.test(url.pathname), route => {
    const id = new URL(route.request().url()).pathname.split('/').at(-1)!
    const index = ids.indexOf(id)
    const lesson: LessonDetail = { id, title: titles[index], description: 'Nội dung được cấu hình từ BE.', contentType: index === 0 ? 'VIDEO' : index === 1 ? 'ARTICLE' : 'TEXT',
      content: index === 1 ? 'Tài liệu đọc của bài học.\n\nNội dung thứ hai.\n\n' + Array.from({ length: 60 }, (_, part) => `Nội dung ôn tập phần ${part + 1}.`).join('\n\n') : index === 2 ? 'https://lesson-media.example.invalid/document.pdf' : null,
      videoUrl: null, durationSeconds: index === 0 ? 180 : null, sequence: index + 1, preview: false,
      chapterId: QUIZ_IDS.chapter, chapterTitle: 'Chương học thử', sectionCourseId: QUIZ_IDS.otherCourse, sectionCourseTitle: 'Khóa nhỏ học thử',
      owned: true, progress: progresses.get(id)!, quizzes: [], videos: index === 0 ? videos : [],
      previousLessonId: ids[index - 1] ?? null, nextLessonId: ids[index + 1] ?? null }
    return route.fulfill({ status: lessonStatus, json: lessonStatus === 200 ? { success: true, data: lesson } : { success: false, message: 'Không có quyền kiểm thử' } })
  })
  await page.route(url => /^\/api\/v1\/lessons\/[^/]+\/progress$/.test(url.pathname), route => {
    const id = new URL(route.request().url()).pathname.split('/').at(-2)!
    const body = route.request().postDataJSON() as UpdateLessonProgressRequest
    writes.push({ ...body, lessonId: id })
    const progress = progresses.get(id)!
    progress.status = body.completed || progress.status === 'COMPLETED' ? 'COMPLETED' : 'IN_PROGRESS'
    if (body.videoId) {
      const video = progress.videos!.find(item => item.videoId === body.videoId)!
      video.watchedSeconds = Math.max(video.watchedSeconds, body.watchDurationSeconds)
      progress.lastVideoId = body.videoId
      progress.watchDurationSeconds = progress.videos!.reduce((sum, item) => sum + item.watchedSeconds, 0)
    }
    progress.progressPercentage = progress.status === 'COMPLETED' ? 100 : 10
    return route.fulfill({ json: { success: true, data: progress } })
  })
  await page.route(url => url.pathname === `/api/v1/courses/${QUIZ_IDS.otherCourse}/study`, route => route.fulfill({ status: studyStatus,
    json: studyStatus === 200 ? { success: true, data: { courseId: QUIZ_IDS.otherCourse, title: 'Khóa nhỏ học thử', courseType: 'SECTION', phases: [{ id: null, gifts: [], sections: [{
      sectionCourseId: QUIZ_IDS.otherCourse, title: 'Khóa nhỏ học thử', sequence: 1, chapters: [{ id: QUIZ_IDS.chapter, title: 'Chương học thử', sequence: 1, lessonCount: 3,
        completedLessonCount: 0, quizzes: [], lessons: [...ids.map((id, index) => ({ id, title: titles[index], sequence: index + 1,
          status: progresses.get(id)!.status, contentType: index === 0 ? 'VIDEO' : 'TEXT', quizzes: [] })),
          ...Array.from({ length: 25 }, (_, index) => ({ id: `extra-${index}`, title: `Bài ôn tập ${index + 1}`, sequence: index + 4,
            status: 'NOT_STARTED', contentType: 'TEXT', quizzes: [] }))] }],
    }] }] } } : { success: false, message: 'Không thể tải danh sách kiểm thử' },
  }))
  await page.route(url => /\/videos\/[^/]+\/stream-url$/.test(url.pathname), route => {
    const id = new URL(route.request().url()).pathname.split('/').at(-2)!
    streams.push(id)
    return route.fulfill({ json: { success: true, data: { streamUrl: `https://lesson-media.example.invalid/${id}.wav`, expiresInSeconds: 300 } } })
  })
  // Silent PCM media gives the native video element real metadata without any external request.
  const samples = 8000 * 120
  const wav = Buffer.alloc(44 + samples * 2)
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34)
  wav.write('data', 36); wav.writeUInt32LE(samples * 2, 40)
  await page.route('https://lesson-media.example.invalid/**', route => route.request().url().endsWith('.pdf')
    ? route.fulfill({ contentType: 'application/pdf', body: '%PDF-1.4\n%%EOF' })
    : route.fulfill({ contentType: 'audio/wav', body: wav }))
  await page.setViewportSize({ width: 1440, height: 1000 })
  const studyPath = `/student/courses/${QUIZ_IDS.course}/study`
  const lessonPath = `/student/courses/${QUIZ_IDS.otherCourse}/study/lessons`
  await page.goto(studyPath, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Tiếp tục học', exact: true }).click()
  const menu = page.getByRole('navigation', { name: 'Nội dung khóa học', exact: true })
  // A video lesson opens with the outline folded; its videos are chosen above the player.
  const chooser = page.getByRole('region', { name: 'Video bài học', exact: true })
  await expect(menu).toHaveCount(0)
  await expect(chooser.getByRole('button', { name: 'Video phần 1', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Bài trước', exact: true })).toBeDisabled()
  // The player reports only the pause of a video that has started, as a learner's pause always is; muted, the video
  // may start without a click. While it plays, the player reads the time on its own frames.
  const pauseAt = async (seconds: number) => {
    await expect.poll(() => page.locator('video').evaluate((video: HTMLVideoElement) => video.readyState)).toBeGreaterThanOrEqual(1)
    await page.locator('video').evaluate(async (video: HTMLVideoElement, at: number) => {
      video.muted = true
      await video.play()
      Object.defineProperty(video, 'currentTime', { configurable: true, value: at })
      video.dispatchEvent(new Event('timeupdate'))
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      video.pause()
    }, seconds)
  }
  await pauseAt(15)
  await expect.poll(() => writes.some(write => write.videoId === 'video-one' && write.watchDurationSeconds === 15)).toBe(true)
  await chooser.getByRole('button', { name: 'Video phần 2', exact: true }).click()
  await expect(chooser.getByRole('button', { name: 'Video phần 2', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await pauseAt(21)
  await expect.poll(() => writes.some(write => write.videoId === 'video-two' && write.watchDurationSeconds === 21)).toBe(true)
  await page.locator('video').evaluate((video: HTMLVideoElement) => {
    Object.defineProperty(video, 'currentTime', { configurable: true, value: 28 })
    video.dispatchEvent(new Event('timeupdate'))
    window.dispatchEvent(new Event('pagehide'))
    window.dispatchEvent(new Event('pagehide'))
  })
  await expect.poll(() => writes.filter(write => write.videoId === 'video-two' && write.watchDurationSeconds === 28).length).toBe(1)
  await page.locator('video').evaluate((video: HTMLVideoElement) => {
    Object.defineProperty(video, 'currentTime', { configurable: true, value: 30 })
    video.dispatchEvent(new Event('timeupdate'))
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
  })
  await expect.poll(() => writes.filter(write => write.videoId === 'video-two' && write.watchDurationSeconds === 30).length).toBe(1)
  expect(streams).toContain('video-two')
  // Opened, the outline lists the lesson's videos with the playing one marked, and takes over choosing them.
  await page.getByRole('button', { name: 'Hiện danh sách bài học', exact: true }).click()
  await expect(menu.getByRole('button', { name: /Video phần 2/ })).toHaveAttribute('aria-current', 'true')
  await expect(chooser.getByRole('button', { name: /^Video phần \d$/ })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('lesson-workspace-video.png'), fullPage: true })
  await page.getByRole('button', { name: 'Ẩn danh sách bài học', exact: true }).click()
  await expect(menu).toHaveCount(0)
  await expect(chooser.getByRole('button', { name: 'Video phần 1', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Bài tiếp theo', exact: true }).click()
  await expect(page).toHaveURL(`${lessonPath}/${ids[1]}`)
  await expect(page.getByText('Tài liệu đọc của bài học.', { exact: true })).toBeVisible()
  await expect(menu).toBeVisible()
  const reader = page.getByRole('region', { name: 'Nội dung bài học', exact: true })
  const listPanel = page.locator('#lesson-workspace-menu')
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)).toBe(true)
  await reader.evaluate(element => { element.scrollTop = 300 })
  expect(await reader.evaluate(element => element.scrollTop)).toBe(300)
  expect(await listPanel.evaluate(element => element.scrollTop)).toBe(0)
  await listPanel.evaluate(element => { element.scrollTop = 200 })
  expect(await listPanel.evaluate(element => element.scrollTop)).toBe(200)
  expect(await reader.evaluate(element => element.scrollTop)).toBe(300)
  await reader.evaluate(element => { element.scrollTop = 0 })
  await page.getByRole('button', { name: 'Đánh dấu hoàn thành', exact: true }).click()
  await expect(page.getByText('Tiến độ bài học: 100%', { exact: true })).toBeVisible()
  expect(writes.some(write => write.lessonId === ids[1] && write.completed && !write.videoId)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('lesson-workspace-text.png'), fullPage: true })
  await page.getByRole('button', { name: 'Bài tiếp theo', exact: true }).click()
  await expect(page.getByTitle('Tài liệu: Tài liệu PDF', { exact: true })).toHaveAttribute('src', 'https://lesson-media.example.invalid/document.pdf')
  await expect(page.getByRole('button', { name: 'Bài tiếp theo', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Mở Gia sư AI', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Học cùng Gia sư AI' })).toBeVisible()
  await page.getByRole('button', { name: 'Để sau', exact: true }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)).toBe(true)
  await page.getByRole('button', { name: 'Ẩn danh sách bài học', exact: true }).click()
  await page.getByRole('button', { name: 'Hiện danh sách bài học', exact: true }).click()
  await expect(menu).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('lesson-workspace-mobile.png'), fullPage: true })
  studyStatus = 500
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Hiện danh sách bài học', exact: true }).click()
  await expect(menu.getByText(/Chưa tải được danh sách/)).toBeVisible()
  await expect(page.getByTitle('Tài liệu: Tài liệu PDF', { exact: true })).toBeVisible()
  studyStatus = 200
  await menu.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect(menu.getByRole('button', { name: /Bài đọc tài liệu/ })).toBeVisible()
  lessonStatus = 403
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Chưa thể truy cập bài học', { exact: true })).toBeVisible()
  await expect(page.locator('video')).toHaveCount(0)
  await page.getByRole('button', { name: 'Quay lại khóa học', exact: true }).click()
  await expect(page).toHaveURL(studyPath)
})

test('Course curriculum keeps only overall progress and colors completed and active lessons from backend state', async ({ page }, testInfo) => {
  await installProfile(page)
  const giftBase = { phaseId: 'color-phase', lessonCount: 3, completedLessonCount: 0, progressPercentage: 0, chapterCount: 1 }
  await page.route(url => url.pathname === `/api/v1/courses/${QUIZ_IDS.course}/study`, route => route.fulfill({ json: { success: true, data: {
    courseId: QUIZ_IDS.course, courseType: 'MAIN', title: 'Khóa học có trạng thái', totalLessons: 9, completedLessons: 3, progressPercentage: 33,
    continueLessonId: QUIZ_IDS.nextLesson, continueSectionCourseId: QUIZ_IDS.otherCourse,
    phases: [{ id: 'color-phase', name: 'Giai đoạn nền tảng', sequence: 1, progressPercentage: 33, sections: [], gifts: [
      { ...giftBase, courseId: 'completed-gift', title: 'Khóa nhỏ đã hoàn thành', completedLessonCount: 3, progressPercentage: 100 },
      { ...giftBase, courseId: QUIZ_IDS.otherCourse, title: 'Khóa nhỏ đang học' },
      { ...giftBase, courseId: 'not-started-gift', title: 'Khóa nhỏ chưa học' },
    ] }],
  } } }))
  await page.route(url => url.pathname === `/api/v1/courses/${QUIZ_IDS.otherCourse}/study`, route => route.fulfill({ json: { success: true, data: {
    courseId: QUIZ_IDS.otherCourse, title: 'Khóa nhỏ đang học', totalLessons: 3, completedLessons: 0, progressPercentage: 0,
    phases: [{ id: null, gifts: [], sections: [{ sectionCourseId: QUIZ_IDS.otherCourse, title: 'Khóa nhỏ đang học', chapters: [{
      id: QUIZ_IDS.chapter, title: 'Chương đang học', lessonCount: 3, completedLessonCount: 1, completed: false, quizzes: [],
      lessons: [
        { id: QUIZ_IDS.lesson, title: 'Bài đã hoàn thành', status: 'COMPLETED', contentType: 'TEXT', sequence: 1, quizzes: [] },
        { id: QUIZ_IDS.nextLesson, title: 'Bài đang học dở', status: 'IN_PROGRESS', contentType: 'TEXT', sequence: 2, quizzes: [] },
        { id: 'not-started-lesson', title: 'Bài chưa bắt đầu', status: 'NOT_STARTED', contentType: 'TEXT', sequence: 3, quizzes: [] },
      ],
    }] }] }],
  } } }))
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(`/student/courses/${QUIZ_IDS.course}/study`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('progressbar')).toHaveCount(1)
  for (const [name, state] of [['Khóa nhỏ đã hoàn thành', 'completed'], ['Khóa nhỏ đang học', 'in-progress'], ['Khóa nhỏ chưa học', 'not-started']]) {
    await expect(page.getByRole('button', { name: new RegExp(name) }).locator('xpath=../..')).toHaveAttribute('data-learning-state', state)
  }
  const completed = page.getByRole('button', { name: /Bài đã hoàn thành/ })
  const active = page.getByRole('button', { name: /Bài đang học dở/ })
  const pending = page.getByRole('button', { name: /Bài chưa bắt đầu/ })
  await expect(completed).toHaveAttribute('data-learning-state', 'completed')
  await expect(active).toHaveAttribute('data-learning-state', 'in-progress')
  await expect(pending).toHaveAttribute('data-learning-state', 'not-started')
  const colors = await Promise.all([completed, active, pending].map(row => row.evaluate(element => getComputedStyle(element).backgroundColor)))
  expect(colors[0]).not.toBe(colors[1])
  expect(colors[1]).toBe(colors[2])
  await page.screenshot({ path: testInfo.outputPath('curriculum-states-desktop.png'), fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('curriculum-states-mobile.png'), fullPage: true })
})

test('Course live cards respect joinability, timezone, recordings, filters and pagination', async ({ page }, testInfo) => {
  await installProfile(page)
  const base: CourseStudyLiveClass = { id: 'session-next', title: 'Buổi học gần nhất', startTime: '2026-11-17T03:00:00Z',
    endTime: '2026-11-17T04:00:00Z', timezone: 'Asia/Ho_Chi_Minh', status: 'SCHEDULED',
    provider: 'ZOOM', instructorName: 'Giảng viên QA', joinable: false, meetingUrl: null, admitted: false, joinPrice: 0,
    type: 'COURSE', seriesName: 'Luyện đề tổng hợp', dayNumber: 1 }
  let liveNext = false
  let status = 200
  const replays: Record<string, string[]> = {
    'past-with-recording': ['https://example.invalid/recording'],
    'past-multiple': ['https://example.invalid/recording-one', 'https://example.invalid/recording-two'],
  }
  await page.route(url => /^\/api\/v1\/live-classes\/[^/]+\/recordings$/.test(url.pathname), route => {
    const [, , , , id] = new URL(route.request().url()).pathname.split('/')
    const data = (replays[id] ?? []).map((recordingUrl, index) => ({ id: `${id}-${index}`, status: 'READY', recordingUrl }))
    return route.fulfill({ json: { success: true, data } })
  })
  await page.route(url => url.pathname === `/api/v1/courses/${QUIZ_IDS.course}/live-classes`, route => route.fulfill({
    status, json: status === 200 ? { success: true, data: { courseId: QUIZ_IDS.course, courseTitle: 'Khóa QA',
      next: { ...base, status: liveNext ? 'LIVE' : 'SCHEDULED', joinable: liveNext, admitted: liveNext }, upcoming: [
        { ...base, status: liveNext ? 'LIVE' : 'SCHEDULED', joinable: liveNext, admitted: liveNext },
        { ...base, id: 'session-live', title: 'Buổi đang diễn ra', status: 'LIVE', joinable: true, admitted: true },
        { ...base, id: 'session-later', title: 'Buổi chưa được tham gia', joinPrice: 2 },
        { ...base, id: 'session-paid-live', title: 'Buổi đang diễn ra có phí', status: 'LIVE', joinable: true, joinPrice: 2 },
        { ...base, id: 'session-free-live', title: 'Buổi miễn phí đang diễn ra', status: 'LIVE', joinable: true, joinPrice: 0 },
      ], past: [
        // a past class asks for its replays only when it has some
        { ...base, id: 'past-with-recording', title: 'Buổi có bản ghi', status: 'COMPLETED', recordingCount: 1 },
        { ...base, id: 'past-no-recording', title: 'Buổi chưa có bản ghi', status: 'COMPLETED', recordingCount: 0 },
        { ...base, id: 'past-multiple', title: 'Buổi có nhiều bản ghi', status: 'COMPLETED', recordingCount: 2 },
      ] } } : { success: false, message: 'Không lấy được lịch kiểm thử' },
  }))
  await page.setViewportSize({ width: 1440, height: 1000 })
  const url = `/student/courses/${QUIZ_IDS.course}/study?tab=live`
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  const list = page.getByRole('list', { name: 'Danh sách lớp học trực tuyến', exact: true })
  const cards = list.getByRole('listitem')
  await expect(cards).toHaveCount(6)
  await expect(page.getByRole('tab', { name: /^Tất cả 8$/ })).toBeVisible()
  await expect(cards.nth(0).getByText('10:00 – 11:00', { exact: true })).toBeVisible()
  await expect(cards.nth(0).getByText('Giờ học · GMT+7', { exact: true })).toBeVisible()
  await expect(cards.nth(0).getByText('Giảng viên QA', { exact: true })).toBeVisible()
  // A class not yet open for seats says when its room opens (15 minutes before, by default) and offers no button.
  await expect(cards.nth(0).getByText('Mở lớp lúc 09:45', { exact: true })).toBeVisible()
  await expect(cards.nth(0).getByRole('button')).toHaveCount(0)
  await expect(cards.nth(1).getByRole('button', { name: 'Vào lớp', exact: true })).toBeEnabled()
  await expect(cards.nth(2).getByText('Mở lớp lúc 09:45', { exact: true })).toBeVisible()
  await expect(cards.nth(3).getByRole('button', { name: 'Vào lớp · 2 Star', exact: true })).toBeEnabled()
  await expect(cards.nth(4).getByRole('button', { name: 'Vào lớp', exact: true })).toBeEnabled()
  await expect(cards.nth(5).getByRole('link', { name: 'Xem lại', exact: true })).toHaveAttribute('href', 'https://example.invalid/recording')
  await page.screenshot({ path: testInfo.outputPath('course-live-cards-desktop.png'), fullPage: true })
  await page.getByRole('button', { name: 'Trang lớp học sau', exact: true }).click()
  await expect(cards).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Trang lớp học sau', exact: true })).toBeDisabled()
  await page.getByRole('tab', { name: /^Đã qua/ }).click()
  await expect(cards).toHaveCount(3)
  await expect(cards.nth(1).getByRole('link')).toHaveCount(0)
  // A class with several recordings replays the first one ready.
  await expect(cards.nth(2).getByRole('link', { name: 'Xem lại', exact: true })).toHaveAttribute('href', 'https://example.invalid/recording-one')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('tab', { name: /^Đã qua/ })).toHaveAttribute('aria-selected', 'true')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('course-live-cards-mobile.png'), fullPage: true })
  await page.getByRole('tab', { name: /^Sắp tới/ }).click()
  liveNext = true
  await page.getByRole('button', { name: 'Tải lại lịch học trực tuyến', exact: true }).click()
  await expect(cards.nth(0).getByRole('button', { name: 'Vào lớp', exact: true })).toBeEnabled()
  status = 403
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Bạn chưa có quyền tham gia lớp học của khóa này', { exact: true })).toBeVisible()
  await expect(list).toHaveCount(0)
  status = 500
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Không thể tải lịch học trực tuyến', { exact: true })).toBeVisible()
  status = 200
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect(cards).toHaveCount(5)
})

test('Course exam cards preserve backend states, zero scores and the return to exams on desktop and mobile', async ({ page }, testInfo) => {
  await installProfile(page)
  await installStudyWithoutQuizzes(page)
  const base: CourseExamSummary = { id: 'exam-new', type: 'EXAM', title: 'Đề thi thử số 1', questionCount: 120,
    durationMinutes: 150, maxAttempts: 3, passingPercentage: 60, showAnswers: false,
    availableFrom: null, availableUntil: null, practiceAllowed: false, attemptsUsed: 0,
    bestPercentage: null, passed: false, locked: false, lockReason: null, inProgressAttemptId: null }
  const exams: CourseExamSummary[] = [base,
    { ...base, id: 'exam-progress', title: 'Đề đang làm', attemptsUsed: 1, inProgressAttemptId: 'active-attempt' },
    { ...base, id: 'exam-zero', title: 'Đề đã làm điểm không', attemptsUsed: 1, bestPercentage: 0 },
    { ...base, id: 'exam-passed', title: 'Đề đã đạt', attemptsUsed: 2, bestPercentage: 80, passed: true, showAnswers: true },
    { ...base, id: 'exam-closed', title: 'Đề đã hết hạn', locked: true, lockReason: 'CLOSED', availableUntil: '2026-01-01T00:00:00Z' },
    { ...base, id: 'exam-full', title: 'Đề hết lượt', locked: true, lockReason: 'NO_ATTEMPTS_LEFT', attemptsUsed: 3, bestPercentage: 20 },
    { ...base, id: 'exam-future', title: 'Đề chưa mở', locked: true, lockReason: 'NOT_OPEN_YET', availableFrom: '2030-01-01T00:00:00Z' },
  ]
  let responseStatus = 200
  await page.route(url => url.pathname === `/api/v1/courses/${QUIZ_IDS.course}/exams`, route => route.fulfill({
    status: responseStatus, json: responseStatus === 200 ? { success: true, data: exams } : { success: false, message: 'Không thể lấy đề kiểm thử' },
  }))
  await page.setViewportSize({ width: 1440, height: 1000 })
  const studyPath = `/student/courses/${QUIZ_IDS.course}/study?tab=exams`
  await page.goto(studyPath, { waitUntil: 'domcontentloaded' })
  const list = page.getByRole('list', { name: 'Danh sách bài thi', exact: true })
  const cards = list.getByRole('listitem')
  await expect(cards).toHaveCount(6)
  await expect(cards.nth(0).getByText('120 câu hỏi')).toBeVisible()
  await expect(cards.nth(0).getByText('150 phút')).toBeVisible()
  await expect(cards.nth(0).getByText('Chưa có điểm')).toBeVisible()
  await expect(cards.nth(2).getByText('0%', { exact: true })).toBeVisible()
  await expect(cards.nth(3).getByText('80%', { exact: true })).toBeVisible()
  await expect(cards.nth(4).getByText('Đã đóng', { exact: true })).toBeVisible()
  await expect(cards.nth(5).getByText('Hết lượt chính thức', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Trang bài thi trước', exact: true })).toBeDisabled()
  const firstRow = await Promise.all([0, 1, 2].map(index => cards.nth(index).boundingBox()))
  expect(Math.abs(firstRow[0]!.y - firstRow[2]!.y)).toBeLessThan(2)
  await list.screenshot({ path: testInfo.outputPath('course-exam-cards-desktop.png') })
  await page.getByRole('button', { name: 'Trang bài thi sau', exact: true }).click()
  await expect(cards).toHaveCount(1)
  await expect(cards.nth(0).getByText('Chưa mở', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Trang bài thi sau', exact: true })).toBeDisabled()
  await cards.nth(0).getByRole('button', { name: 'Xem chi tiết Đề chưa mở', exact: true }).click()
  await expect(page).toHaveURL('/student/assessments/quizzes/exam-future')
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click()
  await expect(page).toHaveURL(`${studyPath}&examPage=2`)
  await expect(cards).toHaveCount(1)
  await page.getByRole('button', { name: 'Trang bài thi trước', exact: true }).click()
  await page.getByRole('tab', { name: /^Đã làm/ }).click()
  await expect(cards).toHaveCount(3)
  await expect(cards.nth(0).getByText('0%', { exact: true })).toBeVisible()
  await expect(cards.nth(0)).toHaveAttribute('data-completed', 'true')
  await expect(page.getByRole('navigation', { name: 'Phân trang bài thi', exact: true })).toHaveCount(0)
  await list.screenshot({ path: testInfo.outputPath('course-exam-cards-completed.png') })
  await page.getByRole('tab', { name: /^Chưa làm/ }).click()
  await expect(cards).toHaveCount(4)
  await expect(cards.nth(1).getByText('Đang làm', { exact: true })).toBeVisible()
  await page.getByRole('tab', { name: /^Tất cả/ }).click()
  await cards.nth(1).getByRole('button', { name: 'Tiếp tục Đề đang làm', exact: true }).click()
  await expect(page).toHaveURL('/student/assessments/quizzes/exam-progress')
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click()
  await expect(page).toHaveURL(studyPath)
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await list.screenshot({ path: testInfo.outputPath('course-exam-cards-mobile.png') })
  responseStatus = 403
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Bạn chưa có quyền xem bài thi', { exact: true })).toBeVisible()
  await expect(list).toHaveCount(0)
  responseStatus = 500
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Không thể tải bài thi', { exact: true })).toBeVisible()
  responseStatus = 200
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect(cards).toHaveCount(6)
})

test('The course exam tab also lists lesson quizzes and keeps them when the exam list fails', async ({ page }) => {
  await installProfile(page)
  const exam: Pick<CourseExamSummary, 'id' | 'title'> = { id: 'exam-new', title: 'Đề thi thử số 1' }
  let responseStatus = 200
  await page.route(url => url.pathname === `/api/v1/courses/${QUIZ_IDS.course}/exams`, route => route.fulfill({
    status: responseStatus, json: responseStatus === 200 ? { success: true, data: [{ ...exam, type: 'EXAM', questionCount: 120,
      attemptsUsed: 0, bestPercentage: null, passed: false, locked: false }] } : { success: false, message: 'Không thể lấy đề kiểm thử' },
  }))
  await page.goto(`/student/courses/${QUIZ_IDS.course}/study?tab=exams`, { waitUntil: 'domcontentloaded' })
  const cards = page.getByRole('list', { name: 'Danh sách bài thi', exact: true }).getByRole('listitem')
  await expect(cards.filter({ hasText: exam.title })).toHaveCount(1)
  const listed = await cards.count()
  expect(listed).toBeGreaterThan(1)
  await expect(page.getByText('Một số bài kiểm tra chưa tải được.')).toHaveCount(0)
  responseStatus = 500
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Một số bài kiểm tra chưa tải được.')).toBeVisible()
  await expect(cards).toHaveCount(listed - 1)
})

test('Course study tabs show empty mascots and the draggable tutor shows guidance on every click', async ({ page }, testInfo) => {
  await installProfile(page)
  await installStudyWithoutQuizzes(page)
  await page.route(url => url.pathname === `/api/v1/courses/${QUIZ_IDS.course}/exams`, route => route.fulfill({ json: { success: true, data: [] } }))
  await page.route(url => url.pathname === `/api/v1/courses/${QUIZ_IDS.course}/live-classes`, route => route.fulfill({ json: { success: true, data: { next: null, upcoming: [], past: [] } } }))
  await page.route(url => url.pathname === '/api/v1/student/ai/requests', route => route.fulfill({ json: { success: true, data: { content: [], last: true } } }))
  await page.setViewportSize({ width: 1440, height: 900 })
  const studyPath = `/student/courses/${QUIZ_IDS.course}/study`
  await page.goto(`${studyPath}?tab=plan`, { waitUntil: 'domcontentloaded' })
  await expect(page).toHaveURL(studyPath)
  await expect(page.getByRole('tab', { name: 'Lộ trình học', exact: true })).toHaveCount(0)
  await page.getByRole('tab', { name: 'Bài thi', exact: true }).click()
  await expect(page.getByText('Khóa học chưa có bài thi', { exact: true })).toBeVisible()
  await expect(page.getByRole('tabpanel').locator('img[src="/mascot/03.png"]')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('course-tabs-empty-desktop.png') })
  await page.getByRole('tab', { name: 'Lớp học trực tuyến', exact: true }).click()
  await expect(page.getByText('Chưa có lịch học trực tuyến', { exact: true })).toBeVisible()
  await expect(page.getByRole('tabpanel').locator('img[src="/mascot/03.png"]')).toBeVisible()
  const launcher = page.getByRole('button', { name: 'Mở Gia sư AI', exact: true })
  const before = (await launcher.boundingBox())!
  await page.mouse.move(before.x + 48, before.y + 40)
  await page.mouse.down()
  await page.mouse.move(before.x - 150, before.y - 100, { steps: 10 })
  await page.mouse.up()
  const after = (await launcher.boundingBox())!
  expect(after.x).toBeLessThan(before.x - 100)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(`${studyPath}?tab=live`)
  await launcher.click()
  const guide = page.getByRole('dialog', { name: 'Học cùng Gia sư AI' })
  await expect(guide).toBeVisible()
  await expect(guide.locator('img')).toHaveCount(0)
  await expect(guide.getByText(/Kéo mascot/)).toHaveCount(0)
  await guide.screenshot({ path: testInfo.outputPath('tutor-guide-desktop.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await guide.screenshot({ path: testInfo.outputPath('tutor-guide-mobile.png') })
  await page.setViewportSize({ width: 1440, height: 900 })
  await guide.getByRole('button', { name: 'Để sau', exact: true }).click()
  await expect(page).toHaveURL(`${studyPath}?tab=live`)
  await launcher.click()
  await guide.getByRole('button', { name: 'Bắt đầu dùng', exact: true }).click()
  await expect(page).toHaveURL('/student/tutor')
  await page.getByRole('button', { name: 'Quay lại học tập', exact: true }).click()
  await expect(page).toHaveURL(`${studyPath}?tab=live`)
  await launcher.click()
  await expect(guide).toBeVisible()
  await guide.getByRole('button', { name: 'Bắt đầu dùng', exact: true }).click()
  await expect(page).toHaveURL('/student/tutor')
  await page.getByRole('button', { name: 'Quay lại học tập', exact: true }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(async () => (await launcher.boundingBox())!.x + SIZE_FOR_TEST).toBeLessThanOrEqual(390)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('course-tabs-empty-mobile.png'), fullPage: true })
})

const SIZE_FOR_TEST = 96

test('Course gifts expand lessons inline, retain course context and keep mascot inside the banner', async ({ page }, testInfo) => {
  await installProfile(page)
  let giftReads = 0
  const chapter = {
    id: QUIZ_IDS.chapter, title: 'Chương học trực tiếp', sequence: 1, lessonCount: 1,
    completedLessonCount: 0, completed: false, quizzes: [], lessons: [{
      id: QUIZ_IDS.lesson, title: 'Bài học trong khóa nhỏ', sequence: 1, contentType: 'VIDEO',
      durationSeconds: 60, status: 'NOT_STARTED', quizzes: [],
    }],
  }
  await page.route(url => url.pathname === `/api/v1/courses/${QUIZ_IDS.course}/study`, route => route.fulfill({ json: { success: true, data: {
    courseId: QUIZ_IDS.course, title: 'Khóa chính kiểm thử', courseType: 'MAIN', totalLessons: 1,
    completedLessons: 0, progressPercentage: 0, continueLessonId: null, continueSectionCourseId: null,
    phases: [{ id: 'inline-phase', name: 'Giai đoạn kiểm thử', sequence: 1, progressPercentage: 0,
      sections: [], gifts: [{ courseId: QUIZ_IDS.otherCourse, title: 'Khóa nhỏ xổ xuống', lessonCount: 1,
        completedLessonCount: 0, progressPercentage: 0 }] }],
  } } }))
  await page.route(url => url.pathname === `/api/v1/courses/${QUIZ_IDS.otherCourse}/study`, route => {
    giftReads++
    return route.fulfill({ json: { success: true, data: {
      courseId: QUIZ_IDS.otherCourse, title: 'Khóa nhỏ xổ xuống', courseType: 'SECTION',
      phases: [{ id: null, gifts: [], sections: [{ sectionCourseId: QUIZ_IDS.otherCourse,
        title: 'Khóa nhỏ xổ xuống', progressPercentage: 0, lessonCount: 1, completedLessonCount: 0,
        chapters: [chapter] }] }],
    } } })
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  const studyPath = `/student/courses/${QUIZ_IDS.course}/study`
  await page.goto(studyPath, { waitUntil: 'domcontentloaded' })
  const gift = page.getByRole('button', { name: 'Khóa nhỏ xổ xuống' })
  await expect(gift).toBeVisible()
  expect(giftReads).toBe(0)
  await gift.click()
  const chapterButton = page.getByRole('button', { name: 'Chương học trực tiếp' })
  await expect(chapterButton).toBeVisible()
  await expect(chapterButton).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByText('Khóa nhỏ xổ xuống', { exact: true })).toHaveCount(1)
  await expect(page.getByRole('progressbar', { name: 'Khóa nhỏ xổ xuống', exact: true })).toHaveCount(0)
  await expect(page.getByRole('progressbar', { name: 'Tiến độ khóa học', exact: true })).toHaveCount(1)
  await chapterButton.click()
  await expect(page.getByText('Bài học trong khóa nhỏ', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(studyPath)
  await expect(page.getByRole('link', { name: 'Vào học', exact: true })).toHaveCount(0)
  const mascot = page.locator('img[src="/mascot/05.png"]')
  const image = await mascot.boundingBox()
  const banner = await mascot.locator('xpath=ancestor::header').boundingBox()
  expect(image!.y).toBeGreaterThanOrEqual(banner!.y)
  expect(image!.x + image!.width).toBeLessThanOrEqual(banner!.x + banner!.width)
  await page.screenshot({ path: testInfo.outputPath('course-flat-desktop.png'), fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('course-flat-mobile.png'), fullPage: true })
  await page.getByText('Bài học trong khóa nhỏ', { exact: true }).click()
  await expect(page).toHaveURL(`/student/courses/${QUIZ_IDS.otherCourse}/study/lessons/${QUIZ_IDS.lesson}`)
  expect(await page.evaluate(() => window.history.state.lessonStudyCourseId)).toBe(QUIZ_IDS.course)
})

test('Course analytics compares all chapter tests, keeps partial data and says when nothing is graded', async ({ page }, testInfo) => {
  await installCourseAnalytics(page)
  await page.route(url => url.pathname === `/api/v1/courses/${QUIZ_IDS.course}/study`, route => route.fulfill({ json: { success: true, data: {
    courseId: QUIZ_IDS.course, courseType: 'MAIN', totalLessons: 1, completedLessons: 0, progressPercentage: 0,
    phases: [{ sections: [{ chapters: [{ quizzes: [
      { id: 'chapter-a', title: 'Cuối chương 1', type: 'CHAPTER' }, { id: 'chapter-b', title: 'Cuối chương 2', type: 'CHAPTER' },
      { id: 'quick-outside-scope', title: 'Quiz nhanh', type: 'QUICK' },
    ], lessons: [] }] }] }], exams: [],
  } } }))
  let failure = false
  let empty = false
  const requests: string[] = []
  await page.route(url => /^\/api\/v1\/assessments\/quizzes\/[^/]+\/attempts\/me$/.test(url.pathname), route => {
    const id = new URL(route.request().url()).pathname.split('/').at(-3)!
    if (id === FREE_EXAM_ID) return route.fallback()
    requests.push(id)
    if (failure && id === 'chapter-b') return route.fulfill({ status: 403, json: { success: false, message: 'Không được xem bài kiểm thử' } })
    if (empty) return route.fulfill({ json: { success: true, data: [] } })
    return route.fulfill({ json: { success: true, data: [1, 2].map(index => ({
      attemptId: `${id}-${index}`, attemptNumber: index, status: 'GRADED', mode: 'EXAM', percentage: id === 'chapter-a' ? 40 + index * 10 : 60 + index * 10,
      submittedAt: `2026-11-${String(index + (id === 'chapter-a' ? 1 : 3)).padStart(2, '0')}T02:00:00Z`,
    })) } })
  })
  const url = `${profilePath}?tab=learning&resultType=CHAPTER&resultQuiz=ALL`
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  const analytics = page.getByRole('region', { name: 'Theo dõi kết quả khóa học', exact: true })
  const chart = analytics.getByRole('group', { name: SCORE_CHART, exact: true })
  await expect(chart.locator('circle')).toHaveCount(4)
  await expect(chart.locator('polyline')).toHaveCount(1)
  await expect(chart.locator('polyline')).toHaveAttribute('stroke', '#fd8945')
  await expect(analytics.getByRole('button', { name: 'Chọn bài kiểm tra xem biểu đồ', exact: true })).toContainText('Tất cả bài trong loại đã chọn')
  // Every test of the course is read once; the type picked only filters what is drawn.
  expect(new Set(requests)).toEqual(new Set(['chapter-a', 'chapter-b', 'quick-outside-scope']))
  await expect(analytics.getByRole('table').getByText('Cuối chương 1', { exact: true })).toHaveCount(2)
  await expect(analytics.getByRole('table').getByText('Cuối chương 2', { exact: true })).toHaveCount(2)
  for (const line of await chart.locator('polyline').evaluateAll(elements => elements.map(element => element.getAttribute('points')!.split(' ')))) expect(line).toHaveLength(4)
  // Each point names its test as the keys walk the chart, oldest first.
  await chart.focus()
  await expect(analytics.getByRole('status')).toContainText('Cuối chương 1')
  await chart.press('ArrowRight')
  await chart.press('ArrowRight')
  await expect(analytics.getByRole('status')).toContainText('Cuối chương 2')
  await chart.blur()
  await expect(analytics.getByRole('status')).toHaveCount(0)
  await analytics.screenshot({ path: testInfo.outputPath('all-chapter-tests.png') })
  await analytics.getByRole('button', { name: 'Lọc loại bài kiểm tra', exact: true }).click()
  await page.getByRole('option', { name: 'Tất cả loại bài', exact: true }).click()
  await expect(chart.locator('polyline')).toHaveCount(2)
  expect(new Set(await chart.locator('polyline').evaluateAll(elements => elements.map(element => element.getAttribute('stroke'))))).toEqual(new Set(['#fd8945', '#1e88ff']))
  await analytics.getByRole('button', { name: 'Lọc loại bài kiểm tra', exact: true }).click()
  await page.getByRole('option', { name: 'Kiểm tra cuối chương', exact: true }).click()
  await expect(chart.locator('polyline')).toHaveCount(1)
  await analytics.getByRole('button', { name: 'Chọn bài kiểm tra xem biểu đồ', exact: true }).click()
  await page.getByRole('option', { name: 'Cuối chương 1', exact: true }).click()
  await expect(chart.locator('circle')).toHaveCount(2)
  await expect(analytics.getByRole('button', { name: 'Xem bài kiểm tra', exact: true })).toBeVisible()
  // A test whose history fails leaves the others drawn, under one warning that offers to load again.
  failure = true
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await expect(analytics.getByText('Một số nội dung hoặc lịch sử chưa tải được. Kết quả có thể chưa đầy đủ.')).toBeVisible()
  await expect(chart.locator('circle')).toHaveCount(2)
  failure = false
  await analytics.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect(chart.locator('circle')).toHaveCount(4)
  await expect(analytics.getByText('Một số nội dung hoặc lịch sử chưa tải được. Kết quả có thể chưa đầy đủ.')).toHaveCount(0)
  empty = true
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(analytics.getByText('Chưa có kết quả đã chấm theo bộ lọc này.', { exact: true })).toBeVisible()
  await expect(chart).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

test('Course analytics reads every test of the course with no more than four simultaneous history requests', async ({ page }) => {
  await installCourseAnalytics(page)
  const quizzes = Array.from({ length: 9 }, (_, index) => ({ id: `batch-${index}`, title: `Bài chương ${index + 1}`, type: 'CHAPTER' }))
  await page.route(url => url.pathname === `/api/v1/courses/${QUIZ_IDS.course}/study`, route => route.fulfill({ json: { success: true, data: {
    courseId: QUIZ_IDS.course, courseType: 'MAIN', totalLessons: 1, completedLessons: 0, progressPercentage: 0,
    phases: [{ sections: [{ chapters: [{ quizzes, lessons: [{ quizzes: [quizzes[0]] }] }] }] }], exams: [],
  } } }))
  let concurrent = 0
  let maximum = 0
  const ids = new Set<string>()
  await page.route(url => /^\/api\/v1\/assessments\/quizzes\/[^/]+\/attempts\/me$/.test(url.pathname), async route => {
    if (route.request().url().includes(FREE_EXAM_ID)) return route.fallback()
    concurrent++
    maximum = Math.max(maximum, concurrent)
    ids.add(new URL(route.request().url()).pathname.split('/').at(-3)!)
    await new Promise(resolve => setTimeout(resolve, 30))
    await route.fulfill({ json: { success: true, data: [] } })
    concurrent--
  })
  await page.goto(`${profilePath}?tab=learning&resultType=CHAPTER`, { waitUntil: 'domcontentloaded' })
  const analytics = page.getByRole('region', { name: 'Theo dõi kết quả khóa học', exact: true })
  await expect(analytics.getByText('Chưa có kết quả đã chấm theo bộ lọc này.', { exact: true })).toBeVisible()
  expect(ids.size).toBe(9)
  expect(maximum).toBeLessThanOrEqual(4)
})

async function installCourseAnalytics(page: Page) {
  const state = await installProfile(page)
  const quizzes = [
    { id: QUIZ_IDS.quiz, type: 'QUICK', title: 'Quiz nhanh theo dõi', bestPercentage: 70 },
    { id: 'history-lesson', type: 'LESSON', title: 'Kiểm tra cuối bài theo dõi', bestPercentage: null },
    { id: 'history-chapter', type: 'CHAPTER', title: 'Kiểm tra cuối chương theo dõi', bestPercentage: 60 },
  ]
  await page.route((url) => url.pathname === '/api/v1/courses/my', route => route.fulfill({ json: { success: true, data: [
    { course: { id: QUIZ_IDS.course, title: 'Khóa theo dõi', courseType: 'MAIN' }, progressPercentage: 50 },
    { course: { id: QUIZ_IDS.otherCourse, title: 'Khóa thứ hai', courseType: 'SECTION' }, progressPercentage: 0 },
  ] } }))
  await page.route((url) => url.pathname === `/api/v1/courses/${QUIZ_IDS.course}/study`, route => route.fulfill({ json: { success: true, data: {
    courseId: QUIZ_IDS.course, courseType: 'MAIN', totalLessons: 2, completedLessons: 1, progressPercentage: 50,
    phases: [{ sections: [{ chapters: [{ quizzes, lessons: [{ quizzes: [quizzes[0]] }] }] }] }],
    exams: [{ id: QUIZ_IDS.exam, type: 'EXAM', title: 'Thi thử theo dõi', bestPercentage: 75 }],
  } } }))
  await page.route((url) => url.pathname === `/api/v1/courses/${QUIZ_IDS.otherCourse}/study`, route => route.fulfill({ json: { success: true, data: {
    courseId: QUIZ_IDS.otherCourse, courseType: 'SECTION', totalLessons: 1, completedLessons: 0, progressPercentage: 0,
    phases: [{ sections: [{ chapters: [{ quizzes: [{ id: 'second-course-quiz', type: 'LESSON', title: 'Bài khóa thứ hai', bestPercentage: null }], lessons: [] }] }] }], exams: [],
  } } }))
  return state
}

test('Course analytics filters course and quiz types without a mode filter and returns from a result', async ({ page }, testInfo) => {
  const state = await installCourseAnalytics(page)
  state.quiz.studentStatus = 'GRADED'
  state.quiz.studentShowAnswers = false
  const requests: string[] = []
  await page.route((url) => /^\/api\/v1\/assessments\/quizzes\/[^/]+\/attempts\/me$/.test(url.pathname), route => {
    const path = new URL(route.request().url()).pathname
    if (path.includes(FREE_EXAM_ID)) return route.fallback()
    requests.push(path)
    const values = path.includes(QUIZ_IDS.quiz) ? [
      { attemptId: 'first-grade', attemptNumber: 1, mode: 'EXAM', status: 'GRADED', percentage: 40, score: 2, maxScore: 5, submittedAt: '2026-11-01T02:00:00Z', timeSpentSeconds: 90 },
      { attemptId: QUIZ_IDS.attempt, attemptNumber: 3, mode: 'EXAM', status: 'GRADED', percentage: 70, score: 3.5, maxScore: 5, submittedAt: '2026-11-05T02:00:00Z', timeSpentSeconds: 120 },
      { attemptId: 'practice-grade', attemptNumber: 2, mode: 'PRACTICE', status: 'GRADED', percentage: 80, score: 4, maxScore: 5, submittedAt: '2026-11-04T02:00:00Z', timeSpentSeconds: 60 },
      { attemptId: 'legacy-grade', attemptNumber: 2, status: 'GRADED', percentage: 50, submittedAt: '2026-11-03T02:00:00Z' },
      { attemptId: 'open-grade', attemptNumber: 4, mode: 'EXAM', status: 'IN_PROGRESS', percentage: 99 },
      { attemptId: 'missing-grade', attemptNumber: 5, mode: 'EXAM', status: 'GRADED', percentage: null },
    ] : []
    return route.fulfill({ json: { success: true, data: values } })
  })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(`${profilePath}?tab=learning&resultQuiz=${QUIZ_IDS.quiz}&resultMode=EXAM`, { waitUntil: 'domcontentloaded' })
  const analytics = page.getByRole('region', { name: 'Theo dõi kết quả khóa học', exact: true })
  const chart = analytics.getByRole('group', { name: SCORE_CHART, exact: true })
  await expect(chart.locator('circle')).toHaveCount(4)
  await expect(chart.locator('polyline')).toHaveCount(1)
  await expect(analytics.getByRole('heading', { name: 'Tiến bộ học tập', exact: true })).toHaveCount(1)
  await expect(analytics.getByRole('heading', { name: 'Kết quả học tập', exact: true })).toHaveCount(0)
  await expect(analytics.getByRole('button', { name: 'Chọn bài kiểm tra xem biểu đồ', exact: true })).toContainText('Quiz nhanh theo dõi')
  // The course's tests are read once each, whichever one is picked; the other course is not read.
  expect(new Set(requests.map(path => path.split('/').at(-3)))).toEqual(new Set([QUIZ_IDS.quiz, 'history-lesson', 'history-chapter', QUIZ_IDS.exam]))
  expect((await chart.boundingBox())!.height).toBeLessThanOrEqual(272)
  const courseFilter = await analytics.getByRole('button', { name: 'Lọc kết quả theo khóa học', exact: true }).boundingBox()
  const quizFilter = await analytics.getByRole('button', { name: 'Chọn bài kiểm tra xem biểu đồ', exact: true }).boundingBox()
  expect(Math.abs(courseFilter!.y - quizFilter!.y)).toBeLessThan(2)
  await expect(analytics.getByRole('button', { name: 'Lọc chế độ làm bài', exact: true })).toHaveCount(0)
  expect(new URL(page.url()).searchParams.has('resultMode')).toBe(false)
  expect((await chart.locator('polyline').getAttribute('points'))!.split(' ')).toHaveLength(4)
  const historyRegion = analytics.getByRole('region', { name: 'Cuộn lịch sử làm bài', exact: true })
  // The chart's frame and the history beside it are the same height and start on the same line.
  const chartBox = await chart.locator('xpath=../..').boundingBox()
  const historyBox = await historyRegion.boundingBox()
  expect(chartBox!.height).toBe(272)
  expect(historyBox!.height).toBe(272)
  expect(Math.abs(chartBox!.y - historyBox!.y)).toBeLessThan(2)
  expect(Math.abs(chartBox!.y + chartBox!.height - historyBox!.y - historyBox!.height)).toBeLessThan(2)
  expect(await historyRegion.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true)
  await expect(analytics.getByText(/3 lượt mỗi khung/)).toHaveCount(0)
  await expect(analytics.getByText(/Đang xem .* bài trong bộ lọc/)).toHaveCount(0)
  await expect(analytics.getByText(/Biểu đồ hiển thị tối đa 30 lượt/)).toHaveCount(0)
  await historyRegion.evaluate(element => { element.scrollTop = element.scrollHeight })
  await expect(historyRegion.getByText('Lần 1', { exact: true })).toBeVisible()
  await historyRegion.evaluate(element => { element.scrollTop = 0 })
  await analytics.screenshot({ path: testInfo.outputPath('course-analytics-desktop.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await analytics.screenshot({ path: testInfo.outputPath('course-analytics-chart-mobile.png') })
  await page.setViewportSize({ width: 1440, height: 1000 })
  // The general competency reads the answers of the placement sitting; a result opened from here, its answers hidden,
  // is read without them.
  const reviews = () => state.quiz.requests.filter(item => item.path.endsWith('/review')).length
  const reviewsBefore = reviews()
  await analytics.getByRole('button', { name: 'Xem kết quả', exact: true }).first().click()
  await expect(page).toHaveURL(`/student/assessments/attempts/${QUIZ_IDS.attempt}/review`)
  await expect.poll(() => state.quiz.requests.some(item => item.path === `/api/v1/assessments/attempts/${QUIZ_IDS.attempt}`)).toBe(true)
  expect(reviews()).toBe(reviewsBefore)
  await page.getByRole('button', { name: 'Quay lại hồ sơ năng lực', exact: true }).click()
  await expect(analytics.getByRole('button', { name: 'Lọc chế độ làm bài', exact: true })).toHaveCount(0)
  await expect(chart.locator('circle')).toHaveCount(4)
  for (const label of ['Quiz nhanh', 'Kiểm tra cuối bài', 'Kiểm tra cuối chương', 'Đề thi thử']) {
    await analytics.getByRole('button', { name: 'Lọc loại bài kiểm tra', exact: true }).click()
    await page.getByRole('option', { name: label, exact: true }).click()
    await analytics.getByRole('button', { name: 'Chọn bài kiểm tra xem biểu đồ', exact: true }).click()
    await expect(page.getByRole('option')).toHaveCount(2)
    await page.keyboard.press('Escape')
  }
  await expect(chart).toHaveCount(0)
  await analytics.getByRole('button', { name: 'Lọc kết quả theo khóa học', exact: true }).click()
  await page.getByRole('option', { name: 'Khóa thứ hai', exact: true }).click()
  await expect(analytics.getByRole('button', { name: 'Chọn bài kiểm tra xem biểu đồ', exact: true })).toContainText('Tất cả bài trong khóa')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await analytics.screenshot({ path: testInfo.outputPath('course-analytics-mobile.png') })
})

// The course's histories load together: while none has come the panel says so, and when they fail one warning
// offers to load them again.
test('Course analytics says it is loading, warns when the histories fail and loads them again', async ({ page }) => {
  await installCourseAnalytics(page)
  let status = 503
  let release: () => void = () => {}
  const pending = new Promise<void>(resolve => { release = resolve })
  await page.route((url) => /^\/api\/v1\/assessments\/quizzes\/[^/]+\/attempts\/me$/.test(url.pathname), async route => {
    if (route.request().url().includes(FREE_EXAM_ID)) return route.fallback()
    await pending
    return route.fulfill({ status, json: status === 200 ? { success: true, data: [] } : { success: false, message: 'Không tải được lịch sử kiểm thử' } })
  })
  await page.goto(`${profilePath}?tab=learning`, { waitUntil: 'domcontentloaded' })
  const analytics = page.getByRole('region', { name: 'Theo dõi kết quả khóa học', exact: true })
  await expect(analytics.getByRole('status')).toHaveText('Đang tải kết quả học tập…')
  release()
  const warning = analytics.getByText('Một số nội dung hoặc lịch sử chưa tải được. Kết quả có thể chưa đầy đủ.')
  await expect(warning).toBeVisible()
  await expect(analytics.getByText('Chưa có kết quả đã chấm theo bộ lọc này.', { exact: true })).toBeVisible()
  status = 200
  await analytics.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect(warning).toHaveCount(0)
  await expect(analytics.getByText('Chưa có kết quả đã chấm theo bộ lọc này.', { exact: true })).toBeVisible()
})

test('Course analytics ignores a late history from the course picked before', async ({ page }) => {
  await installCourseAnalytics(page)
  let release: () => void = () => {}
  const pending = new Promise<void>(resolve => { release = resolve })
  const quickPath = `/api/v1/assessments/quizzes/${QUIZ_IDS.quiz}/attempts/me`
  await page.route((url) => /^\/api\/v1\/assessments\/quizzes\/[^/]+\/attempts\/me$/.test(url.pathname), async route => {
    const path = new URL(route.request().url()).pathname
    if (path.includes(FREE_EXAM_ID)) return route.fallback()
    const old = path === quickPath
    if (old) await pending
    const graded = old || path.includes('second-course-quiz')
    return route.fulfill({ json: { success: true, data: graded ? [{ attemptId: old ? 'stale-grade' : 'current-grade', attemptNumber: 1, status: 'GRADED', mode: 'EXAM', percentage: old ? 99 : 25, submittedAt: '2026-11-05T02:00:00Z' }] : [] } })
  })
  await page.goto(`${profilePath}?tab=learning`, { waitUntil: 'domcontentloaded' })
  const analytics = page.getByRole('region', { name: 'Theo dõi kết quả khóa học', exact: true })
  await expect(analytics.getByRole('status')).toHaveText('Đang tải kết quả học tập…')
  await analytics.getByRole('button', { name: 'Lọc kết quả theo khóa học', exact: true }).click()
  await page.getByRole('option', { name: 'Khóa thứ hai', exact: true }).click()
  const chart = analytics.getByRole('group', { name: SCORE_CHART, exact: true })
  await expect(chart.locator('circle')).toHaveCount(1)
  await expect(analytics.getByRole('table')).toContainText('25%')
  const response = page.waitForResponse(item => new URL(item.url()).pathname === quickPath)
  release()
  await response
  await expect(chart.locator('circle')).toHaveCount(1)
  await expect(analytics.getByText('99%', { exact: true })).toHaveCount(0)
})

test('Learning goal dialog keeps both steps compact and preserves subject selections', async ({ page }, testInfo) => {
  const state = await installProfile(page)
  state.student.onboardingState = 'COMPLETED'
  state.student.targetUniversity = 'Đại học Bách khoa'
  state.student.targetMajor = 'Kỹ thuật'
  const subjects = ['Toán học', 'Ngữ văn', 'Tiếng Anh', 'Vật lý', 'Hóa học', 'Sinh học', 'Lịch sử', 'Địa lý']
  await page.route((url) => url.pathname === '/api/v1/users/student-profiles/subjects', (route) => route.fulfill({ json: { success: true,
    data: subjects.map((name, index) => ({ id: `subject-${index}`, name })),
  } }))
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(profilePath, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Chỉnh sửa mục tiêu', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Mục tiêu học tập', exact: true })).toBeVisible()
  await expect(dialog.getByText('VNUHCM_DGNL', { exact: true })).toHaveCount(0)
  await dialog.screenshot({ path: testInfo.outputPath('goal-dialog-desktop.png') })
  const body = dialog.locator('[aria-busy]')
  await body.evaluate((element) => { element.scrollTop = element.scrollHeight })
  await dialog.getByRole('button', { name: 'Tiếp tục', exact: true }).click()
  await expect.poll(() => body.evaluate((element) => element.scrollTop)).toBe(0)
  const math = dialog.getByRole('group', { name: 'Toán học', exact: true })
  await math.getByRole('button', { name: 'Tự tin', exact: true }).click()
  await expect(math.getByRole('button', { name: 'Tự tin', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await math.getByRole('button', { name: 'Cần cải thiện', exact: true }).click()
  await expect(math.getByRole('button', { name: 'Tự tin', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await expect(math.getByRole('button', { name: 'Cần cải thiện', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await dialog.getByRole('group', { name: 'Tiếng Anh', exact: true }).getByRole('button', { name: 'Tự tin', exact: true }).click()
  await dialog.screenshot({ path: testInfo.outputPath('subjects-dialog-desktop.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  await dialog.screenshot({ path: testInfo.outputPath('subjects-dialog-mobile.png') })
  await dialog.getByRole('button', { name: 'Quay lại', exact: true }).click()
  await expect(dialog.getByRole('spinbutton', { name: 'Điểm mục tiêu', exact: true })).toHaveValue('900')
  await dialog.getByRole('button', { name: 'Tiếp tục', exact: true }).click()
  await expect(math.getByRole('button', { name: 'Cần cải thiện', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await dialog.getByRole('button', { name: 'Lưu mục tiêu', exact: true }).click()
  await expect(dialog).toBeHidden()
  expect(state.writes).toHaveLength(1)
  expect(state.writes[0].subjectAssessments).toEqual(expect.arrayContaining([
    { categoryId: 'subject-0', level: 'NEEDS_WORK' }, { categoryId: 'subject-2', level: 'STRONG' },
  ]))
})

test('The learning tab shows the competency by scope with the subject breakdown, the overview does not', async ({ page }) => {
  await installProfile(page)
  await page.goto(profilePath)
  // The overview shows the placement result instead of the general assessment.
  await expect(page.getByRole('region', { name: 'Lộ trình từ bài kiểm tra đầu vào', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Đánh giá năng lực chung', exact: true })).toHaveCount(0)
  await page.getByRole('tab', { name: 'Học tập', exact: true }).click()
  const learning = page.getByRole('tabpanel', { name: 'Học tập', exact: true })
  // The learning tab opens on the general assessment; a course's own is picked from the scopes.
  const summary = learning.getByRole('region', { name: 'Đánh giá năng lực', exact: true })
  await expect(summary.getByRole('heading', { name: 'Đánh giá năng lực chung', exact: true })).toBeVisible()
  await summary.getByRole('button', { name: 'Phạm vi đánh giá', exact: true }).click()
  await page.getByRole('option', { name: 'Khóa ĐGNL QA', exact: true }).click()
  await expect(summary.getByRole('heading', { name: 'Đánh giá năng lực theo khóa', exact: true })).toBeVisible()
  await expect(summary.getByText('60%', { exact: true })).toBeVisible()
  await expect(summary.getByText('1 đề', { exact: true })).toBeVisible()
  await expect(learning.getByRole('list', { name: 'Các lĩnh vực năng lực', exact: true })).toContainText('33.33%')
})

test('The old course address opens the study page and Back returns to My courses', async ({ page }) => {
  await installQuizFixture(page, 'STUDENT')
  await page.goto('/student/courses')
  await page.goto(`/student/courses/${QUIZ_IDS.course}`)

  await expect(page).toHaveURL(`/student/courses/${QUIZ_IDS.course}/study`)
  await expect(page.getByRole('heading', { name: 'Khóa học Student', exact: true })).toBeVisible()

  await page.goBack()
  await expect(page).toHaveURL('/student/courses')
})

test('My courses links to the catalog and AI returns to its course or lesson after reload', async ({ page }, testInfo) => {
  const state = await installQuizFixture(page, 'STUDENT', { trackLessonProgress: true })
  await page.route((url) => url.pathname === '/api/v1/courses/my', (route) => route.fulfill({ json: { success: true, data: [
    { course: { id: QUIZ_IDS.course, title: 'Khóa học Student', courseType: 'MAIN' }, progressPercentage: 0 },
  ] } }))
  await page.route((url) => url.pathname === '/api/v1/student/ai/requests', (route) =>
    route.fulfill({ json: { success: true, data: { content: [], last: true } } })
  )
  await page.goto('/student/courses', { waitUntil: 'domcontentloaded' })
  const sidebar = page.getByRole('navigation', { name: 'Điều hướng học sinh' })
  // The schedule has its own menu entry again; these never do.
  for (const name of ['Tổng quan', 'Lộ trình của tôi', 'Gia sư AI', 'Khám phá khóa học']) {
    await expect(sidebar.getByRole('button', { name, exact: true })).toHaveCount(0)
  }
  await page.getByRole('button', { name: 'Khám phá khóa học', exact: true }).click()
  await expect(page).toHaveURL('/courses')
  await page.goto('/student/courses', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /Khóa học Student/ }).click()
  await expect(page).toHaveURL(`/student/courses/${QUIZ_IDS.course}/study`)
  await page.getByRole('button', { name: 'Mở Gia sư AI', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Học cùng Gia sư AI' })).toBeVisible()
  await page.getByRole('button', { name: 'Bắt đầu dùng', exact: true }).click()
  await expect(page).toHaveURL('/student/tutor')
  await expect(sidebar.getByRole('button', { name: 'Khóa học', exact: true })).toHaveAttribute('aria-current', 'page')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Quay lại học tập', exact: true }).click()
  await expect(page).toHaveURL(`/student/courses/${QUIZ_IDS.course}/study`)
  await page.getByRole('button', { name: 'Tiếp tục học', exact: true }).click()
  await expect(page).toHaveURL(`/student/courses/${QUIZ_IDS.otherCourse}/study/lessons/${QUIZ_IDS.lesson}`)
  await page.getByRole('button', { name: 'Mở Gia sư AI', exact: true }).click()
  await page.getByRole('dialog', { name: 'Học cùng Gia sư AI' }).getByRole('button', { name: 'Bắt đầu dùng', exact: true }).click()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Quay lại học tập', exact: true }).click()
  await expect(page).toHaveURL(`/student/courses/${QUIZ_IDS.otherCourse}/study/lessons/${QUIZ_IDS.lesson}`)
  await page.getByRole('main').getByRole('button', { name: 'Khóa học', exact: true }).click()
  await expect(page).toHaveURL(`/student/courses/${QUIZ_IDS.course}/study`)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('button', { name: 'Mở Gia sư AI', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('course-ai-mobile.png'), fullPage: true })
  await page.goto('/student/tutor', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Quay lại học tập', exact: true }).click()
  await expect(page).toHaveURL('/student/courses')
  expect(state.pageErrors).toEqual([])
})

/** A course whose lessons and chapters carry no quiz, so its exam tab holds only the course's own exams. */
async function installStudyWithoutQuizzes(page: Page) {
  await page.route(url => url.pathname === `/api/v1/courses/${QUIZ_IDS.course}/study`, route => route.fulfill({ json: { success: true, data: {
    courseId: QUIZ_IDS.course, courseType: 'MAIN', title: 'Khóa học Student', totalLessons: 1, completedLessons: 0, progressPercentage: 0,
    continueLessonId: QUIZ_IDS.lesson, continueSectionCourseId: QUIZ_IDS.otherCourse,
    phases: [{ id: null, sequence: 1, gifts: [], sections: [{ sectionCourseId: QUIZ_IDS.otherCourse, title: 'Nội dung khóa', sequence: 1,
      lessonCount: 1, completedLessonCount: 0, progressPercentage: 0, chapters: [{ id: QUIZ_IDS.chapter, title: 'Chương học', sequence: 1,
        lessonCount: 1, completedLessonCount: 0, completed: false, quizzes: [],
        lessons: [{ id: QUIZ_IDS.lesson, title: 'Bài học', status: 'NOT_STARTED', contentType: 'TEXT', sequence: 1, quizzes: [] }] }] }] }],
  } } }))
}

async function installProfile(page: Page) {
  const quiz = await installQuizFixture(page, 'STUDENT')
  await page.route((url) => /^\/api\/v1\/assessments\/quizzes\/[^/]+\/attempts\/me$/.test(url.pathname), (route) => route.fulfill({ json: { success: true, data: [] } }))
  quiz.quizzes.push({ ...quiz.quizzes[0], id: 'placement-qa', type: 'PLACEMENT', status: 'PUBLISHED' })
  const state = {
    placementStatus: 200, studyStatus: 200, secondCourse: false, planStatus: 200, emptyCourses: false,
    historyStatus: 200, activityStatus: 200, gradedHistory: false, overlapCourse: false, quiz,
    elapsedPercentage: 40 as number | null,
    writes: [] as Record<string, unknown>[],
    student: { id: 'student-profile', onboardingState: 'DEFERRED', targetExam: 'VNUHCM_DGNL',
      targetScore: 900, targetUniversity: 'Trường mục tiêu', subjectAssessments: [] } as StudentProfile,
  }
  await page.route((url) => url.pathname === '/api/v1/users/profiles', (route) => route.fulfill({ json: { success: true, data: {
    id: QUIZ_IDS.user, role: 'STUDENT', roles: ['STUDENT'], firstName: 'Nhu', lastName: 'Quỳnh', displayName: 'Quỳnh Như',
    email: 'student@example.invalid', status: 'ACTIVE', emailVerified: true, onboardingState: state.student.onboardingState,
    studentProfile: state.student,
  } } }))
  await page.route((url) => url.pathname === '/api/v1/users/student-profiles', (route) => {
    const payload = route.request().postDataJSON()
    state.writes.push(payload)
    Object.assign(state.student, payload)
    return route.fulfill({ json: { success: true, data: state.student } })
  })
  await page.route((url) => url.pathname === '/api/v1/users/student-profiles/subjects', (route) =>
    route.fulfill({ json: { success: true, data: [{ id: 'math', name: 'Toán học' }] } })
  )
  // The goals form offers schools and their majors; these tests pick none.
  await page.route((url) => url.pathname.startsWith('/api/v1/learning-goals/'), (route) => route.fulfill({ json: { success: true, data: [] } }))
  await page.route((url) => url.pathname === '/api/v1/credits/streak', (route) => route.fulfill({
    status: state.activityStatus, json: state.activityStatus === 200 ? { success: true, data: {
      current: 1, longest: 3, doneToday: true, freezesAvailable: 0, maxFreezes: 2, freezePrice: 10, today: '2026-11-14',
      days: [{ date: '2026-11-14', lessonsCompleted: 2, quizzesPassed: 1, qualified: true, frozen: false }],
    } } : { success: false, message: 'Lỗi tải hoạt động kiểm thử' },
  }))
  await page.route((url) => url.pathname === '/api/v1/assessments/quizzes/placement-qa/attempts/me', (route) => route.fulfill({
    status: state.historyStatus, json: state.historyStatus === 200 ? { success: true, data: state.gradedHistory ? [
      { attemptId: 'old-attempt', attemptNumber: 1, status: 'GRADED', percentage: 60, score: 3, maxScore: 5, startedAt: '2026-11-01T02:00:00Z', submittedAt: '2026-11-01T02:30:00Z' },
      { attemptId: QUIZ_IDS.attempt, attemptNumber: 2, status: 'GRADED', percentage: 100, score: 5, maxScore: 5, startedAt: '2026-11-14T02:00:00Z', submittedAt: '2026-11-14T02:30:00Z' },
      { attemptId: 'open-attempt', attemptNumber: 3, status: 'IN_PROGRESS', percentage: null, startedAt: '2026-11-14T03:00:00Z', submittedAt: null },
    ] : [] } : { success: false, code: state.historyStatus === 404 ? 'PLACEMENT_QUIZ_NOT_FOUND' : 'INTERNAL_ERROR' },
  }))
  await page.route((url) => url.pathname === '/api/v1/assessments/results/me', (route) => route.fulfill({
    status: state.placementStatus,
    json: state.placementStatus === 200 ? { success: true, data: {
      id: 'placement-result', totalQuestions: 5, correctCount: 3, wrongCount: 2, score: 3,
      overallPercentage: 60, level: 'INTERMEDIATE', strongCategoryName: 'Tiếng Anh', weakCategoryName: 'Toán học',
      categories: [
        { categoryId: 'math', categoryName: 'Toán học', correctCount: 1, totalCount: 3, percentage: 33.33 },
        { categoryId: 'english', categoryName: 'Tiếng Anh', correctCount: 2, totalCount: 2, percentage: 100 },
      ],
    } } : { success: false, code: state.placementStatus === 404 ? 'PLACEMENT_RESULT_NOT_FOUND' : 'INTERNAL_ERROR' },
  }))
  await page.route((url) => url.pathname === '/api/v1/courses/my', (route) => route.fulfill({ json: { success: true,
    data: state.emptyCourses ? [] : [
      { course: { id: QUIZ_IDS.course, title: 'Khóa ĐGNL QA', courseType: 'MAIN' }, progressPercentage: 50 },
      ...(state.secondCourse ? [{ course: { id: QUIZ_IDS.otherCourse, title: 'Khóa chưa tải được', courseType: 'SECTION' } }] : []),
    ],
  } }))
  const phases = [{ id: 'phase', name: 'Nền tảng', gifts: [], progressPercentage: 50, sections: [{ sectionCourseId: QUIZ_IDS.otherCourse, title: 'Toán', chapters: [{
    id: QUIZ_IDS.chapter, title: 'Chương 1', quizzes: [], lessons: [
      { id: QUIZ_IDS.lesson, title: 'Bài tiếp theo QA', status: 'COMPLETED', quizzes: [{ id: QUIZ_IDS.quiz, type: 'QUICK', title: 'Quiz đã chấm QA', bestPercentage: 80 }] },
      { id: QUIZ_IDS.nextLesson, title: 'Bài 2', status: 'NOT_STARTED', quizzes: [] },
    ],
  }] }] }]
  await page.route((url) => url.pathname === `/api/v1/courses/${QUIZ_IDS.course}/study`, (route) => route.fulfill({
    status: state.studyStatus, json: { success: state.studyStatus === 200, data: {
      courseId: QUIZ_IDS.course, title: 'Khóa ĐGNL QA', courseType: 'MAIN', totalLessons: 2, completedLessons: 1,
      progressPercentage: 50, continueLessonId: QUIZ_IDS.lesson, continueLessonTitle: 'Bài tiếp theo QA',
      continueSectionCourseId: QUIZ_IDS.otherCourse, phases,
      exams: [{ id: QUIZ_IDS.exam, type: 'EXAM', title: 'Thi thử QA', bestPercentage: 75, attemptsUsed: 1, maxAttempts: 3, locked: false }],
    } },
  }))
  await page.route((url) => url.pathname === `/api/v1/courses/${QUIZ_IDS.otherCourse}/study`, (route) =>
    route.fulfill(state.overlapCourse ? { json: { success: true, data: { courseId: QUIZ_IDS.otherCourse, courseType: 'SECTION', title: 'Khóa bổ trợ', totalLessons: 2, completedLessons: 1, progressPercentage: 50, phases } } }
      : { status: 503, json: { success: false, message: 'Không tải được khóa thứ hai' } })
  )
  await page.route((url) => url.pathname === `/api/v1/courses/${QUIZ_IDS.course}/enrollment-plan`, (route) => route.fulfill({
    status: state.planStatus, json: { success: state.planStatus === 200, data: {
      branch: 'CONDENSED_PRIORITIZED', message: null, elapsedPercentage: state.elapsedPercentage, recommendedCourse: null, catchUpRecordings: [],
      sectionOrder: [{ contentSectionId: 'content-1', title: 'Toán học theo lộ trình', phaseName: 'Giai đoạn nền tảng', sequence: 1 }],
    } },
  }))
  await page.route(url => url.pathname === '/api/v1/free-exams', route => route.fulfill({
    status: state.historyStatus === 404 ? 200 : state.historyStatus,
    json: { success: state.historyStatus === 200 || state.historyStatus === 404, data: state.historyStatus === 404 ? [] : [{
      id: 'placement-qa', title: 'Đề miễn phí QA', description: null, courseId: QUIZ_IDS.course, courseTitle: 'Khóa ĐGNL QA',
      questionCount: 5, durationMinutes: 30, maxAttempts: 3, practiceAllowed: true,
      publishedAt: null, attemptsUsed: 0, bestPercentage: null, locked: false, lockReason: null, inProgressAttemptId: null,
    }] },
  }))
  // The API has no aggregate competency yet and answers 404: the general scope is then summed from the free exams.
  await page.route(url => url.pathname === '/api/v1/assessments/competency/me', route => route.fulfill({ status: 404, json: { success: false, message: 'Not Found' } }))
  await page.route(url => url.pathname === '/api/v1/courses/' + QUIZ_IDS.course + '/competency', route => route.fulfill({
    status: state.placementStatus === 404 ? 200 : state.placementStatus,
    json: { success: state.placementStatus === 200 || state.placementStatus === 404, data: {
      courseId: QUIZ_IDS.course, courseTitle: 'Khóa ĐGNL QA', studentId: QUIZ_IDS.user,
      examCount: state.placementStatus === 404 ? 0 : 1, totalQuestions: 5, correctCount: 3, wrongCount: 2,
      score: state.placementStatus === 404 ? null : 3, maxScore: state.placementStatus === 404 ? null : 5,
      overallPercentage: state.placementStatus === 404 ? null : 60, level: state.placementStatus === 404 ? null : 'INTERMEDIATE', timeSpentSeconds: 30,
      strongCategoryName: 'Tiếng Anh', weakCategoryName: 'Toán học',
      categories: [{ categoryId: 'math', categoryName: 'Toán học', correctCount: 1, totalCount: 3, percentage: 33.33 },
        { categoryId: 'english', categoryName: 'Tiếng Anh', correctCount: 2, totalCount: 2, percentage: 100 }], exams: [], pendingExams: [],
    } },
  }))
  await page.route(url => url.pathname === '/api/v1/learning/placement-plan/me', route => route.fulfill({ json: { success: true, data: {
    status: 'NOT_TAKEN', result: null, steps: [], bundles: [], separateTotal: 0, currency: 'VND',
    placementQuiz: { quizId: 'placement-qa', title: 'Bài kiểm tra đầu vào QA', durationMinutes: 60, attemptsUsed: 0, maxAttempts: 2, locked: false, lockReason: null, inProgressAttemptId: null },
  } } }))
  return state
}

const readyPlan: PlacementPlan = {
  status: 'READY', currency: 'VND', separateTotal: 550000,
  placementQuiz: { quizId: 'placement-qa', title: 'Bài kiểm tra đầu vào QA', durationMinutes: 60, attemptsUsed: 2, maxAttempts: 2, locked: true, lockReason: 'NO_ATTEMPTS_LEFT', inProgressAttemptId: null },
  result: { resultId: 'result-qa', quizId: 'placement-qa', quizTitle: 'Bài kiểm tra đầu vào QA', takenAt: '2026-12-10T03:00:00Z', overallPercentage: 45,
    level: 'BEGINNER', autoSubmitted: true, subjects: [
      { categoryId: 'math', categoryName: 'Toán học', correctCount: 3, totalCount: 10, percentage: 30, level: 'BEGINNER', needsWork: true, fewQuestions: false },
      { categoryId: 'english', categoryName: 'Tiếng Anh', correctCount: 1, totalCount: 2, percentage: 50, level: 'INTERMEDIATE', needsWork: true, fewQuestions: true },
      { categoryId: 'logic', categoryName: 'Logic', correctCount: 9, totalCount: 10, percentage: 90, level: 'ADVANCED', needsWork: false, fewQuestions: false },
    ] },
  steps: [
    { order: 1, categoryId: 'math', categoryName: 'Toán học', percentage: 30, status: 'TO_BUY', alternatives: [],
      course: { courseId: 'math-course', title: 'Toán nền tảng QA', imageUrl: null, categoryId: 'math', categoryName: 'Toán học', price: 300000, owned: false, purchasable: true, broaderSubject: false, matchedWeakSkillNames: ['Hàm số'] } },
    { order: 2, categoryId: 'english', categoryName: 'Tiếng Anh', percentage: 50, status: 'TO_BUY', alternatives: [],
      course: { courseId: 'english-course', title: 'Anh nền tảng QA', imageUrl: null, categoryId: 'english', categoryName: 'Tiếng Anh', price: 250000, owned: false, purchasable: true, broaderSubject: false, matchedWeakSkillNames: [] } },
  ],
  bundles: [
    { courseId: 'pack-cheap', title: 'Gói nền tảng QA', imageUrl: null, courseType: 'MAIN', price: 450000, separatePrice: 550000, difference: -100000, recommended: true,
      covers: [{ categoryId: 'math', categoryName: 'Toán học', courseId: 'math-course', courseTitle: 'Toán nền tảng QA', price: 300000, replacesChosenCourse: false },
        { categoryId: 'english', categoryName: 'Tiếng Anh', courseId: 'english-course', courseTitle: 'Anh nền tảng QA', price: 250000, replacesChosenCourse: false }],
      extraCourseTitles: [], ownedCourseTitles: [], notSoldSeparatelyTitles: [] },
    { courseId: 'pack-dear', title: 'Gói lớn QA', imageUrl: null, courseType: 'MAIN', price: 500000, separatePrice: 300000, difference: 200000, recommended: false,
      covers: [{ categoryId: 'math', categoryName: 'Toán học', courseId: 'math-course', courseTitle: 'Toán nền tảng QA', price: 300000, replacesChosenCourse: false }],
      extraCourseTitles: ['Hóa học QA'], ownedCourseTitles: [], notSoldSeparatelyTitles: [] },
  ],
}

test('Learning profile builds a child-course roadmap from the placement result and compares bundles honestly', async ({ page }, testInfo) => {
  await installProfile(page)
  await page.route(url => url.pathname === '/api/v1/learning/placement-plan/me', route => route.fulfill({ json: { success: true, data: readyPlan } }))
  const added: string[] = []
  await page.route(url => url.pathname === '/api/v1/cart/items', route => {
    added.push((route.request().postDataJSON() as { courseId: string }).courseId)
    return route.fulfill({ json: { success: true, data: { items: [], itemCount: 1, totalAmount: 450000, currency: 'VND' } } })
  })
  await page.route(url => url.pathname === '/api/v1/cart', route => route.fulfill({ json: { success: true, data: { items: [], itemCount: 0, totalAmount: 0, currency: 'VND' } } }))
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(profilePath)
  const panel = page.getByRole('region', { name: 'Lộ trình từ bài kiểm tra đầu vào', exact: true })
  await expect(panel.getByRole('button', { name: 'Đã hết lượt làm bài' })).toBeDisabled()
  await expect(panel.getByText('Nộp khi hết giờ, câu chưa làm tính là sai.', { exact: true })).toBeVisible()
  // The latest sitting: the overall ring, then each subject weakest first, flagging the ones to work on.
  await expect(panel.getByRole('img', { name: 'Tổng điểm 45%, mức Cơ bản' })).toBeVisible()
  const subjects = panel.getByRole('list', { name: 'Kết quả theo môn' }).getByRole('listitem')
  await expect(subjects).toHaveCount(3)
  await expect(subjects.first()).toContainText('Toán học')
  await expect(subjects.first()).toContainText('3/10 câu · Cần học thêm')
  // a subject the test asked few questions on is flagged
  await expect(subjects.nth(1)).toContainText('1/2 câu · ít câu · Cần học thêm')
  await expect(subjects.nth(2)).toContainText('Logic')
  await expect(subjects.nth(2)).not.toContainText('Cần học thêm')
  const steps = panel.getByRole('list', { name: 'Lộ trình đề xuất' }).getByRole('listitem')
  await expect(steps).toHaveCount(2)
  await expect(steps.first()).toContainText('Toán học · 30%')
  await expect(steps.first()).toContainText('300.000 ₫')
  await expect(steps.nth(1)).toContainText('Tiếng Anh · 50%')
  const cheap = panel.getByRole('article', { name: 'Gói nền tảng QA' })
  await expect(cheap).toContainText('Gợi ý')
  await expect(cheap).toContainText('Rẻ hơn 100.000 ₫ so với mua lẻ các khóa này')
  const dear = panel.getByRole('article', { name: 'Gói lớn QA' })
  await expect(dear).toContainText('Đắt hơn 200.000 ₫ so với mua lẻ các khóa này')
  // what else the bundle brings is folded under a count
  await expect(dear.getByText('Kèm thêm 1 khóa', { exact: true })).toBeVisible()
  await expect(dear).toContainText('Hóa học QA')
  await expect(dear).not.toContainText('Rẻ hơn')
  await panel.screenshot({ path: testInfo.outputPath('placement-plan-desktop.png') })
  await cheap.getByRole('button', { name: 'Thêm gói vào giỏ' }).click()
  await expect(page).toHaveURL(/\/cart$/)
  expect(added).toEqual(['pack-cheap'])
})

test('Learning profile offers the placement test, and the self-assessment step offers it too', async ({ page }) => {
  const state = await installProfile(page)
  await page.goto(profilePath)
  const panel = page.getByRole('region', { name: 'Lộ trình từ bài kiểm tra đầu vào', exact: true })
  await expect(panel.getByText('Đã làm 0/2 lượt', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Chỉnh sửa mục tiêu', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Tiếp tục', exact: true }).click()
  const entry = dialog.getByRole('region', { name: 'Bài kiểm tra đầu vào', exact: true })
  await expect(entry.getByRole('button', { name: 'Làm bài kiểm tra đầu vào' })).toBeEnabled()
  await entry.getByRole('button', { name: 'Làm bài kiểm tra đầu vào' }).click()
  await expect(page).toHaveURL(/\/student\/assessments\/quizzes\/placement-qa$/)
  // the dialog's draft is saved before the page changes
  expect(state.writes).toHaveLength(1)
})

test('Learning profile uses real categories and progress and restores the selected tab', async ({ page }, testInfo) => {
  await installProfile(page)
  await page.goto(profilePath, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Hồ sơ năng lực', exact: true })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Tổng quan', exact: true })).toHaveCSS('background-color', 'rgb(30, 136, 255)')
  await expect(page.getByRole('heading', { name: 'Hồ sơ năng lực', exact: true })).toHaveCSS('color', 'rgb(30, 136, 255)')
  const mascot = page.getByRole('img', { name: 'Linh vật HOCLUC', exact: true })
  await expect(mascot).toHaveAttribute('src', '/mascot/01.png')
  await expect.poll(() => mascot.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true)
  const banner = mascot.locator('xpath=ancestor::section[1]')
  // The goals and the self-assessed subjects share one block in the banner.
  expect((await banner.boundingBox())!.height).toBeLessThan(360)
  const goals = page.getByRole('region', { name: 'Mục tiêu học tập của bạn', exact: true })
  await expect(goals.getByText('Kỳ thi', { exact: true })).toBeVisible()
  await expect(goals.getByText('Môn tự đánh giá', { exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Mục tiêu và môn học tự đánh giá', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Phân tích AI', exact: true })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('overview-desktop.png'), fullPage: true })
  await page.getByRole('tab', { name: 'Học tập', exact: true }).click()
  // The assessment scope is picked on the learning tab.
  const assessment = page.getByRole('tabpanel', { name: 'Học tập', exact: true }).getByRole('region', { name: 'Đánh giá năng lực', exact: true })
  await assessment.getByRole('button', { name: 'Phạm vi đánh giá', exact: true }).click()
  await page.getByRole('option', { name: 'Khóa ĐGNL QA', exact: true }).click()
  await expect(assessment.getByText('60%', { exact: true })).toBeVisible()
  await expect(assessment.getByText('Trung bình', { exact: true })).toBeVisible()
  await expect(assessment.getByText('33.33%', { exact: true })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('competency-desktop.png'), fullPage: true })

  await page.getByRole('button', { name: 'Làm đề miễn phí', exact: true }).click()
  await expect(page).toHaveURL('/student/assessments?tab=free&course=' + QUIZ_IDS.course)
  await page.goBack()
  // Back returns to the learning tab, keeping the course picked there, in whatever order the address lists them.
  await expect.poll(() => {
    const url = new URL(page.url())
    const params = Object.fromEntries(url.searchParams)
    return url.pathname === profilePath && params.tab === 'learning'
      && Object.keys(params).every(key => key === 'tab' || (key === 'courseId' && params.courseId === QUIZ_IDS.course))
  }).toBe(true)

  await page.getByRole('tab', { name: 'Học tập', exact: true }).click()
  await expect(page.getByText('1/2 bài hoàn thành', { exact: true })).toBeVisible()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('tab', { name: 'Học tập', exact: true })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('button', { name: /Khóa ĐGNL QA/ }).click()
  await expect(page).toHaveURL(`/student/courses/${QUIZ_IDS.otherCourse}/study/lessons/${QUIZ_IDS.lesson}`)
  await page.getByRole('main').getByRole('button', { name: 'Khóa học', exact: true }).click()
  await expect(page).toHaveURL(`/student/courses/${QUIZ_IDS.course}/study`)

  await page.goto(`${profilePath}?tab=plan`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Tiến bộ học tập', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Lộ trình của khóa học', exact: true })).toHaveCount(0)
  const courseListRegion = page.getByRole('region', { name: 'Khóa học của bạn', exact: true })
  const distributionRegion = page.getByRole('region', { name: 'Phân bố tiến độ khóa học', exact: true })
  await expect(courseListRegion.getByRole('heading', { name: 'Khóa học của bạn', exact: true })).toHaveCount(0)
  await expect(distributionRegion.getByRole('heading', { name: 'Tiến độ khóa học', exact: true })).toHaveCount(0)
  const firstCourse = await courseListRegion.locator('article').first().boundingBox()
  const distributionCard = await distributionRegion.getByRole('img').locator('..').locator('..').boundingBox()
  expect(Math.abs(firstCourse!.y - distributionCard!.y)).toBeLessThan(2)
  await page.screenshot({ path: testInfo.outputPath('learning-desktop.png'), fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('heading', { name: 'Tổng quan học tập', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await expect(page.getByRole('button', { name: 'Chọn bài kiểm tra xem biểu đồ', exact: true })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('learning-mobile.png'), fullPage: true })
  await page.getByRole('button', { name: 'Khóa học của tôi', exact: true }).click()
  await expect(page).toHaveURL('/student/courses')
})

test('Learning profile distinguishes an absent assessment from a failed assessment and keeps successful courses', async ({ page }) => {
  const state = await installProfile(page)
  state.placementStatus = 503
  state.secondCourse = true
  // the course's own assessment, opened from its address on the learning tab
  await page.goto(`${profilePath}?tab=learning&courseId=${QUIZ_IDS.course}`, { waitUntil: 'domcontentloaded' })
  const assessment = page.getByRole('tabpanel', { name: 'Học tập', exact: true }).getByRole('region', { name: 'Đánh giá năng lực', exact: true })
  await expect(assessment.getByText('Không thể tải đánh giá năng lực', { exact: true })).toBeVisible()
  await expect(assessment.getByText(/^Chưa có kết quả đánh giá cho khóa này\./)).toHaveCount(0)
  state.placementStatus = 404
  await assessment.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect(assessment.getByText(/^Chưa có kết quả đánh giá cho khóa này\./)).toBeVisible()
  await expect(page.getByText('1/2 bài hoàn thành', { exact: true })).toBeVisible()
  await expect(page.getByText('Không thể tải tiến độ khóa học này', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Khóa ĐGNL QA/ })).toBeVisible()
})

test('Learning profile saves goals without leaving the page, persists them after reload and fits mobile', async ({ page }, testInfo) => {
  const state = await installProfile(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(profilePath, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Chỉnh sửa mục tiêu', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('spinbutton', { name: 'Điểm mục tiêu', exact: true }).fill('1201')
  await expect(dialog.getByRole('alert')).toContainText('0 đến 1200')
  await dialog.getByRole('spinbutton', { name: 'Điểm mục tiêu', exact: true }).fill('950')
  await dialog.getByRole('button', { name: 'Tiếp tục', exact: true }).click()
  await dialog.getByRole('button', { name: 'Lưu mục tiêu', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(profilePath)
  await expect(page.getByText('950 / 1200', { exact: true }).first()).toBeVisible()
  expect(state.writes).toHaveLength(1)
  expect(state.writes[0]).toMatchObject({ targetScore: 950, onboardingState: 'COMPLETED' })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText('950 / 1200', { exact: true }).first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('competency-mobile.png'), fullPage: true })
})

test('An old dashboard link opens the learning profile, and finishing the goals it asks for stays there', async ({ page }, testInfo) => {
  const state = await installProfile(page)
  state.student.onboardingState = 'NOT_SHOWN'
  await page.goto('/student/dashboard', { waitUntil: 'domcontentloaded' })
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Tiếp tục', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Lưu và đến bài đánh giá' })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('goals-dialog.png') })
  await dialog.getByRole('button', { name: 'Lưu mục tiêu', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(profilePath)
  expect(state.writes[0]).toMatchObject({ onboardingState: 'COMPLETED' })
  await page.screenshot({ path: testInfo.outputPath('after-goals.png') })
})

test('A new student signing in lands on the learning profile and is asked for their goals there', async ({ page }) => {
  const state = await installProfile(page)
  state.student.onboardingState = 'NOT_SHOWN'
  await page.goto(profilePath, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Tiếp tục', exact: true })).toBeVisible()
})

test('Learning profile gives useful empty course and analytics states without requesting roadmap', async ({ page }) => {
  const state = await installProfile(page)
  const requests: string[] = []
  page.on('request', request => requests.push(new URL(request.url()).pathname))
  state.emptyCourses = true
  await page.goto(`${profilePath}?tab=learning`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Bạn chưa có khóa học nào', { exact: true })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Học tập', exact: true })).toHaveAttribute('aria-selected', 'true')
  // without a course there is nothing to follow, so the results panel stays away
  await expect(page.getByRole('region', { name: 'Theo dõi kết quả khóa học', exact: true })).toHaveCount(0)
  state.emptyCourses = false
  state.planStatus = 503
  state.elapsedPercentage = null
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: 'Chọn bài kiểm tra xem biểu đồ', exact: true })).toBeEnabled()
  await expect(page.getByText('Chưa có kết quả đã chấm theo bộ lọc này.', { exact: true })).toBeVisible()
  expect(requests.some(path => path.endsWith('/enrollment-plan'))).toBe(false)
  await expect(page.getByRole('progressbar', { name: 'Tiến trình thời gian khóa học' })).toHaveCount(0)
})

test('Learning profile lists free exam attempts and returns from a result with hidden answers', async ({ page }) => {
  const state = await installProfile(page)
  state.gradedHistory = true
  state.quiz.studentStatus = 'GRADED'
  state.quiz.studentShowAnswers = false
  await page.goto(profilePath + '?tab=practice')
  const history = page.getByRole('region', { name: 'Lịch sử thi thử miễn phí', exact: true })
  await expect(history.getByRole('list', { name: 'Tất cả lượt thi thử miễn phí', exact: true }).getByRole('listitem')).toHaveCount(3)
  await expect(history.getByRole('button', { name: 'Tiếp tục làm bài', exact: true })).toBeVisible()
  await history.getByRole('button', { name: 'Xem kết quả', exact: true }).first().click()
  await expect(page).toHaveURL('/student/assessments/attempts/' + QUIZ_IDS.attempt + '/review')
  await expect(page.getByText('Bài kiểm tra này không hiển thị đáp án sau khi nộp.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại hồ sơ năng lực', exact: true }).click()
  await expect(page).toHaveURL(profilePath + '?tab=learning')
  expect(state.quiz.pageErrors).toEqual([])
})

test('Learning profile deduplicates course quizzes without showing removed overview statistics or activity calendar', async ({ page }) => {
  const state = await installProfile(page)
  state.secondCourse = true
  state.overlapCourse = true
  await page.goto(profilePath, { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Bài học đã hoàn thành', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Khóa học đã đăng ký', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Tần suất học tập', exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Chuỗi học tập', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Xem tất cả', exact: true }).click()
  await expect(page.getByRole('img', { name: 'Phân bố 2 khóa học' })).toBeVisible()
  const analytics = page.getByRole('region', { name: 'Theo dõi kết quả khóa học', exact: true })
  await analytics.getByRole('button', { name: 'Chọn bài kiểm tra xem biểu đồ', exact: true }).click()
  await expect(page.getByRole('option', { name: 'Quiz đã chấm QA', exact: true })).toHaveCount(1)
  await page.getByRole('option', { name: 'Quiz đã chấm QA', exact: true }).click()
  const returnUrl = page.url()
  await analytics.getByRole('button', { name: 'Xem bài kiểm tra', exact: true }).click()
  await expect(page).toHaveURL(`/student/assessments/quizzes/${QUIZ_IDS.quiz}`)
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click()
  await expect(page).toHaveURL(returnUrl)
})

test('Learning profile distinguishes history failures from absent published tests', async ({ page }) => {
  const state = await installProfile(page)
  state.historyStatus = 503
  await page.goto(`${profilePath}?tab=practice`, { waitUntil: 'domcontentloaded' })
  const history = page.getByRole('region', { name: 'Lịch sử thi thử miễn phí', exact: true })
  await expect(history.getByText('Không thể tải lịch sử thi thử miễn phí', { exact: true })).toBeVisible()
  state.historyStatus = 404
  await history.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect(history.getByText('Bạn chưa có lịch sử thi thử miễn phí trong phạm vi này', { exact: true })).toBeVisible()
})

test('Learning profile tabs stay below the header while scrolling and reveal the next panel on desktop and mobile', async ({ page }, testInfo) => {
  // a finished profile: the reminder to finish one would move the tabs further down
  const state = await installProfile(page)
  state.student.onboardingState = 'COMPLETED'
  for (const viewport of [{ width: 1280, height: 600 }, { width: 390, height: 700 }]) {
    await page.setViewportSize(viewport)
    await page.goto(`${profilePath}?tab=learning`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'Tiến bộ học tập', exact: true })).toBeVisible()
    const tabs = page.getByRole('tablist', { name: 'Hồ sơ năng lực' })
    const topbar = page.locator('.student-topbar')
    await page.evaluate(() => window.scrollTo(0, 700))
    await expect.poll(async () => {
      const header = await topbar.boundingBox()
      const bar = await tabs.boundingBox()
      return Boolean(header && bar && bar.y >= header.y + header.height && bar.y <= header.y + header.height + 32)
    }).toBe(true)
    await page.evaluate(() => window.scrollBy(0, 150))
    await expect(tabs.getByRole('tab', { name: 'Tổng quan', exact: true })).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath(`sticky-tabs-${viewport.width}.png`) })
    await tabs.getByRole('tab', { name: 'Tổng quan', exact: true }).click()
    await expect(tabs.getByRole('tab', { name: 'Tổng quan', exact: true })).toHaveAttribute('aria-selected', 'true')
    await expect.poll(async () => {
      const panel = await page.getByRole('tabpanel').boundingBox()
      const bar = await tabs.boundingBox()
      return Boolean(panel && bar && panel.y >= bar.y + bar.height)
    }).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
  }
})

test('Overview scrolls compact courses beside the streak and sorts newest enrollments first', async ({ page }, testInfo) => {
  await installProfile(page)
  const cover = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#1e88ff"/></svg>')
  const entries = [
    { id: 'old', title: 'Khóa cũ', date: '2026-11-01T12:00:00Z' },
    { id: 'new', title: 'Khóa mới nhất', date: '2026-11-14T12:00:00Z' },
    { id: 'middle', title: 'Khóa mới thứ hai', date: '2026-11-08T12:00:00Z' },
    { id: 'fourth', title: 'Khóa mới thứ ba', date: '2026-11-04T12:00:00Z' },
    { id: 'older', title: 'Khóa lâu nhất', date: '2026-10-15T12:00:00Z' },
    { id: 'invalid-date', title: 'Khóa ngày không hợp lệ', date: 'invalid' },
    { id: 'missing-date', title: 'Khóa chưa có ngày', date: undefined },
  ]
  await page.route((url) => url.pathname === '/api/v1/courses/my', (route) => route.fulfill({ json: { success: true, data: entries.map((entry) => ({
    course: { id: entry.id, title: entry.title, imageUrl: cover, description: 'Mô tả khóa từ API', courseType: 'SECTION' }, enrolledAt: entry.date,
  })) } }))
  await page.route((url) => entries.some((entry) => url.pathname === `/api/v1/courses/${entry.id}/study`), (route) => route.fulfill({ json: { success: true, data: {
    courseId: route.request().url().split('/').at(-2), title: 'Khóa đã đăng ký', courseType: 'SECTION', totalLessons: 1, completedLessons: 0,
    progressPercentage: 0, continueLessonId: QUIZ_IDS.lesson, continueSectionCourseId: QUIZ_IDS.otherCourse, phases: [], exams: [],
  } } }))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(profilePath, { waitUntil: 'domcontentloaded' })
  const carousel = page.getByRole('region', { name: 'Danh sách tiến độ khóa học', exact: true })
  const titles = carousel.getByRole('heading', { level: 3 })
  await expect(titles).toHaveText(['Khóa mới nhất', 'Khóa mới thứ hai', 'Khóa mới thứ ba', 'Khóa cũ', 'Khóa lâu nhất', 'Khóa ngày không hợp lệ', 'Khóa chưa có ngày'])
  await expect(carousel.locator('img')).toHaveCount(0)
  await expect(page.getByText('Mới nhất theo ngày đăng ký', { exact: true })).toHaveCount(0)
  const streakBox = await page.getByRole('region', { name: 'Chuỗi học tập', exact: true }).boundingBox()
  const courseBox = await carousel.boundingBox()
  expect(streakBox!.x).toBeGreaterThanOrEqual(courseBox!.x + courseBox!.width)
  await expect(carousel.getByRole('group', { name: 'Chuyển nhóm khóa học' })).toHaveCount(0)
  const scrollArea = carousel.getByRole('region', { name: 'Cuộn xem các khóa học', exact: true })
  expect(await scrollArea.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true)
  const boxes = await carousel.locator('article').evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().top))
  expect(boxes[1]).toBeGreaterThan(boxes[0])
  const firstCard = await carousel.locator('article').first().boundingBox()
  expect(firstCard!.width).toBeGreaterThan(courseBox!.width * 0.9)
  const contentBox = await page.locator('.student-page').first().boundingBox()
  expect(Math.abs(courseBox!.x - contentBox!.x)).toBeLessThan(2)
  expect(Math.abs(streakBox!.x + streakBox!.width - contentBox!.x - contentBox!.width)).toBeLessThan(2)
  expect(Math.abs(streakBox!.y - courseBox!.y)).toBeLessThan(2)
  expect(firstCard!.height).toBeLessThanOrEqual(160)
  await expect(carousel.getByText('Mô tả khóa từ API', { exact: true })).toHaveCount(0)
  await expect(carousel.getByText(/Đăng ký:/)).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('course-cards-desktop.png'), fullPage: true })
  await page.setViewportSize({ width: 1920, height: 1080 })
  const wideContent = await page.locator('.student-page').first().boundingBox()
  const wideCourses = await carousel.boundingBox()
  const wideStreak = await page.getByRole('region', { name: 'Chuỗi học tập', exact: true }).boundingBox()
  expect(Math.abs(wideContent!.x - wideCourses!.x)).toBeLessThan(2)
  expect(Math.abs(wideStreak!.x + wideStreak!.width - wideContent!.x - wideContent!.width)).toBeLessThan(2)
  expect(wideStreak!.width).toBeLessThanOrEqual(360)
  await page.screenshot({ path: testInfo.outputPath('course-cards-wide.png'), fullPage: true })
  await scrollArea.focus()
  await page.keyboard.press('End')
  await expect.poll(() => scrollArea.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
  await expect(titles.last()).toBeInViewport()
  await page.keyboard.press('Home')
  await expect(titles.first()).toBeInViewport()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(titles).toHaveCount(7)
  await scrollArea.scrollIntoViewIfNeeded()
  await scrollArea.evaluate((element) => { element.scrollTop = element.scrollHeight })
  await expect(titles.last()).toBeInViewport()
  await scrollArea.evaluate((element) => { element.scrollTop = 0 })
  const mobileBoxes = await carousel.locator('article').evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().top))
  expect(mobileBoxes[1]).toBeGreaterThan(mobileBoxes[0])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('course-cards-mobile.png'), fullPage: true })
  await carousel.getByRole('button', { name: /Khóa mới nhất/ }).click()
  await expect(page).toHaveURL(`/student/courses/${QUIZ_IDS.otherCourse}/study/lessons/${QUIZ_IDS.lesson}`)
})
