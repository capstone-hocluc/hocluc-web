import { signIn } from './support/sign-in'
import { expect, test, type Page } from '@playwright/test'

/** Student credits: wallet, pack purchase hand-off, and the photo solver, against BE-shaped fixtures. */
const USER = '40000000-0000-0000-0000-000000000009'
const ORDER = '80000000-0000-0000-0000-000000000001'
const REQUEST = '90000000-0000-0000-0000-000000000001'
const stamp = '2026-11-05T03:00:00Z'
const tokenFor = (role: string) => `fixture.${Buffer.from(JSON.stringify({ sub: USER, role: `ROLE_${role}`, exp: 4102444800 })).toString('base64url')}.fixture`
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
)

async function install(page: Page, role = 'STUDENT') {
  const state = {
    balance: { available: 42, bonus: 12, paid: 30, held: 0 },
    balanceFailures: 0,
    streakFailures: 0,
    solvePolls: 0,
    freezeBought: 0,
    freezes: 1,
    ordersFailures: 0,
    ordersEmpty: false,
    /** The pack order is paid (the bank transfer arrived). */
    paid: false,
    checkout: [] as string[],
    unmatched: [] as string[],
    pageErrors: [] as string[],
    adminWrites: [] as Array<{ method: string; path: string; body: unknown }>,
  }
  page.on('pageerror', (error) => state.pageErrors.push(error.message))
  await page.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    if (!path.startsWith('/api/')) {
      // The app itself (any dev-server port); only the fake API host is mocked.
      if (url.hostname === '127.0.0.1' && url.port !== '1') return route.continue()
      return route.abort('blockedbyclient')
    }
    const answer = (data: unknown, status = 200, extra: Record<string, unknown> = {}) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        headers: path.startsWith('/api/v1/auth/')
          ? { 'access-control-allow-origin': 'http://127.0.0.1:5192', 'access-control-allow-credentials': 'true' }
          : undefined,
        body: JSON.stringify({ success: status < 400, status, data, message: 'OK', ...extra }),
      })
    const method = request.method()
    if (path === '/api/v1/auth/refresh') return answer(null, 401)
    if (path === '/api/v1/notifications/unread-count') return answer({ unread: 0 })
    // No live notifications here: an empty answer stops the bell from following them.
    if (path === '/api/v1/notifications/stream') return route.fulfill({ status: 204 })
    if (path === '/api/v1/notifications') return answer({ content: [], totalElements: 0, last: true })
    if (path === '/api/v1/users/profiles')
      return answer({ id: USER, role, displayName: 'Học sinh', firstName: 'Học', lastName: 'Sinh',
        email: 'student@example.invalid', status: 'ACTIVE', emailVerified: true, studentProfile: null })
    if (path === '/api/v1/credits/me') {
      if (state.balanceFailures > 0) { state.balanceFailures--; return answer(null, 503) }
      return answer(state.balance)
    }
    if (path === '/api/v1/credits/streak') {
      if (state.streakFailures > 0) { state.streakFailures--; return answer(null, 503) }
      return answer({ current: 5, longest: 9, doneToday: true, freezesAvailable: state.freezes, maxFreezes: 2, freezePrice: 10,
        today: '2026-11-05', days: [{ date: '2026-11-05', qualified: true, frozen: false, lessonsCompleted: 1, quizzesPassed: 0 },
          { date: '2026-11-04', qualified: false, frozen: true, lessonsCompleted: 0, quizzesPassed: 0 }] })
    }
    if (path === '/api/v1/credits/me/history')
      return answer({ content: [
        { id: 'h1', type: 'PURCHASE', amount: 30, balanceAfter: 42, refType: 'ORDER', refId: ORDER, expiresAt: null, note: 'Gói 50', createdAt: stamp },
        { id: 'h2', type: 'HOLD', amount: -10, balanceAfter: 12, refType: 'CHAT_QUESTION', refId: 'c1', expiresAt: null, note: null, createdAt: stamp },
        { id: 'h3', type: 'EARN_STREAK', amount: 1, balanceAfter: 22, refType: 'STREAK_DAY', refId: '2026-11-04', expiresAt: '2027-02-02T03:00:00Z', note: null, createdAt: stamp },
      ], pageNumber: 0, pageSize: 20, totalElements: 3, totalPages: 1, last: true })
    if (path === '/api/v1/credits/packs')
      return answer([
        { id: 'p1', code: 'STARTER', name: 'Gói 50', credits: 50, price: 49000, active: true, displayOrder: 1 },
        { id: 'p2', code: 'STANDARD', name: 'Gói 120', credits: 120, price: 99000, active: true, displayOrder: 2 },
        { id: 'p3', code: 'PLUS', name: 'Gói 300', credits: 300, price: 229000, active: true, displayOrder: 3 },
      ])
    const order = { id: ORDER, orderCode: 'HL20261105100000', paymentCode: 'HLABCD1234', status: state.paid ? 'PAID' : 'PENDING',
      totalAmount: 99000, createdAt: stamp, expiresAt: '2099-01-01T00:00:00Z', paidAt: state.paid ? stamp : null, paymentAttempts: 1,
      items: [{ courseId: null, courseTitle: 'Gói 120', unitPrice: 99000, creditPackId: 'p2', credits: 120 }] }
    const payment = { order, paymentCode: 'HLABCD1234', bankCode: 'MB', accountNumber: '0123456789', accountName: 'HOCLUC',
      amount: 99000, qrUrl: 'data:image/png;base64,' + PNG.toString('base64') }
    if (path === '/api/v1/orders/me') {
      if (state.ordersFailures > 0) { state.ordersFailures--; return answer(null, 503, { message: 'Không tải được đơn hàng kiểm thử' }) }
      return answer(state.ordersEmpty ? [] : [order])
    }
    if (path === '/api/v1/credits/packs/p2/checkout' && method === 'POST') {
      state.checkout.push(request.headers()['idempotency-key'] ?? '')
      return answer(payment)
    }
    if (path === `/api/v1/orders/${ORDER}/payment`) return answer(payment)
    if (path === `/api/v1/orders/${ORDER}`) return answer(order)
    if (path === '/api/v1/student/ai/solve' && method === 'POST')
      return answer({ id: REQUEST, status: 'QUEUED', note: null, creditCost: 2, creditStatus: 'HELD', solution: null, error: null,
        imageUrl: null, createdAt: stamp, finishedAt: null })
    if (path === `/api/v1/student/ai/requests/${REQUEST}`) {
      state.solvePolls++
      return answer({ id: REQUEST, status: 'DONE', note: null, creditCost: 2, creditStatus: 'CAPTURED', error: null, imageUrl: null,
        createdAt: stamp, finishedAt: stamp,
        solution: { readable: true, subject: 'Toán', problem: 'Giải phương trình $x^2 - 5x + 6 = 0$',
          steps: ['Tính $\\Delta = 25 - 24 = 1$', 'Nghiệm $x = \\dfrac{5 \\pm 1}{2}$'], answer: '$x = 2$ hoặc $x = 3$' } })
    }
    if (path === '/api/v1/student/ai/requests')
      return answer({ content: [], pageNumber: 0, pageSize: 20, totalElements: 0, totalPages: 0, last: true })
    if (path === '/api/v1/admin/credit-packs' && method === 'GET')
      return answer([{ id: 'p1', code: 'STARTER', name: 'Gói 50', credits: 50, price: 49000, active: false, displayOrder: 1 }])
    if (path === '/api/v1/admin/credit-packs/p1' && method === 'PUT') {
      state.adminWrites.push({ method, path, body: request.postDataJSON() })
      return answer({ id: 'p1', ...request.postDataJSON() })
    }
    if (path === '/api/v1/admin/credits/users' && method === 'GET') {
      const query = (url.searchParams.get('query') ?? '').toLowerCase()
      const content = [
        { userId: 'student-1', email: 'an@example.invalid', displayName: 'Nguyễn An', available: 15, bonus: 5, paid: 10, held: 0 },
        { userId: 'student-2', email: 'binh@example.invalid', displayName: 'Lê Bình', available: 0, bonus: 0, paid: 0, held: 0 },
      ].filter((row) => row.email.includes(query) || row.displayName.toLowerCase().includes(query))
      return answer({ content, pageNumber: 0, pageSize: 20, totalElements: content.length, totalPages: 1, last: true })
    }
    if (path === '/api/v1/admin/credits/users/student-1') return answer({ available: 15, bonus: 5, paid: 10, held: 0 })
    if (path === '/api/v1/admin/credits/users/student-1/history')
      return answer({ content: [{ id: 'a1', type: 'PURCHASE', bonusDelta: 0, paidDelta: 10, heldDelta: 0, balanceAfter: 15,
        refType: 'ORDER', refId: ORDER, expiresAt: null, note: 'Gói 50', actorId: null, createdAt: stamp }],
        pageNumber: 0, pageSize: 20, totalElements: 1, totalPages: 1, last: true })
    if (path === '/api/v1/admin/credits/users/student-1/adjust' && method === 'POST') {
      state.adminWrites.push({ method, path, body: request.postDataJSON() })
      return answer({ available: 20, bonus: 10, paid: 10, held: 0 })
    }
    if (path === '/api/v1/courses/my') return answer([])
    if (path === '/api/v1/assessments/results/me') return answer(null, 404)
    if (path === '/api/v1/credits/streak/freeze' && method === 'POST') {
      state.freezeBought++
      state.freezes++
      state.balance = { ...state.balance, available: state.balance.available - 10, bonus: 2 }
      return answer({ current: 5, longest: 9, doneToday: true, freezesAvailable: 2, maxFreezes: 2, freezePrice: 10,
        today: '2026-11-05', days: [] })
    }
    // A pack offer of 20% from 50.000đ with 40 Star of budget left: the 120 Star pack earns it, the 300 Star pack
    // (60 Star) is more than the budget can pay.
    if (path === '/api/v1/rewards/pack-offers')
      return answer([{ id: 'r2', name: 'Mua gói tặng thêm', trigger: 'CREDIT_PACK_PURCHASED', calculation: 'PERCENT_OF_PACK',
        amount: 20, perVnd: null, minOrderAmount: 50000, remainingBudget: 40, endsAt: null }])
    const campaign = { id: 'r1', name: 'Mua khóa đầu tiên', trigger: 'COURSE_PURCHASED', calculation: 'FIXED', amount: 50,
      perVnd: null, firstPurchaseOnly: true, oncePerStudent: true, minOrderAmount: null, budget: 5000, grantedTotal: 350,
      grantedCount: 7, validDays: 90, startsAt: null, endsAt: null, active: true, running: true, createdAt: stamp }
    if (path === '/api/v1/admin/reward-campaigns' && method === 'GET') return answer([campaign])
    if (path === '/api/v1/admin/reward-campaigns' && method === 'POST') {
      state.adminWrites.push({ method, path, body: request.postDataJSON() })
      return answer({ ...campaign, ...request.postDataJSON(), id: 'r3', grantedTotal: 0, grantedCount: 0 })
    }
    if (path === '/api/v1/admin/reward-campaigns/r1/active' && method === 'PATCH') {
      state.adminWrites.push({ method, path, body: request.postDataJSON() })
      return answer({ ...campaign, active: request.postDataJSON().active, running: request.postDataJSON().active })
    }
    const rules = { dailyReward: 1, milestones: { 7: 5, 30: 20 }, monthlyCap: 60, bonusTtlDays: 90, freezePrice: 10, maxFreezes: 2,
      practicePassPercentage: 50 }
    if (path === '/api/v1/admin/streak/rules' && method === 'GET') return answer(rules)
    if (path === '/api/v1/admin/streak/rules' && method === 'PUT') {
      state.adminWrites.push({ method, path, body: request.postDataJSON() })
      return answer(request.postDataJSON())
    }
    if (path === '/api/v1/admin/streak/stats')
      return answer({ today: '2026-11-05', keptToday: 38, alive: 124, longestAlive: 61,
        lengths: [{ from: 1, to: 6, students: 70 }, { from: 7, to: 29, students: 41 }, { from: 30, to: 99, students: 13 },
          { from: 100, to: null, students: 0 }],
        month: { streakCredits: 1840, streakStudents: 97, rewardCredits: 350, expiredCredits: 120, monthlyCap: 60, studentsAtCap: 4 } })
    state.unmatched.push(`${method} ${path}`)
    return answer(null, 404)
  })
  await signIn(page, tokenFor(role))
  return state
}

