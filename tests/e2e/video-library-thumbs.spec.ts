import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { VideoLibraryItem } from '../../src/services/videoLibraryService'
import { installQuizFixture } from './quiz-permissions-fixture'

const videos: VideoLibraryItem[] = Array.from({ length: 20 }, (_, index) => ({
  fileId: `video-${index + 1}`,
  fileName: `Video fixture ${index + 1}.mp4`,
  title: null,
  durationSeconds: 2,
  fileSize: 2400,
  uploadedByName: null,
  createdAt: '2026-10-17T00:00:00Z',
  usageCount: 0,
}))
const fixtureMp4 = readFileSync(new URL('./fixtures/video-thumbnail.mp4', import.meta.url))
const previewUrl = (fileId: string) => `https://video-fixture.test/${fileId}.mp4?signature=fixture`

test('the video library loads a paused thumbnail only when its row comes into view', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  await page.setViewportSize({ width: 1440, height: 720 })
  const requestedFileIds: string[] = []

  await page.route('**/api/v1/admin/videos?*', (route) =>
    route.fulfill({
      json: {
        success: true,
        data: { content: videos, pageNumber: 0, pageSize: 20, totalElements: 20, totalPages: 1, last: true },
      },
    })
  )
  await page.route('**/api/v1/admin/videos/*/preview-url', (route) => {
    const fileId = new URL(route.request().url()).pathname.split('/').at(-2)!
    requestedFileIds.push(fileId)
    return route.fulfill({ json: { success: true, data: { url: previewUrl(fileId), expiresInSeconds: 900 } } })
  })
  await page.route('https://video-fixture.test/**', (route) => {
    const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range ?? '')
    if (!range) return route.fulfill({ contentType: 'video/mp4', body: fixtureMp4 })

    const start = Number(range[1])
    const end = range[2] ? Number(range[2]) : fixtureMp4.length - 1
    return route.fulfill({
      status: 206,
      contentType: 'video/mp4',
      headers: { 'content-range': `bytes ${start}-${end}/${fixtureMp4.length}` },
      body: fixtureMp4.subarray(start, end + 1),
    })
  })

  await page.goto('/console/admin/video-library')
  const firstRow = page.getByRole('row').filter({ hasText: videos[0].fileName })
  const lastVideo = videos[videos.length - 1]
  const lastRow = page.getByRole('row').filter({ hasText: lastVideo.fileName })
  const firstThumb = firstRow.locator('video')
  await expect(firstRow).toBeInViewport()
  await expect(firstThumb).toHaveAttribute('src', previewUrl(videos[0].fileId))
  await expect(firstThumb).toBeVisible()
  await expect(firstThumb).toHaveJSProperty('paused', true)
  await expect(firstThumb).toHaveJSProperty('currentTime', 1)
  await expect(firstRow.getByText('00:02')).toBeVisible()

  await expect(lastRow).toBeAttached()
  await expect(lastRow).not.toBeInViewport()
  await expect(lastRow.locator('video')).toHaveCount(0)
  expect(requestedFileIds).not.toContain(lastVideo.fileId)

  await lastRow.scrollIntoViewIfNeeded()
  await expect(lastRow.locator('video')).toHaveAttribute('src', previewUrl(lastVideo.fileId))
  await expect(lastRow.locator('video')).toBeVisible()
  expect(requestedFileIds).toContain(lastVideo.fileId)
})

test('adding a video marks every existing lesson, closes the picker, and closes the dialog after saving', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  const usages = ['lesson-a', 'lesson-b'].map((lessonId, index) => ({
    lessonVideoId: `link-${index}`, lessonId, lessonTitle: `Bài ${index + 1}`,
    chapterId: 'chapter-video', chapterTitle: 'Chương video', courseId: 'course-video', courseTitle: 'Khóa video',
  }))
  const video = { ...videos[0], usageCount: 2, usages }
  await page.route('**/api/v1/admin/videos?*', route => route.fulfill({ json: { success: true, data: {
    content: [video], pageNumber: 0, pageSize: 20, totalElements: 1, totalPages: 1, last: true,
  } } }))
  await page.route('**/api/v1/admin/videos/*/preview-url', route => route.fulfill({ json: {
    success: true, data: { url: '', expiresInSeconds: 900 },
  } }))
  await page.route('**/api/v1/admin/courses?*', route => route.fulfill({ json: { success: true, data: {
    content: [{ id: 'course-video', title: 'Khóa video' }], last: true,
  } } }))
  await page.route('**/api/v1/courses/course-video/chapters', route => route.fulfill({ json: {
    success: true, data: [{ id: 'chapter-video', title: 'Chương video', sequence: 1 }],
  } }))
  await page.route('**/api/v1/chapters/chapter-video/lessons', route => route.fulfill({ json: {
    success: true, data: ['lesson-a', 'lesson-b', 'lesson-c'].map((id, index) => ({
      id, title: `Bài ${index + 1}`, contentType: index === 2 ? 'TEXT' : 'VIDEO', sequence: index + 1,
    })),
  } }))
  let added = 0
  await page.route('**/api/v1/lessons/*/videos', async route => {
    expect(route.request().url()).toContain('/lessons/lesson-c/videos')
    expect(route.request().postDataJSON()).toEqual({ fileId: video.fileId })
    added += 1
    usages.push({ ...usages[0], lessonId: 'lesson-c', lessonVideoId: 'link-3', lessonTitle: 'Bài 3' })
    video.usageCount = 3
    await route.fulfill({ json: { success: true, data: { id: 'link-3' } } })
  })
  await page.goto('/console/admin/video-library')
  await page.getByRole('button', { name: 'Thêm vào bài', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Thêm vào bài' })
  await dialog.getByRole('button', { name: 'Khóa học', exact: true }).click()
  await dialog.getByRole('option', { name: 'Khóa video' }).click()
  await dialog.getByRole('button', { name: 'Chương', exact: true }).click()
  await dialog.getByRole('option', { name: 'Chương video' }).click()
  await dialog.getByRole('button', { name: 'Bài học', exact: true }).click()
  await expect(dialog.getByRole('option', { name: 'Bài 1 (đã thêm)' })).toHaveAttribute('data-picked', 'true')
  await expect(dialog.getByRole('option', { name: 'Bài 2 (đã thêm)' })).toHaveAttribute('data-picked', 'true')
  await dialog.getByRole('option', { name: 'Bài 1 (đã thêm)' }).click()
  await expect(dialog.getByRole('listbox')).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: 'Thêm vào bài', exact: true })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Bài học', exact: true }).click()
  await dialog.getByRole('option', { name: 'Bài 3', exact: true }).click()
  await expect(dialog.getByRole('listbox')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Thêm vào bài', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByText('Đã thêm video vào bài "Bài 3".', { exact: true })).toBeVisible()
  expect(added).toBe(1)
})
