import { expect, test, type Page } from '@playwright/test'
import { installCrudFixture } from './core-crud-fixture'
import { installQuizFixture } from './quiz-permissions-fixture'
import { addLocalDays, localToday, localDateTimeToInstant } from '../../src/lib/scheduling'
import { formatDdMmYyyy } from '../../src/lib/liveScheduleFormat'
import type { AvailabilityRound, RegisteredSlot } from '../../src/services/availabilityRegistrationService'

const ID = '75000000-0000-0000-0000-000000000001'
const TEACHER = '75000000-0000-0000-0000-000000000002'
const today = localToday()
const initial: AvailabilityRound = { id: ID, startDate: today, endDate: addLocalDays(today, 30), deadline: localDateTimeToInstant(addLocalDays(today, 3), 18, 0), status: 'OPEN', total: 2, submitted: 0, sent: 2, failed: 0 }

async function install(page: Page, teacher = false) {
  if (teacher) await installQuizFixture(page, 'TEACHER')
  else await installCrudFixture(page, 'MANAGER')
  await page.route('**/api/v1/absence-reports', (route) => route.fulfill({ json: { success: true, status: 200, data: [] } }))
  let round = { ...initial }
  let slots: RegisteredSlot[] = []
  let submittedAt: string | null = null
  let exists = teacher
  const opens: Record<string, unknown>[] = []
  const submissions: Record<string, unknown>[] = []
  let reminders = 0
  await page.route('**/api/v1/availability-rounds**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const method = route.request().method()
    let data: unknown
    if (method === 'POST' && path.endsWith('/availability-rounds')) {
      const body = route.request().postDataJSON(); opens.push(body)
      round = { ...round, ...body }; exists = true; data = round
    } else if (path.endsWith('/mine')) data = [{ round, slots, submittedAt }]
    else if (path.endsWith('/submission')) {
      const body = route.request().postDataJSON(); submissions.push(body); slots = body.slots; submittedAt = new Date().toISOString()
      data = { round, slots, submittedAt }
    } else if (path.endsWith('/remind')) { reminders++; data = { queued: 1, skipped: 1 } }
    else if (path.endsWith('/close')) { round.status = 'CLOSED'; data = round }
    else if (path.endsWith('/availability-rounds')) data = exists ? [round] : []
    else data = { round, teachers: [{ teacherId: TEACHER, teacherName: 'Ngọc Ánh', active: true, submittedAt, slots,
      mailState: 'SENT', lastSentAt: new Date().toISOString(), mailError: null }], busy: [] }
    await route.fulfill({ json: { success: true, status: 200, data } })
  })
  return { opens, submissions, reminders: () => reminders }
}