test('wallet shows the balance, the packs and the history, and a pack opens its QR payment', async ({ page }) => {
  const state = await install(page)
  await page.goto('/student/wallet')
  await expect(page.getByRole('heading', { name: 'Ví Star' })).toBeVisible()
  await expect(page.getByRole('button', { name: '42 Star' })).toBeVisible()
  await expect(page.getByText('12 Star thưởng · 30 Star đã mua')).toBeVisible()
  await expect(page.getByText('Tạm giữ · Hỏi mentor')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Xem thêm' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '99.000đ' })).toBeVisible()
  // 20% of the 120 Star pack; the 49.000đ pack is under the minimum and the 300 Star pack over the budget left.
  await expect(page.getByText('+24 Star tặng thêm')).toBeVisible()
  await expect(page.getByText(/Star tặng thêm/)).toHaveCount(1)
  await page.screenshot({ path: 'test-results/credits-wallet.png', fullPage: true })

  await page.getByRole('button', { name: '99.000đ' }).click()
  await expect(page).toHaveURL(new RegExp(`/orders/${ORDER}/payment$`))
  await expect(page.getByText('Thanh toán gói Star')).toBeVisible()
  expect(state.checkout).toHaveLength(1)
  expect(state.pageErrors).toEqual([])
})

test('the wallet retries a failed balance load independently of the streak', async ({ page }) => {
  const state = await install(page)
  state.balanceFailures = 1
  await page.goto('/student/wallet')
  await expect(page.getByText('Không tải được số dư Ví Star.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Chuỗi 5 ngày' })).toBeVisible()

  state.streakFailures = 1
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect(page.getByText('12 Star thưởng · 30 Star đã mua')).toBeVisible()
  await expect(page.getByRole('button', { name: '42 Star' })).toBeVisible()
  await expect(page.getByText('Không tải được số dư Ví Star.')).toHaveCount(0)
})

