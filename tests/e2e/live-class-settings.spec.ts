import { expect, test } from '@playwright/test'
import { installQuizFixture } from './quiz-permissions-fixture'

const RULES = {
  bookingLeadDays: 3, bookingCloseMinutes: 60, studentCancelHours: 24, maxSeats: 0, minBookings: 0,
  bookPrice: 4, walkInPrice: 6, defaultWeeklyQuota: 3, weeklyCap: 5, minDurationMinutes: 45,
  maxDurationMinutes: 120, openBeforeMinutes: 15, absentAfterMinutes: 15, makeupDays: 7, refundBelowPercent: 50,
  kpiMaxLateMinutes: 10, kpiMinTaughtPercent: 75, feedbackDays: 7, outsiderMultiplier: 2,
}

test('admin sets how many times the weekly class price a student without a paid course pays', async ({ page }) => {
  const quiz = await installQuizFixture(page, 'ADMINISTRATOR')
  let saved: Record<string, unknown> | undefined
  await page.route('**/api/v1/admin/system-settings/live-classes', async (route) => {
    if (route.request().method() === 'PUT') saved = route.request().postDataJSON() as Record<string, unknown>
    return route.fulfill({ json: { success: true, data: { source: 'database', values: saved ?? RULES } } })
  })

  await page.goto('/console/admin/live-class-settings')
  await page.getByRole('tab', { name: 'Giá', exact: true }).click()
  const row = page.getByRole('row', { name: /^Hệ số giá cho học sinh chưa mua khóa/ })
  await expect(row.getByRole('cell').nth(1)).toHaveText('2')
  await expect(row.getByRole('cell').nth(2)).toHaveText('1 – 10')
  await row.getByRole('button', { name: 'Sửa Hệ số giá cho học sinh chưa mua khóa', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Sửa cấu hình' })
  await dialog.getByLabel('Hệ số giá cho học sinh chưa mua khóa', { exact: true }).fill('3')
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click()

  // Only the multiplier changes; every other rule is sent as it was.
  await expect.poll(() => saved).toEqual({ ...RULES, outsiderMultiplier: 3 })
  await expect(row.getByRole('cell').nth(1)).toHaveText('3')
  expect(quiz.pageErrors).toEqual([])
})
