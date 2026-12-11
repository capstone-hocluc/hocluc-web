import { expect, test } from '@playwright/test'
import { openLiveRoom, roomEvent } from './live-room-media-fixture'

test.setTimeout(75_000)

test('student audio connects muted on join and can unmute', async ({ page }) => {
  await openLiveRoom(page)
  await expect(page.getByRole('button', { name: 'Bật mic' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Kết nối âm thanh lớp học' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Bật mic' }).click()
  await expect(page.getByRole('button', { name: 'Tắt mic' })).toBeVisible()

  await expect(page.getByRole('button', { name: 'Ghi hình', exact: true })).toHaveCount(0)
  await roomEvent(page, 'recording-change', 'Recording')
  await expect(page.getByText('Đang ghi hình')).toBeVisible()
  await roomEvent(page, 'recording-change', 'Stopped')
  await expect(page.getByText('Đang ghi hình')).toBeHidden()
})

test('the stage prompts for a click when joining audio fails', async ({ page }) => {
  await openLiveRoom(page, { blockedAudio: 'reject' })
  const prompt = page.getByRole('group', { name: 'Kết nối âm thanh lớp học' })
  await expect(prompt.getByRole('status')).toHaveText('Không kết nối được âm thanh')
  await prompt.getByRole('button', { name: 'Bật âm thanh' }).click()
  await expect(prompt).toBeHidden()
  await expect(page.getByRole('button', { name: 'Bật mic' })).toBeVisible()
})

test('the stage prompts when Zoom blocks playback on an open audio connection', async ({ page }) => {
  await openLiveRoom(page, { blockedAudio: 'autoplay' })
  const prompt = page.getByRole('group', { name: 'Kết nối âm thanh lớp học' })
  await expect(prompt.getByRole('status')).toHaveText('Trình duyệt đã chặn phát âm thanh')
  await prompt.getByRole('button', { name: 'Bật âm thanh' }).click()
  await expect(prompt).toBeHidden()
  await expect(page.getByRole('button', { name: 'Bật mic' })).toBeVisible()
})

test('history includes class messages and own messages after reloading', async ({ page }) => {
  await openLiveRoom(page)
  await expect(page.getByText('Lời chào từ giảng viên')).toBeVisible()
  await page.getByRole('textbox', { name: 'Tin nhắn' }).fill('Chào lớp')
  await page.getByRole('button', { name: 'Gửi', exact: true }).click()
  await expect(page.getByText('Chào lớp', { exact: true })).toHaveCount(1)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Lời chào từ giảng viên')).toBeVisible()
  await expect(page.getByText('Chào lớp', { exact: true })).toHaveCount(1)
})

test('shares into a rendered preview and handles a denied browser picker', async ({ page }) => {
  await openLiveRoom(page)
  const share = page.getByRole('button', { name: 'Chia sẻ', exact: true })
  await share.click()
  await expect(page.locator('video.hocluc-local-share')).toHaveAttribute('data-active', 'true')
  await expect(page.getByRole('button', { name: 'Dừng chia sẻ' })).toBeVisible()
  await roomEvent(page, 'passively-stop-share')
  await expect(page.locator('video.hocluc-local-share')).toHaveAttribute('data-active', 'false')
  await roomEvent(page, 'active-share-change', { state: 'Active', userId: 2 })
  await expect(page.locator('video-player-container > video-player')).toHaveText('Remote screen')

  await page.evaluate(() => Object.assign(window, { rejectRoomShare: true }))
  await share.click()
  await expect(page.getByText('Quyền chia sẻ màn hình chưa được cấp')).toBeVisible()
})

test('explains when the browser cannot share', async ({ page }) => {
  await openLiveRoom(page, { unsupportedShare: true })
  await page.getByRole('button', { name: 'Chia sẻ', exact: true }).click()
  await expect(page.getByText('Trình duyệt không hỗ trợ chia sẻ màn hình')).toBeVisible()
})

test('teacher sees recording availability, account errors and actual recording state', async ({ page }) => {
  await openLiveRoom(page, { teacher: true })
  const record = page.getByRole('button', { name: 'Ghi hình', exact: true })
  await record.click()
  await expect(page.getByText('Phòng học chưa được bật ghi hình đám mây')).toBeVisible()

  await page.evaluate(() => Object.assign(window, { roomRecordingEnabled: true, rejectRoomRecording: true }))
  await record.click()
  await expect(page.getByText('Tài khoản Zoom chưa được bật ghi hình đám mây')).toBeVisible()

  await page.evaluate(() => Object.assign(window, { rejectRoomRecording: false }))
  await record.click()
  await expect(page.getByText('Đang ghi hình')).toBeVisible()
  await page.getByRole('button', { name: 'Dừng ghi hình' }).click()
  await expect(page.getByText('Đang ghi hình')).toBeHidden()
  await expect(record).toBeEnabled()
})