test('a pack paid while the student waits lands in the wallet and the top bar counts it in', async ({ page }) => {
  const state = await install(page)
  await page.goto('/student/wallet')
  await expect(page.getByRole('button', { name: '42 Star' })).toBeVisible()
  await page.getByRole('button', { name: '99.000đ' }).click()
  await expect(page.getByText('Thanh toán gói Star')).toBeVisible()

  // The transfer arrives; the payment page checks again when the window regains focus.
  await page.clock.install()
  await page.clock.pauseAt(new Date())
  state.paid = true
  state.balance = { available: 162, bonus: 12, paid: 150, held: 0 }
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))

  await expect(page).toHaveURL(/\/student\/wallet$/)
  const card = page.getByRole('status').filter({ hasText: 'Thanh toán thành công' })
  await expect(card).toBeVisible()
  await expect(card).toContainText('+120 Star')
  // While the card is up the top bar still shows the old number; the label already tells the truth.
  await expect(page.locator('[data-credit-pill] strong')).toHaveText('42')
  await expect(page.getByRole('button', { name: '162 Star' })).toBeVisible()
  await page.clock.runFor(700)
  await page.screenshot({ path: 'test-results/credits-arrival-card.png' })
  await page.clock.runFor(1250)
  await page.screenshot({ path: 'test-results/credits-arrival-landing.png' })

  // The flight uses Web Animations, whose timeline is separate from the mocked JS clock.
  await page.evaluate(() => document.getAnimations().forEach(animation => {
    const effect = animation.effect
    if (effect instanceof KeyframeEffect && effect.target instanceof HTMLElement && effect.target.classList.contains('credit-chip')) animation.finish()
  }))
  await page.clock.runFor(2000)
  await expect(page.locator('[data-credit-pill] strong')).toHaveText('162')
  await expect(card).toHaveCount(0)
  expect(state.pageErrors).toEqual([])
})

