import { expect, test } from '@playwright/test'
import { openLiveRoom, roomDeviceCalls, roomEvent } from './live-room-media-fixture'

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

test('a student has no share button and does not lock sharing', async ({ page }) => {
  await openLiveRoom(page)
  await expect(page.getByRole('button', { name: 'Trò chuyện' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Chia sẻ', exact: true })).toHaveCount(0)
  expect(await page.evaluate(() => Boolean((window as { roomShareLocked?: boolean }).roomShareLocked))).toBe(false)
})

test('the teacher shares and locks sharing for everyone else', async ({ page }) => {
  await openLiveRoom(page, { teacher: true })
  await expect(page.getByRole('button', { name: 'Chia sẻ', exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => Boolean((window as { roomShareLocked?: boolean }).roomShareLocked))).toBe(true)
})

test('shares into a rendered preview and handles a denied browser picker', async ({ page }) => {
  await openLiveRoom(page, { teacher: true })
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
  await openLiveRoom(page, { unsupportedShare: true, teacher: true })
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

test('selects audio devices with the keyboard, refreshes the lists and restores preferences on rejoin', async ({ page }) => {
  await openLiveRoom(page)
  await expect(page.getByRole('button', { name: 'Bật mic' })).toBeVisible()
  const toggle = page.getByRole('button', { name: 'Chọn micrô và loa' })
  await toggle.focus()
  await toggle.press('Enter')
  const menu = page.getByRole('menu', { name: 'Chọn micrô và loa' })
  await expect(menu.getByRole('menuitemradio', { name: 'Micrô mặc định', checked: true })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect.poll(() => roomDeviceCalls(page)).toContainEqual(['switchMicrophone', 'mic-usb'])

  if (!await menu.isVisible()) await toggle.click()
  await expect(menu.getByRole('menuitemradio', { name: 'Micrô USB', checked: true })).toBeVisible()
  await expect(menu.getByRole('menuitemradio', { name: 'Loa mặc định', checked: true })).toBeVisible()
  await menu.getByRole('menuitemradio', { name: 'Loa USB' }).click()
  await expect.poll(() => roomDeviceCalls(page)).toContainEqual(['switchSpeaker', 'speaker-usb'])

  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: 'Bật mic' })).toBeVisible()
  await expect.poll(() => roomDeviceCalls(page)).toEqual([['startAudio', 'mic-usb', 'speaker-usb']])
  await toggle.click()
  await expect(menu.getByRole('menuitemradio', { name: 'Loa USB', checked: true })).toBeVisible()
  await roomEvent(page, 'device-change', [
    { deviceId: 'default', label: 'Micrô mặc định' },
    { deviceId: 'new-mic', label: 'Micrô mới' },
  ])
  await expect(menu.getByRole('menuitemradio', { name: 'Micrô USB' })).toHaveCount(0)
  await expect(menu.getByRole('menuitemradio', { name: 'Micrô mới' })).toBeVisible()
  await expect(menu.getByRole('menuitemradio', { name: 'Micrô mặc định', checked: true })).toBeVisible()

  await page.evaluate(() => Object.assign(window, { rejectRoomSpeakerSwitch: true }))
  await menu.getByRole('menuitemradio', { name: 'Loa mặc định' }).click()
  if (await menu.isVisible()) await page.keyboard.press('Escape')
  await expect(page.getByText('Không chọn được loa')).toBeVisible()
  await toggle.click()
  await expect(menu.getByRole('menuitemradio', { name: 'Loa USB', checked: true })).toBeVisible()
})

test('uses a camera picked while off when starting video and switches cameras while on', async ({ page }) => {
  await openLiveRoom(page)
  const toggle = page.getByRole('button', { name: 'Chọn camera' })
  const menu = page.getByRole('menu', { name: 'Chọn camera' })
  await toggle.click()
  await menu.getByRole('menuitemradio', { name: 'Camera USB' }).click()
  if (await menu.isVisible()) await page.keyboard.press('Escape')
  expect(await roomDeviceCalls(page)).not.toContainEqual(['switchCamera', 'camera-usb'])

  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Bật camera' }).click()
  await expect(page.getByRole('button', { name: 'Tắt camera' })).toBeVisible()
  await expect.poll(() => roomDeviceCalls(page)).toContainEqual(['startVideo', 'camera-usb'])

  await toggle.click()
  await expect(menu.getByRole('menuitemradio', { name: 'Camera USB', checked: true })).toBeVisible()
  await menu.getByRole('menuitemradio', { name: 'Camera tích hợp' }).click()
  await expect.poll(() => roomDeviceCalls(page)).toContainEqual(['switchCamera', 'camera-built-in'])
})

test('lights the local mic from SDK levels in a solo room and clears it on silence or mute', async ({ page }) => {
  await openLiveRoom(page, { teacher: true })
  const toolbar = page.locator('footer')
  const mic = toolbar.getByRole('button', { name: 'Tắt mic', exact: true })
  const mutedMic = toolbar.getByRole('button', { name: 'Bật mic', exact: true })
  const indicator = mic.locator('span').first()
  await expect(indicator).not.toHaveClass(/animate-pulse/)
  await roomEvent(page, 'current-audio-level-change', { level: 6 })
  await expect(indicator).toHaveClass(/animate-pulse/)
  await roomEvent(page, 'current-audio-level-change', { level: 0 })
  await expect(indicator).not.toHaveClass(/animate-pulse/)

  await roomEvent(page, 'current-audio-level-change', { level: 6 })
  await expect(indicator).toHaveClass(/animate-pulse/)
  await mic.click()
  await expect(mutedMic.locator('span').first()).not.toHaveClass(/animate-pulse/)
  await roomEvent(page, 'current-audio-level-change', { level: 6 })
  await mutedMic.click()
  await expect(indicator).not.toHaveClass(/animate-pulse/)
})

test('the schedule fetches the room files only for a HocLuc room opening within two hours', async ({ page }) => {
  await openLiveRoom(page, { teacher: true })
  const soon = await page.evaluate(async () => {
    const module = '/src/hooks/useZoomRoomPreload.ts'
    const { opensRoomSoon } = await import(/* @vite-ignore */ module)
    const now = Date.parse('2026-12-22T12:00:00Z')
    const at = (minutes: number) => new Date(now + minutes * 60_000).toISOString()
    const room = (status: string, start: number, end: number, provider: string | null = 'ZOOM_VIDEO_SDK') =>
      opensRoomSoon({ provider, status, startTime: at(start), endTime: at(end) }, now)
    return {
      inAnHour: room('SCHEDULED', 60, 150), inThreeHours: room('SCHEDULED', 180, 270), live: room('LIVE', -30, 60),
      ownZoom: room('SCHEDULED', 30, 120, 'ZOOM'), over: room('SCHEDULED', -120, -30), none: opensRoomSoon(null, now),
    }
  })
  expect(soon).toEqual({ inAnHour: true, inThreeHours: false, live: true, ownZoom: false, over: false, none: false })
})
