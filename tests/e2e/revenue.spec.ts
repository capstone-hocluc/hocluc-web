import { expect, test, type Page } from '@playwright/test'
import { installQuizFixture } from './quiz-permissions-fixture'

// The revenue page against a mocked report: the figures, the range requests, the empty state,
// a refused range, and which roles get the menu entry.

interface RevenueRequest {
  from: string
  to: string
  groupBy: string
}

const VN_DATE = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'Asia/Ho_Chi_Minh',
})

function shiftDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

function reportFor(from: string, to: string, groupBy: string, empty = false) {
  const days: string[] = []
  for (let day = from; day <= to; day = shiftDays(day, 1)) days.push(day)
  const buckets =
    groupBy === 'MONTH'
      ? [...new Set(days.map((day) => `${day.slice(0, 7)}-01`))]
      : days
  const series = buckets.map((date, index) =>
    empty
      ? { date, revenue: 0, courseRevenue: 0, packRevenue: 0, orders: 0 }
      : {
          date,
          revenue: index % 2 === 0 ? 600_000 : 400_000,
          courseRevenue: index % 2 === 0 ? 400_000 : 300_000,
          packRevenue: index % 2 === 0 ? 200_000 : 100_000,
          orders: 1,
        }
  )
  return {
    from,
    to,
    groupBy,
    totals: empty
      ? { revenue: 0, paidOrders: 0, courseRevenue: 0, packRevenue: 0, starsSold: 0, averageOrderValue: 0 }
      : {
          revenue: 12_340_000,
          paidOrders: 25,
          courseRevenue: 9_000_000,
          packRevenue: 3_340_000,
          starsSold: 450,
          averageOrderValue: 493_600,
        },
    previous: empty ? { revenue: 0, paidOrders: 0 } : { revenue: 11_000_000, paidOrders: 22 },
    series,
    topCourses: empty
      ? []
      : [
          { title: 'Khóa Toán nền tảng', unitsSold: 12, revenue: 6_000_000 },
          { title: 'Khóa Tiếng Anh giao tiếp', unitsSold: 8, revenue: 3_000_000 },
        ],
    topPacks: empty
      ? []
      : [
          { name: 'Gói 500 Star', unitsSold: 10, stars: 5000, revenue: 2_500_000 },
          { name: 'Gói 100 Star', unitsSold: 9, stars: 900, revenue: 840_000 },
        ],
  }
}

async function installRevenue(page: Page, { empty = false, refuse = false } = {}) {
  const requests: RevenueRequest[] = []
  await page.route('**/api/v1/admin/revenue*', (route) => {
    const url = new URL(route.request().url())
    const from = url.searchParams.get('from') ?? ''
    const to = url.searchParams.get('to') ?? ''
    const groupBy = url.searchParams.get('groupBy') ?? 'DAY'
    requests.push({ from, to, groupBy })
    if (refuse)
      return route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          status: 400,
          code: 'REVENUE_RANGE_INVALID',
          message: 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc',
        }),
      })
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, status: 200, data: reportFor(from, to, groupBy, empty) }),
    })
  })
  return requests
}

test('administrator sees the four figures on the default 30-day range', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  const requests = await installRevenue(page)
  await page.goto('/console/admin/revenue')
  await expect(page.getByRole('heading', { name: 'Doanh thu' })).toBeVisible()
  await expect(page.getByText('Tổng doanh thu')).toBeVisible()
  await expect(page.getByText('12.340.000 ₫')).toBeVisible()
  await expect(page.getByText('Đơn đã thanh toán')).toBeVisible()
  await expect(page.getByText('25', { exact: true })).toBeVisible()
  await expect(page.getByText('9.000.000 ₫')).toBeVisible()
  await expect(page.getByText('3.340.000 ₫')).toBeVisible()
  await expect(page.getByText('+12% so với 30 ngày liền trước')).toBeVisible()
  await expect(page.getByText('450 Star đã bán')).toBeVisible()
  await expect(page.getByText('Khóa Toán nền tảng')).toBeVisible()
  await expect(page.getByText('Gói 500 Star').first()).toBeVisible()

  const today = VN_DATE.format(new Date())
  expect(requests[0]).toEqual({ from: shiftDays(today, -29), to: today, groupBy: 'DAY' })
})

test('quick ranges request the chosen range, by day or by month as its length asks', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  const requests = await installRevenue(page)
  await page.goto('/console/admin/revenue')
  await expect(page.getByText('12.340.000 ₫')).toBeVisible()

  await page.getByRole('button', { name: '7 ngày', exact: true }).click()
  const today = VN_DATE.format(new Date())
  await expect
    .poll(() => requests.at(-1))
    .toEqual({ from: shiftDays(today, -6), to: today, groupBy: 'DAY' })

  await page.getByRole('button', { name: 'Tháng này', exact: true }).click()
  await expect
    .poll(() => requests.at(-1))
    .toEqual({ from: `${today.slice(0, 7)}-01`, to: today, groupBy: 'DAY' })
  // The change line names the compared span by its length: 1st..today inclusive.
  await expect(page.getByText(`+12% so với ${Number(today.slice(8, 10))} ngày liền trước`)).toBeVisible()

  // The range is the only thing to choose: no second control says "by month" beside "this month".
  await expect(page.getByRole('tab')).toHaveCount(0)
  await expect(page.getByText('Theo tháng', { exact: true })).toHaveCount(0)

  // A range past a quarter is drawn a column a month; the year is one from the start of April on.
  await page.getByRole('button', { name: 'Năm nay', exact: true }).click()
  const yearStart = `${today.slice(0, 4)}-01-01`
  const daysOfYear = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${yearStart}T00:00:00Z`)) / 86_400_000) + 1
  await expect
    .poll(() => requests.at(-1))
    .toEqual({ from: yearStart, to: today, groupBy: daysOfYear > 92 ? 'MONTH' : 'DAY' })
})

test('a range with no paid order shows the empty state', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  await installRevenue(page, { empty: true })
  await page.goto('/console/admin/revenue')
  await expect(page.getByText('Chưa có đơn thanh toán trong khoảng thời gian này.')).toBeVisible()
  await expect(page.getByText('Khóa học bán chạy')).toHaveCount(0)
})

test('a refused range shows the server message by the date inputs', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  await installRevenue(page, { refuse: true })
  await page.goto('/console/admin/revenue')
  await expect(page.getByText('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible()
})

test('MANAGER has the menu entry and opens the page', async ({ page }) => {
  await installQuizFixture(page, 'MANAGER')
  await installRevenue(page)
  await page.goto('/console/manager/dashboard')
  const nav = page.locator('aside nav')
  await expect(nav.getByRole('button', { name: 'Doanh thu', exact: true })).toBeVisible()
  await nav.getByRole('button', { name: 'Doanh thu', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Doanh thu' })).toBeVisible()
  await expect(page.getByText('12.340.000 ₫')).toBeVisible()
})

test('STAFF has no menu entry and gets 403 on the address', async ({ page }) => {
  await installQuizFixture(page, 'STAFF')
  await installRevenue(page)
  await page.goto('/console/staff/dashboard')
  await expect(page.locator('aside nav').getByRole('button', { name: 'Thanh toán', exact: true })).toBeVisible()
  await expect(page.locator('aside nav').getByRole('button', { name: 'Doanh thu', exact: true })).toHaveCount(0)
  await page.goto('/console/staff/revenue')
  await expect(page.getByRole('heading', { name: '403 · Không có quyền truy cập' })).toBeVisible()
})