test('on a phone the top bar keeps the logo and the balance apart', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 })
  await install(page)
  await page.goto('/student/wallet')
  const logo = page.getByRole('button', { name: 'Hocluc.com' })
  const pill = page.getByRole('button', { name: '42 Star' })
  await expect(pill).toBeVisible()
  await page.screenshot({ path: 'test-results/credits-phone-topbar.png' })
  const [a, b] = [await logo.boundingBox(), await pill.boundingBox()]
  expect(a && b && (a.x + a.width <= b.x || b.y >= a.y + a.height)).toBeTruthy()
})

test('reopening an order that is already paid does not play the arrival again', async ({ page }) => {
  const state = await install(page)
  state.paid = true
  await page.goto(`/orders/${ORDER}/payment`)
  await expect(page.getByRole('heading', { name: 'Thanh toán thành công' })).toBeVisible()
  await page.getByRole('button', { name: 'Về ví Star' }).click()
  await expect(page).toHaveURL(/\/student\/wallet$/)
  await expect(page.getByRole('button', { name: '42 Star' })).toBeVisible()
  await expect(page.getByText('+120 Star')).toHaveCount(0)
  expect(state.pageErrors).toEqual([])
})

test('the AI tutor sends a photo and shows the worked solution', async ({ page }) => {
  const state = await install(page)
  await page.goto('/student/tutor')
  await expect(page.getByRole('heading', { name: 'Gia sư AI' })).toBeVisible()
  await page.locator('input[type=file]').setInputFiles({ name: 'bai.png', mimeType: 'image/png', buffer: PNG })
  await expect(page.getByAltText('Ảnh bài tập đã chọn')).toBeVisible()
  await page.getByRole('button', { name: 'Gửi ảnh' }).click()
  await expect(page.getByText('Đáp số')).toBeVisible({ timeout: 10_000 })
  await expect(page.locator('.katex').first()).toBeVisible()
  expect(state.solvePolls).toBeGreaterThan(0)
  await page.screenshot({ path: 'test-results/credits-tutor.png', fullPage: true })
  expect(state.pageErrors).toEqual([])
})

