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

// A video goes into a lesson from the lesson itself; the library only lists, previews and deletes.
test('the video library offers no way to put a video into a lesson', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  await page.route('**/api/v1/admin/videos?*', route => route.fulfill({ json: { success: true, data: {
    content: [videos[0]], pageNumber: 0, pageSize: 20, totalElements: 1, totalPages: 1, last: true,
  } } }))
  await page.route('**/api/v1/admin/videos/*/preview-url', route => route.fulfill({ json: {
    success: true, data: { url: '', expiresInSeconds: 900 },
  } }))
  await page.goto('/console/admin/video-library')
  const row = page.getByRole('row').filter({ hasText: videos[0].fileName })
  await expect(row.getByRole('button', { name: 'Xóa', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Thêm vào bài/ })).toHaveCount(0)
})