test('manager opens arbitrary dates for all teachers, views the calendar, reminds and closes', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  const mock = await install(page)
  await page.goto('/console/manager/schedules')
  await page.getByRole('tab', { name: 'Lịch rảnh giảng viên', exact: true }).click()
  await page.getByRole('button', { name: 'Mở đăng ký lịch rảnh', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Mở đăng ký lịch rảnh', exact: true })
  await expect(dialog.getByText('Email mời sẽ được gửi đến tất cả giảng viên đang hoạt động.', { exact: false })).toBeVisible()
  await expect(dialog.getByRole('button', { name: /Môn/ })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Mở đăng ký và gửi email', exact: true }).click()
  await expect(dialog).toBeHidden()
  expect(mock.opens).toHaveLength(1)
  expect(mock.opens[0]).toMatchObject({ startDate: today, endDate: addLocalDays(today, 30) })
  expect(Object.keys(mock.opens[0]).sort()).toEqual(['deadline', 'endDate', 'requestId', 'startDate'])
  await expect(page.getByRole('region', { name: 'Lịch rảnh đã đăng ký', exact: true })).toBeVisible()
  const calendar = page.getByRole('region', { name: 'Lịch rảnh đã đăng ký', exact: true })
  for (const hour of ['18:00', '19:00', '20:00', '21:00', '22:00']) {
    await expect(calendar.getByText(hour, { exact: true })).toBeVisible()
  }
  await page.screenshot({ path: 'test-results/availability-layout.png', fullPage: true })
  await page.getByRole('button', { name: 'Gửi email nhắc', exact: true }).click()
  await expect.poll(mock.reminders).toBe(1)
  await expect(page.getByText('Đã xếp 1 email nhắc vào hàng đợi.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Đóng đăng ký', exact: true }).click()
  await page.getByRole('dialog', { name: 'Đóng đăng ký lịch rảnh?', exact: true }).getByRole('button', { name: 'Đóng đăng ký', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Gửi email nhắc', exact: true })).toHaveCount(0)
})

test('teacher follows the email link, registers dated hours and can replace them with no availability', async ({ page }) => {
  const mock = await install(page, true)
  await page.goto(`/console/teacher/schedule?availabilityRound=${ID}`)
  const panel = page.getByRole('region', { name: 'Đăng ký lịch rảnh của tôi', exact: true })
  await panel.getByRole('button', { name: 'Thêm khung giờ', exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Khung giờ rảnh', exact: true })
  await editor.getByRole('combobox', { name: 'Bắt đầu giờ rảnh', exact: true }).fill('19:15')
  await editor.getByRole('combobox', { name: 'Kết thúc giờ rảnh', exact: true }).fill('21:45')
  await editor.getByRole('button', { name: 'Thêm khung giờ', exact: true }).click()
  await panel.getByRole('button', { name: 'Gửi đăng ký lịch rảnh', exact: true }).click()
  await expect(panel.getByText('Đã gửi đăng ký', { exact: true })).toBeVisible()
  expect(mock.submissions[0]).toEqual({ slots: [{ date: today, startTime: '19:15', endTime: '21:45' }], noAvailability: false, expectedSubmittedAt: null })
  await expect(panel.getByRole('button', { name: /Sửa giờ rảnh/ })).toBeVisible()
  await panel.getByRole('checkbox', { name: 'Tôi không có giờ rảnh trong khoảng này', exact: true }).check({ force: true })
  await panel.getByRole('button', { name: 'Cập nhật đăng ký', exact: true }).click()
  await expect.poll(() => mock.submissions.length).toBe(2)
  expect(mock.submissions[1]).toMatchObject({ slots: [], noAvailability: true })
  expect(mock.submissions[1].expectedSubmittedAt).toBeTruthy()
})


test('teacher drags, merges overlapping hours, repeats and edits before saving', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1100 })
  const mock = await install(page, true)
  await page.goto('/console/teacher/schedule?availabilityRound='+ID)
  const panel = page.getByRole('region', { name: 'Đăng ký lịch rảnh của tôi', exact: true })
  async function drag(start: string, end: string) {
    const a = panel.getByRole('button', { name: 'Chọn giờ rảnh '+formatDdMmYyyy(today)+' '+start, exact: true })
    const b = panel.getByRole('button', { name: 'Chọn giờ rảnh '+formatDdMmYyyy(today)+' '+end, exact: true })
    await a.scrollIntoViewIfNeeded()
    const from = (await a.boundingBox())!
    const to = (await b.boundingBox())!
    await page.mouse.move(from.x+from.width/2, from.y+from.height/2)
    await page.mouse.down()
    await page.mouse.move(to.x+to.width/2, to.y+to.height/2, { steps: 8 })
    await page.mouse.up()
  }
  await drag('19:00','20:45')
  await expect(panel.getByRole('button', { name: 'Sửa giờ rảnh '+formatDdMmYyyy(today)+' 19:00 – 21:00', exact: true })).toBeVisible()
  expect(mock.submissions).toHaveLength(0)
  await drag('21:00','21:45')
  await expect(panel.getByRole('button', { name: /Sửa giờ rảnh/ })).toHaveCount(1)
  await panel.getByRole('button', { name: 'Lặp các tuần sau', exact: true }).click()
  await panel.getByRole('button', { name: /Sửa giờ rảnh/ }).click()
  const editor = page.getByRole('dialog', { name: 'Khung giờ rảnh', exact: true })
  await editor.getByRole('combobox', { name: 'Kết thúc giờ rảnh', exact: true }).fill('21:30')
  await editor.getByRole('button', { name: 'Lưu khung giờ', exact: true }).click()
  await panel.getByRole('button', { name: 'Gửi đăng ký lịch rảnh', exact: true }).click()
  await expect.poll(() => mock.submissions.length).toBe(1)
  const slots = mock.submissions[0].slots as RegisteredSlot[]
  expect(slots.length).toBeGreaterThan(1)
  expect(slots[0]).toEqual({date: today, startTime: '19:00', endTime: '21:30'})
  expect(slots.slice(1).every(slot => slot.startTime === '19:00' && slot.endTime === '22:00')).toBe(true)
  await expect(panel.getByText('Đã gửi đăng ký', { exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/teacher-availability-calendar.png', fullPage: true })
  await panel.getByRole('button', { name: /Sửa giờ rảnh/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa khung giờ', exact: true }).click()
  await expect(panel.getByRole('button', { name: /Sửa giờ rảnh/ })).toHaveCount(0)
  await panel.getByRole('button', { name: 'Hủy thay đổi', exact: true }).click()
  await expect(panel.getByRole('button', { name: /Sửa giờ rảnh/ })).toHaveCount(1)
})