test('the dashboard shows the streak and buys a freeze with stars', async ({ page }) => {
  const state = await install(page)
  await page.goto('/student/dashboard')
  await expect(page.getByRole('heading', { name: 'Chuỗi học tập' })).toBeVisible()
  await expect(page.getByText('Chuỗi học tập 5 ngày')).toBeVisible()
  await expect(page.getByText('Dài nhất 9 ngày')).toBeVisible()
  await expect(page.getByLabel('1 lượt đóng băng')).toBeVisible()
  await page.screenshot({ path: 'test-results/credits-dashboard.png', fullPage: true })

  await page.getByRole('button', { name: 'Mua đóng băng chuỗi' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Mua', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Đã đủ lượt đóng băng' })).toBeDisabled()
  await expect(page.getByRole('button', { name: '32 Star' })).toBeVisible()
  expect(state.freezeBought).toBe(1)
  expect(state.pageErrors).toEqual([])
})

test('the learning profile manages the shared streak and freeze balance on desktop and mobile', async ({ page }, testInfo) => {
  const state = await install(page)
  await page.goto('/student/learning-profile')
  const streak = page.getByRole('region', { name: 'Chuỗi học tập', exact: true })
  await expect(streak.getByText('5 ngày', { exact: true })).toBeVisible()
  await expect(streak.getByText('Dài nhất 9 ngày')).toBeVisible()
  await expect(streak.getByLabel('7 ngày gần nhất').locator('li')).toHaveCount(7)
  await page.screenshot({ path: testInfo.outputPath('profile-streak-desktop.png'), fullPage: true })
  await streak.getByRole('button', { name: 'Mua đóng băng chuỗi' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Mua', exact: true }).click()
  await expect(streak.getByRole('button', { name: 'Đã đủ lượt đóng băng' })).toBeDisabled()
  await expect(page.getByRole('button', { name: '32 Star' })).toBeVisible()
  expect(state.freezeBought).toBe(1)
  await page.getByRole('tab', { name: 'Học tập', exact: true }).click()
  await page.getByRole('tab', { name: 'Tổng quan', exact: true }).click()
  await expect(streak).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(streak).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('profile-streak-mobile.png'), fullPage: true })
  expect(state.pageErrors).toEqual([])
})

