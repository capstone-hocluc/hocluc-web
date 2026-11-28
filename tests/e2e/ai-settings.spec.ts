import { expect, test } from '@playwright/test'
import { installQuizFixture } from './quiz-permissions-fixture'

test('administrator loads, switches, tests and saves provider settings', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  let active = 'openai'
  let shouldFail = false
  let saved: Record<string, unknown> | null = null
  let jevSaved: Record<string, unknown> | null = null
  let composeSaved: Record<string, unknown> | null = null
  let modelsAsked: Record<string, unknown> | null = null
  let modelsMissing = true
  await page.route('**/api/v1/admin/ai-settings**', async (route) => {
    const request = route.request(),
      url = new URL(request.url())
    const selected = url.searchParams.get('provider') ?? active
    const response = (data: unknown) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, status: 200, data }),
      })
    if (url.pathname.endsWith('/compose')) {
      if (request.method() === 'PUT')
        composeSaved = request.postDataJSON() as Record<string, unknown>
      return response({
        source: 'database',
        values: composeSaved ?? {
          reuseRatio: 0.2,
          maxCellsPerCall: 30,
          minHardShare: 0.2,
          maxRepairAttempts: 1,
          maxAnswerRewrites: 1,
          consecutiveFailureLimit: 3,
          similarityThreshold: 0.7,
          parallelism: 3,
          maxTokensPerJob: 3000000,
          mathSandboxUrl: '',
        },
      })
    }
    if (url.pathname.endsWith('/status')) {
      const none = { calls: 0, failures: 0, inputTokens: 0, outputTokens: 0 }
      const used = { calls: 1200, failures: 3, inputTokens: 450000, outputTokens: 80000 }
      return response(
        ['anthropic', 'openai', 'gemini', 'bedrock', 'cloudflare', 'compatible'].map(
          (provider) => ({
            provider,
            inUse: provider === active,
            configured: provider === active || provider === 'openai' || provider === 'gemini',
            health: provider === 'openai' ? 'OK' : provider === 'gemini' ? 'ERROR' : 'UNKNOWN',
            lastSuccessAt: provider === 'openai' ? '2026-11-28T03:00:00Z' : null,
            lastFailureAt: provider === 'gemini' ? '2026-11-28T04:00:00Z' : null,
            lastError: provider === 'gemini' ? 'Gemini HTTP 429' : null,
            today: provider === 'openai' ? { ...used, calls: 40 } : none,
            week: provider === 'openai' ? used : none,
            month: provider === 'openai' ? used : none,
            models:
              provider === 'openai'
                ? [
                    {
                      model: 'saved-model',
                      calls: 1200,
                      failures: 3,
                      inputTokens: 450000,
                      outputTokens: 80000,
                    },
                  ]
                : [],
          })
        )
      )
    }
    if (url.pathname.endsWith('/models')) {
      if (modelsMissing) {
        modelsMissing = false
        return route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, status: 404, message: 'Resource not found.' }),
        })
      }
      modelsAsked = request.postDataJSON() as Record<string, unknown>
      return response([
        { id: 'fake-model', name: 'Fake Model', vision: false },
        { id: 'fake-reader', name: 'fake-reader', vision: true },
      ])
    }
    if (url.pathname.endsWith('/jev/test'))
      return response({ ok: true, model: 'jev-test', latencyMs: 18 })
    if (url.pathname.endsWith('/jev')) {
      if (request.method() === 'PUT') jevSaved = request.postDataJSON() as Record<string, unknown>
      return response({
        baseUrl: 'https://example.invalid',
        model: 'jev-test',
        maskedApiKey: '••••9999',
        secretSavingAvailable: true,
        source: 'database',
      })
    }
    if (url.pathname.endsWith('/test'))
      return response(
        shouldFail
          ? { ok: false, model: 'fake-model', error: 'Không thể kết nối.' }
          : { ok: true, model: 'fake-model', latencyMs: 42 }
      )
    if (request.method() === 'PUT') {
      saved = request.postDataJSON() as Record<string, unknown>
      active = String(saved.provider)
      return response({
        ...saved,
        provider: active,
        source: 'database',
        secretSavingAvailable: true,
        secrets: { apiKey: '••••5678' },
      })
    }
    return response({
      provider: active,
      selectedProvider: selected,
      source: 'database',
      secretSavingAvailable: true,
      model: selected === 'openai' ? 'saved-model' : '',
      secrets: selected === 'openai' ? { apiKey: '••••1234' } : {},
    })
  })
  await page.goto('/console/admin/ai-settings')
  await expect(page.getByRole('heading', { name: 'Cấu hình AI' })).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Dùng OpenAI', exact: true })).toBeChecked()
  await expect(
    page.getByRole('switch', { name: 'Dùng Google Gemini', exact: true })
  ).not.toBeChecked()
  await expect(page.getByLabel('Khóa API', { exact: true })).toHaveCount(0)
  const rows = page.getByRole('row')
  await expect(rows.nth(1)).toContainText('OpenAI')
  await expect(rows.nth(1)).toContainText('Đang hoạt động')
  await expect(rows.nth(1)).toContainText('Tốt')
  await expect(rows.nth(1)).toContainText('1.200 · 3 lỗi')
  await expect(rows.nth(2)).toContainText('Google Gemini')
  await expect(rows.nth(2)).toContainText('Đã cấu hình')
  await expect(rows.nth(2)).toContainText('Lỗi')
  await expect(rows.nth(2)).toContainText('Gemini HTTP 429')
  await expect(rows.nth(3)).toContainText('Chưa cấu hình')
  await page.getByRole('button', { name: 'OpenAI', exact: true }).click()
  const panel = page.getByRole('region', { name: 'OpenAI' })
  await expect(panel.getByText('40 lượt')).toBeVisible()
  await expect(panel.getByRole('cell', { name: 'saved-model' })).toBeVisible()
  await expect(page.getByLabel('Khóa API', { exact: true })).toHaveAttribute(
    'placeholder',
    'Đã lưu ••••1234'
  )
  await expect(page.getByRole('button', { name: 'Lưu', exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Cloudflare Workers AI/ }).click()
  await expect(page.getByLabel('Khóa API', { exact: true })).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Lưu và bật' })).toBeVisible()
  await expect(
    page.getByText('Chưa bật "Model hỗ trợ ảnh" nên không đọc được đề PDF.')
  ).toBeVisible()
  await page.getByLabel('Account ID').fill('fake-account')
  await page.getByLabel('Khóa API', { exact: true }).fill('fake-token-5678')
  await page.getByRole('button', { name: 'Lấy danh sách model' }).click()
  await expect(
    page.getByText(/^Máy chủ chưa hỗ trợ lấy danh sách model\. Bạn vẫn có thể tự nhập/)
  ).toBeVisible()
  await expect(page.getByLabel('Model', { exact: true })).toBeEditable()
  await page.getByRole('button', { name: 'Lấy danh sách model' }).click()
  await expect(page.getByText('2 model', { exact: true })).toBeVisible()
  expect(modelsAsked).toMatchObject({
    provider: 'cloudflare',
    accountId: 'fake-account',
    apiKey: 'fake-token-5678',
  })
  await page.getByRole('button', { name: 'Model', exact: true }).click()
  await page.getByRole('option', { name: 'fake-reader' }).click()
  await expect(page.getByRole('checkbox')).toBeChecked()
  await expect(page.getByText('nên không đọc được đề PDF.')).toHaveCount(0)
  await page.getByRole('button', { name: 'Model', exact: true }).click()
  await page.getByRole('option', { name: 'Fake Model · fake-model' }).click()
  await expect(page.getByRole('button', { name: 'Model', exact: true })).toHaveText(
    'Fake Model · fake-model'
  )
  await expect(
    page.getByText('Model này không đọc được ảnh nên không đọc được đề PDF.')
  ).toBeVisible()
  await expect(page.getByRole('checkbox')).not.toBeChecked()
  await page.getByRole('button', { name: 'Model kiểm tra lại đề (tùy chọn)' }).click()
  await page.getByPlaceholder('Tìm model hoặc nhập tên').fill('typed-review')
  await page.getByRole('option', { name: 'Dùng "typed-review"' }).click()
  await expect(
    page.getByRole('button', { name: 'Model kiểm tra lại đề (tùy chọn)', exact: true })
  ).toHaveText('typed-review')
  await page.getByRole('button', { name: 'Kiểm tra kết nối', exact: true }).click()
  const connected = page.getByRole('button', { name: 'Đã kết nối · 42 ms', exact: true })
  await expect(connected).toBeVisible()
  await page.getByRole('region', { name: 'Cloudflare Workers AI' })
  await expect(page.getByText('Kết nối thành công')).toHaveCount(0)
  shouldFail = true
  await connected.click()
  await expect(page.getByText('Không thể kết nối.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Kiểm tra kết nối', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Lưu và bật' }).click()
  await expect(page.getByText('Đã lưu và đang dùng nhà cung cấp này.')).toBeVisible()
  expect(saved).toMatchObject({
    provider: 'cloudflare',
    accountId: 'fake-account',
    apiKey: 'fake-token-5678',
    model: 'fake-model',
    reviewModel: 'typed-review',
    vision: false,
  })
  await expect(
    page.getByRole('switch', { name: 'Dùng Cloudflare Workers AI', exact: true })
  ).toBeChecked()
  await expect(page.getByRole('switch', { name: 'Dùng OpenAI', exact: true })).not.toBeChecked()
  await expect(page.getByLabel('Khóa API', { exact: true })).toHaveValue('')

  await page.getByRole('switch', { name: 'Dùng Cloudflare Workers AI', exact: true }).click()
  await page.getByRole('button', { name: 'Tắt AI' }).click()
  await expect(page.getByText('Đã tắt AI của hệ thống.')).toBeVisible()
  expect(saved).toEqual({ provider: 'none' })
  await expect(
    page.getByRole('switch', { name: 'Dùng Cloudflare Workers AI', exact: true })
  ).not.toBeChecked()

  await page.getByRole('switch', { name: 'Dùng OpenAI', exact: true }).click()
  await expect(page.getByText('Đã bật nhà cung cấp này.')).toBeVisible()
  expect(saved).toMatchObject({ provider: 'openai', model: 'saved-model', apiKey: '' })
  await expect(page.getByRole('switch', { name: 'Dùng OpenAI', exact: true })).toBeChecked()

  await page.getByRole('switch', { name: 'Dùng Google Gemini', exact: true }).click()
  await expect(page.getByText('Nhập thông tin kết nối rồi bấm "Lưu và bật".')).toBeVisible()
  await expect(page.getByLabel('Model', { exact: true })).toHaveValue('')
  await expect(page.getByText('2 model', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('switch', { name: 'Dùng OpenAI', exact: true })).toBeChecked()
  await expect(page.getByLabel('Số phần chạy song song')).toBeHidden()
  await expect(page.getByRole('button', { name: 'TypeSafe Jev' })).toBeHidden()
  await page.getByRole('tab', { name: 'Gán nhãn' }).click()
  await expect(page.getByLabel('Khóa API Jev')).toHaveAttribute('placeholder', 'Đã lưu ••••9999')
  // A saved value reads gray until it is edited.
  await expect(page.getByLabel('Model Jev')).toHaveClass(/text-text-tertiary/)
  await page.getByRole('button', { name: 'Kiểm tra kết nối Jev' }).click()
  await expect(page.getByRole('button', { name: 'Đã kết nối Jev · 18 ms' })).toBeVisible()
  await page.getByRole('button', { name: 'Lưu Jev' }).click()
  await expect(page.getByText('Đã lưu cấu hình gán nhãn.')).toBeVisible()
  await page.getByRole('tab', { name: 'Soạn đề' }).click()
  await expect(page.getByLabel('Số phần chạy song song')).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Dùng OpenAI', exact: true })).toBeHidden()
  await expect(page.getByRole('cell', { name: '1 – 20', exact: true })).toBeVisible()
  await expect(page.getByLabel('Số phần chạy song song')).toHaveClass(/text-text-tertiary/)
  await page.getByLabel('Số phần chạy song song').fill('5')
  await expect(page.getByLabel('Số phần chạy song song')).not.toHaveClass(/text-text-tertiary/)
  await page.getByRole('button', { name: 'Lưu thông số' }).click()
  await expect(page.getByText('Đã lưu thông số soạn đề.')).toBeVisible()
  expect(composeSaved).toMatchObject({ parallelism: 5 })
  expect(jevSaved).toMatchObject({
    baseUrl: 'https://example.invalid',
    model: 'jev-test',
    apiKey: '',
  })
})

test('staff cannot open the page or see its menu entry', async ({ page }) => {
  const fixture = await installQuizFixture(page, 'STAFF')
  await page.goto('/console/staff/ai-settings')
  await expect(page.getByRole('heading', { name: '403 · Không có quyền truy cập' })).toBeVisible()
  await expect(page.locator('aside nav').getByRole('button', { name: 'Cấu hình AI' })).toHaveCount(
    0
  )
  expect(
    fixture.requests.filter((entry) => entry.path.startsWith('/api/v1/admin/ai-settings'))
  ).toHaveLength(0)
})
