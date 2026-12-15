import type { Page, Route } from '@playwright/test'

/** Install after broad API routes so a page can restore its fixture session on navigation. */
export async function signIn(page: Page, token: string | (() => string), refresh?: (route: Route) => Promise<void>) {
  await page.route('**/api/v1/auth/refresh', route => {
    if (route.request().method() !== 'POST') return route.fallback()
    if (refresh) return refresh(route)
    return route.fulfill({
      json: { success: true, data: { accessToken: typeof token === 'function' ? token() : token } },
      headers: { 'access-control-allow-origin': 'http://127.0.0.1:5192', 'access-control-allow-credentials': 'true' },
    })
  })
}