test('Student account groups profile, wallet and orders and preserves sections on reload and back', async ({ page }, testInfo) => {
  const state = await install(page)
  await page.goto('/student/profile')
  const sidebar = page.getByRole('navigation', { name: 'Điều hướng học sinh' })
  await expect(sidebar.getByRole('button', { name: 'Tài khoản', exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(sidebar.getByRole('button', { name: 'Ví Star', exact: true })).toHaveCount(0)
  await expect(sidebar.getByRole('button', { name: 'Đơn hàng', exact: true })).toHaveCount(0)
  const account = page.getByRole('navigation', { name: 'Cài đặt tài khoản' })
  await account.getByRole('button', { name: 'Ví Star', exact: true }).click()
  await expect(page).toHaveURL('/student/profile?section=wallet')
  await expect(page.getByText('12 Star thưởng · 30 Star đã mua')).toBeVisible()
  await page.reload()
  await expect(account.getByRole('button', { name: 'Ví Star', exact: true })).toHaveAttribute('aria-current', 'page')
  await account.getByRole('button', { name: 'Đơn hàng', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Đơn hàng của tôi' })).toBeVisible()
  await page.getByRole('button', { name: /#HL20261105100000/ }).click()
  await expect(page).toHaveURL(`/orders/${ORDER}`)
  await page.getByRole('button', { name: /Đơn hàng của tôi/ }).click()
  await expect(page).toHaveURL('/student/profile?section=orders')
  await account.getByRole('button', { name: 'Đổi mật khẩu', exact: true }).click()
  await expect(page).toHaveURL('/student/profile?section=security')
  await page.reload()
  await expect(account.getByRole('button', { name: 'Đổi mật khẩu', exact: true })).toHaveAttribute('aria-current', 'page')
  await page.goBack()
  await expect(account.getByRole('button', { name: 'Đơn hàng', exact: true })).toHaveAttribute('aria-current', 'page')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('button', { name: /#HL20261105100000/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('account-orders-mobile.png'), fullPage: true })
  expect(state.pageErrors).toEqual([])
})

test('legacy Student wallet and public order-list URLs remain accessible', async ({ page }) => {
  const state = await install(page)
  await page.goto('/student/wallet')
  await expect(page.getByRole('heading', { name: 'Ví Star', exact: true })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Cài đặt tài khoản' }).getByRole('button', { name: 'Ví Star', exact: true })).toHaveAttribute('aria-current', 'page')
  await page.goto('/orders', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Đơn hàng của tôi' })).toBeVisible()
  expect(state.pageErrors).toEqual([])
})

test('Student account orders recover from errors and display an empty list', async ({ page }) => {
  const state = await install(page)
  state.ordersFailures = 2 // React StrictMode mounts the resource twice in development.
  await page.goto('/student/profile?section=orders')
  await expect(page.getByRole('alert')).toContainText('Không tải được đơn hàng kiểm thử')
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect(page.getByRole('button', { name: /#HL20261105100000/ })).toBeVisible()
  state.ordersEmpty = true
  await page.reload()
  await expect(page.getByText('Bạn chưa có đơn hàng nào', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Khám phá khóa học', exact: true }).click()
  await expect(page).toHaveURL('/courses')
  expect(state.pageErrors).toEqual([])
})

test('an administrator switches a pack on and corrects a learner balance with a reason', async ({ page }) => {
  const state = await install(page, 'ADMINISTRATOR')
  await page.goto('/admin/credits')
  // Star is a tab of the payments page, which keeps the payments heading.
  await expect(page.getByRole('heading', { name: 'Thanh toán', exact: true })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Star', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByText('Đã tắt')).toBeVisible()
  await page.getByRole('row', { name: /Gói 50/ }).getByRole('button', { name: 'Sửa' }).click()
  const packDialog = page.getByRole('dialog', { name: 'Sửa gói' })
  await packDialog.getByLabel('Giá (VNĐ)').fill('59000')
  await packDialog.getByLabel('Đang bán').check()
  await packDialog.getByRole('button', { name: 'Lưu' }).click()
  await expect(packDialog).toBeHidden()
  expect(state.adminWrites[0]).toMatchObject({ method: 'PUT', body: { price: 59000, active: true, credits: 50 } })

  await page.getByRole('tab', { name: 'Số dư học viên' }).click()
  const an = page.getByRole('row', { name: /Nguyễn An.*an@example.invalid/ })
  const binh = page.getByRole('row', { name: /Lê Bình.*binh@example.invalid/ })
  await expect(an).toBeVisible()
  await expect(binh).toBeVisible()
  await page.getByRole('searchbox', { name: 'Tìm học viên theo tên hoặc email' }).fill('an@example.invalid')
  await expect(binh).toHaveCount(0)
  await expect(an).toBeVisible()
  await an.click()
  await expect(page.getByText('Mua gói · Gói 50').or(page.getByText('Mua gói'))).toBeVisible()
  await page.screenshot({ path: 'test-results/credits-admin.png', fullPage: true })
  await page.getByRole('button', { name: 'Điều chỉnh số dư' }).click()
  const adjust = page.getByRole('dialog', { name: 'Điều chỉnh số dư' })
  await adjust.getByLabel('Số Star').fill('5')
  await adjust.getByLabel('Lý do').fill('Bù lỗi hệ thống')
  await adjust.getByRole('button', { name: 'Lưu' }).click()
  await expect(adjust).toBeHidden()
  expect(state.adminWrites[1]).toMatchObject({ method: 'POST', body: { amount: 5, bucket: 'BONUS', reason: 'Bù lỗi hệ thống' } })
  await page.getByRole('button', { name: 'Quay lại danh sách học viên' }).click()
  await expect(an).toBeVisible()
  await expect(binh).toHaveCount(0)
  expect(state.pageErrors).toEqual([])
})

test('an administrator sets up a reward campaign and changes the streak rules', async ({ page }) => {
  const state = await install(page, 'ADMINISTRATOR')
  await page.goto('/admin/credits')
  await page.getByRole('tab', { name: 'Sự kiện thưởng' }).click()
  const first = page.getByRole('row', { name: /Mua khóa đầu tiên/ })
  await expect(first.getByText('Đang chạy')).toBeVisible()
  await expect(first.getByText('+50 Star')).toBeVisible()
  await expect(first.getByText('Chỉ lần mua đầu tiên · dùng 90 ngày')).toBeVisible()
  await page.screenshot({ path: 'test-results/credits-rewards.png', fullPage: true })

  await first.getByRole('switch', { name: 'Tắt Mua khóa đầu tiên' }).click()
  await expect(first.getByText('Đã tắt')).toBeVisible()
  expect(state.adminWrites[0]).toMatchObject({ method: 'PATCH', body: { active: false } })

  await page.getByRole('button', { name: 'Thêm chương trình' }).click()
  const dialog = page.getByRole('dialog', { name: 'Thêm chương trình thưởng' })
  await dialog.getByLabel('Tên chương trình').fill('Mua gói tặng thêm')
  await dialog.getByRole('button', { name: /Sự kiện/ }).click()
  await page.getByRole('option', { name: 'Mua gói Star', exact: true }).click()
  await dialog.getByRole('button', { name: /Cách tính/ }).click()
  await page.getByRole('option', { name: 'Phần trăm Star của gói', exact: true }).click()
  await dialog.getByLabel('Tặng thêm (% Star của gói)').fill('20')
  await dialog.getByRole('button', { name: /Mỗi học viên nhận/ }).click()
  await page.getByRole('option', { name: 'Mỗi đơn hàng', exact: true }).click()
  await dialog.getByLabel('Đơn tối thiểu (VNĐ)').fill('50000')
  await page.screenshot({ path: 'test-results/credits-reward-dialog.png', fullPage: true })
  await dialog.getByRole('button', { name: 'Lưu' }).click()
  await expect(dialog).toBeHidden()
  expect(state.adminWrites[1]).toMatchObject({
    method: 'POST',
    body: { name: 'Mua gói tặng thêm', trigger: 'CREDIT_PACK_PURCHASED', calculation: 'PERCENT_OF_PACK', amount: 20,
      perVnd: null, firstPurchaseOnly: false, oncePerStudent: false, minOrderAmount: 50000, validDays: 90, active: true },
  })

  await page.getByRole('tab', { name: 'Chuỗi học' }).click()
  await expect(page.getByText('Đang giữ chuỗi')).toBeVisible()
  await expect(page.getByText('124', { exact: true })).toBeVisible()
  await expect(page.getByText('1–6 ngày')).toBeVisible()
  await page.screenshot({ path: 'test-results/credits-streak.png', fullPage: true })
  await page.getByLabel('Thưởng mỗi ngày học').fill('2')
  await page.getByRole('button', { name: 'Thêm mốc' }).click()
  await page.getByLabel('Đạt chuỗi (ngày)').last().fill('100')
  await page.getByLabel('Thưởng (Star)').last().fill('50')
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(page.getByText('Đã lưu quy tắc chuỗi.')).toBeVisible()
  expect(state.adminWrites[2]).toMatchObject({
    method: 'PUT',
    body: { dailyReward: 2, bonusTtlDays: 90, milestones: { 7: 5, 30: 20, 100: 50 } },
  })
  expect(state.pageErrors).toEqual([])
})

test('a manager runs reward campaigns but only reads the streak rules and cannot run the one-time grant', async ({ page }) => {
  await install(page, 'MANAGER')
  await page.goto('/console/manager/credits')
  await page.getByRole('tab', { name: 'Sự kiện thưởng' }).click()
  await expect(page.getByRole('button', { name: 'Thêm chương trình' })).toBeVisible()
  await page.getByRole('tab', { name: 'Chuỗi học' }).click()
  await expect(page.getByLabel('Thưởng mỗi ngày học')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Thêm mốc' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Lưu', exact: true })).toHaveCount(0)
  await page.getByRole('tab', { name: 'Số dư học viên' }).click()
  await expect(page.getByRole('row', { name: /Nguyễn An/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Tặng Star cho người đang có quyền hỏi mentor/ })).toHaveCount(0)
})
