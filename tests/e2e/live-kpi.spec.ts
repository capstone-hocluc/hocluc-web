import { expect, test } from '@playwright/test'
import { IDS, installCrudFixture } from './core-crud-fixture'

test('KPI separates the next-week plan and defaults to the current week without a reset button', async ({ page }) => {
  await installCrudFixture(page, 'ADMINISTRATOR')
  await page.route('**/api/v1/live-kpi?**', (route) => route.fulfill({ json: { success: true, status: 200, data: {
    from: '2026-12-07', to: '2026-12-13',
    teachers: [{ teacherId: IDS.teacher, name: 'Nguyễn Thị Mai', target: 4, scheduled: 2, qualified: 1, absent: 0, lateCancels: 0, helpfulRate: 0.95, feedbackCount: 20, pendingMakeups: 0 }],
    nextWeek: [],
  } } }))
  await page.goto('/console/admin/live-kpi')
  await expect(page.getByRole('tab', { name: 'KPI giảng viên', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('button', { name: 'Tuần này', exact: true })).toHaveCount(0)
  await expect(page.getByText('Nguyễn Thị Mai', { exact: true })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Tìm giảng viên trong KPI' }).fill('khong ton tai')
  await expect(page.getByText('Không tìm thấy giảng viên phù hợp.', { exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Kế hoạch tuần tới', exact: true }).click()
  await expect(page.getByText('Chỉ tiêu chưa xếp đủ buổi', { exact: true })).toBeVisible()
  await expect(page.getByRole('searchbox', { name: 'Tìm giảng viên trong KPI' })).toBeHidden()
})
