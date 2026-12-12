import { expect, test, type Page } from '@playwright/test'
import { installCrudFixture } from './core-crud-fixture'
import { installQuizFixture } from './quiz-permissions-fixture'
import { addLocalDays, localToday, localDateTimeToInstant } from '../../src/lib/scheduling'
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
  await panel.getByRole('combobox', { name: 'Bắt đầu giờ rảnh 1', exact: true }).fill('19:15')
  await panel.getByRole('combobox', { name: 'Kết thúc giờ rảnh 1', exact: true }).fill('21:45')
  await panel.getByRole('button', { name: 'Gửi đăng ký lịch rảnh', exact: true }).click()
  await expect(panel.getByText('Đã gửi đăng ký', { exact: true })).toBeVisible()
  expect(mock.submissions[0]).toEqual({ slots: [{ date: today, startTime: '19:15', endTime: '21:45' }], noAvailability: false, expectedSubmittedAt: null })
  await expect(panel.getByRole('button', { name: /Giờ rảnh đã đăng ký/ })).toBeVisible()
  await panel.getByRole('checkbox', { name: 'Tôi không có giờ rảnh trong khoảng này', exact: true }).check({ force: true })
  await panel.getByRole('button', { name: 'Cập nhật đăng ký', exact: true }).click()
  await expect.poll(() => mock.submissions.length).toBe(2)
  expect(mock.submissions[1]).toMatchObject({ slots: [], noAvailability: true })
  expect(mock.submissions[1].expectedSubmittedAt).toBeTruthy()
})
