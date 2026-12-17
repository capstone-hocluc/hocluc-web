import { expect, test, type Page } from '@playwright/test'
import { installQuizFixture } from './quiz-permissions-fixture'

const PROVIDERS = ['anthropic', 'openai', 'gemini', 'bedrock', 'cloudflare'] as const

interface AiSettingsRouteOptions {
  active?: string
  configured?: string[]
  statusUnsupported?: boolean
  modelsUnsupported?: boolean
}

const priceError = 'Giá chỉ được có tối đa 4 chữ số thập phân.'

function installAiSettingsRoutes(page: Page, options: AiSettingsRouteOptions = {}) {
  const state = {
    active: options.active ?? 'openai',
    configured: new Set(options.configured ?? ['openai', 'gemini']),
    shouldFail: false,
    modelsMissing: options.modelsUnsupported ?? false,
    statusUnsupported: options.statusUnsupported ?? false,
    saved: null as Record<string, unknown> | null,
    /** The saved OpenAI-compatible providers by key, in the order they were added. */
    compatible: new Map<string, Record<string, unknown>>(),
    removed: null as string | null,
    testAsked: null as Record<string, unknown> | null,
    jevSaved: null as Record<string, unknown> | null,
    composeSaved: null as Record<string, unknown> | null,
    modelsAsked: null as Record<string, unknown> | null,
    priceSaved: null as {
      provider: string
      model: string
      inputUsdPerMillion: number
      outputUsdPerMillion: number
    } | null,
    priceStatus: 200,
    systemGate: null as Promise<void> | null,
    composeGate: null as Promise<void> | null,
    jevGate: null as Promise<void> | null,
  }

  void page.route('**/api/v1/admin/ai-settings**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const response = (data: unknown) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, status: 200, data }),
      })
    const notFound = () =>
      route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, status: 404, message: 'Resource not found.' }),
      })

    if (url.pathname.endsWith('/compose')) {
      if (state.composeGate) await state.composeGate
      if (request.method() === 'PUT') {
        state.composeSaved = request.postDataJSON() as Record<string, unknown>
      }
      return response({
        source: 'database',
        values: state.composeSaved ?? {
          reuseRatio: 0.2,
          maxCellsPerCall: 30,
          minHardShare: 0.2,
          maxRepairAttempts: 1,
          maxAnswerRewrites: 1,
          consecutiveFailureLimit: 3,
          similarityThreshold: 0.7,
          parallelism: 3,
          perTeacher: 2,
          maxTokensPerJob: 3000000,
          mathSandboxUrl: '',
        },
      })
    }

    if (url.pathname.endsWith('/status')) {
      if (state.systemGate) await state.systemGate
      if (state.statusUnsupported) return notFound()
      const none = { calls: 0, failures: 0, inputTokens: 0, outputTokens: 0, costUsd: null }
      const used = { calls: 1200, failures: 3, inputTokens: 450000, outputTokens: 80000 }
      const addedCost = state.priceSaved
        ? (50000 * state.priceSaved.inputUsdPerMillion + 10000 * state.priceSaved.outputUsdPerMillion) /
          1000000
        : null
      return response(
        [...PROVIDERS, ...state.compatible.keys()].map((provider) => ({
          provider,
          name: (state.compatible.get(provider)?.name as string | undefined) ?? null,
          inUse: provider === state.active,
          configured: provider === state.active || state.configured.has(provider),
          health: provider === 'openai' ? 'OK' : provider === 'gemini' ? 'ERROR' : 'UNKNOWN',
          lastSuccessAt: provider === 'openai' ? '2026-11-28T03:00:00Z' : null,
          lastFailureAt: provider === 'gemini' ? '2026-11-28T04:00:00Z' : null,
          lastError: provider === 'gemini' ? 'Gemini HTTP 429' : null,
          today: provider === 'openai' ? { ...none, calls: 40 } : none,
          week:
            provider === 'openai'
              ? { calls: 1100, failures: 3, inputTokens: 400000, outputTokens: 70000, costUsd: 1.36 }
              : none,
          month:
            provider === 'openai'
              ? { ...used, costUsd: 1.36 + (addedCost ?? 0), costComplete: addedCost != null }
              : none,
          models:
            provider === 'openai'
              ? [
                  {
                    model: 'saved-model',
                    calls: 1100,
                    failures: 3,
                    inputTokens: 400000,
                    outputTokens: 70000,
                    inputUsdPerMillion: 2,
                    outputUsdPerMillion: 8,
                    costUsd: 1.36,
                  },
                  {
                    model: 'unpriced-model',
                    calls: 99,
                    failures: 0,
                    inputTokens: 50000,
                    outputTokens: 10000,
                    inputUsdPerMillion: state.priceSaved?.inputUsdPerMillion ?? null,
                    outputUsdPerMillion: state.priceSaved?.outputUsdPerMillion ?? null,
                    costUsd: addedCost,
                  },
                  { ...none, model: '', calls: 1, costUsd: undefined },
                ]
              : [],
        }))
      )
    }

    if (url.pathname.endsWith('/prices') && request.method() === 'PUT') {
      if (state.priceStatus === 404) return notFound()
      if (state.priceStatus === 400) {
        return route.fulfill({
          status: 400,
          json: { success: false, status: 400, message: priceError },
        })
      }
      state.priceSaved = request.postDataJSON() as NonNullable<typeof state.priceSaved>
      return response({ ...state.priceSaved, updatedAt: '2026-11-28T04:00:00Z' })
    }

    if (url.pathname.endsWith('/models')) {
      if (state.modelsMissing) {
        if (!options.modelsUnsupported) state.modelsMissing = false
        return notFound()
      }
      state.modelsAsked = request.postDataJSON() as Record<string, unknown>
      return response([
        { id: 'fake-model', name: 'Fake Model', vision: false },
        { id: 'fake-reader', name: 'fake-reader', vision: true },
      ])
    }

    if (url.pathname.endsWith('/jev/test')) {
      return response({ ok: true, model: 'jev-test', latencyMs: 18, error: null })
    }

    if (url.pathname.endsWith('/jev')) {
      if (state.jevGate) await state.jevGate
      if (request.method() === 'PUT') {
        state.jevSaved = request.postDataJSON() as Record<string, unknown>
      }
      return response({
        baseUrl: 'https://example.invalid',
        model: 'jev-test',
        maskedApiKey: '••••9999',
        secretSavingAvailable: true,
        source: 'database',
      })
    }

    if (url.pathname.endsWith('/test')) {
      state.testAsked = request.postDataJSON() as Record<string, unknown>
      return response(
        state.shouldFail
          ? { ok: false, model: 'fake-model', latencyMs: 12, error: 'Không thể kết nối.' }
          : { ok: true, model: 'fake-model', latencyMs: 42, error: null }
      )
    }

    if (state.systemGate) await state.systemGate

    if (request.method() === 'DELETE') {
      state.removed = decodeURIComponent(url.pathname.split('/').pop() ?? '')
      state.compatible.delete(state.removed)
      state.configured.delete(state.removed)
      return response(null)
    }

    if (request.method() === 'PUT') {
      state.saved = request.postDataJSON() as Record<string, unknown>
      state.active = String(state.saved.provider)
      if (state.active !== 'none') state.configured.add(state.active)
      if (state.active.startsWith('compatible')) state.compatible.set(state.active, state.saved)
      return response({
        name: (state.saved.name as string | undefined) ?? null,
        provider: state.active,
        selectedProvider: state.active,
        source: 'database',
        secretSavingAvailable: true,
        model: (state.saved.model as string | undefined) ?? null,
        reviewModel: (state.saved.reviewModel as string | undefined) ?? null,
        secondReviewModel: (state.saved.secondReviewModel as string | undefined) ?? null,
        photoPreviewModel: (state.saved.photoPreviewModel as string | undefined) ?? null,
        baseUrl: (state.saved.baseUrl as string | undefined) ?? null,
        region: (state.saved.region as string | undefined) ?? null,
        accountId: (state.saved.accountId as string | undefined) ?? null,
        organization: (state.saved.organization as string | undefined) ?? null,
        project: (state.saved.project as string | undefined) ?? null,
        vision: Boolean(state.saved.vision),
        secrets: state.active === 'none' ? {} : { apiKey: '••••5678' },
      })
    }

    const requested = url.searchParams.get('provider')
    // Mirrors AiSettingsService.get(): when no DB row exists, selectedProvider is null.
    if (state.active === 'none' && !requested && state.configured.size === 0) {
      return response({
        provider: 'none',
        selectedProvider: null,
        source: 'environment',
        secretSavingAvailable: true,
        model: null,
        reviewModel: null,
        secondReviewModel: null,
        photoPreviewModel: null,
        baseUrl: null,
        region: null,
        accountId: null,
        organization: null,
        project: null,
        vision: false,
        secrets: {},
      })
    }

    const selected = requested ?? state.active
    const compatible = state.compatible.get(selected)
    if (compatible) {
      return response({
        provider: state.active,
        selectedProvider: selected,
        source: 'database',
        secretSavingAvailable: true,
        name: compatible.name,
        model: compatible.model,
        reviewModel: null,
        secondReviewModel: null,
        photoPreviewModel: compatible.photoPreviewModel,
        baseUrl: compatible.baseUrl,
        region: null,
        accountId: null,
        organization: null,
        project: null,
        vision: Boolean(compatible.vision),
        secrets: {},
      })
    }
    const hasSavedOpenAi = selected === 'openai' && state.configured.has('openai')
    return response({
      provider: state.active,
      selectedProvider: selected,
      source: 'database',
      secretSavingAvailable: true,
      model: hasSavedOpenAi ? 'saved-model' : null,
      reviewModel: null,
      secondReviewModel: null,
      photoPreviewModel: hasSavedOpenAi ? 'saved-reader' : null,
      baseUrl: null,
      region: null,
      accountId: null,
      organization: null,
      project: null,
      vision: false,
      secrets: hasSavedOpenAi ? { apiKey: '••••1234' } : {},
    })
  })

  return state
}

test('administrator sets how many exams one person may compose at the same time', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  const state = installAiSettingsRoutes(page, { modelsUnsupported: false })

  await page.goto('/console/admin/ai-settings')
  await page.getByRole('tab', { name: 'Soạn đề' }).click()
  const row = page.getByRole('row').filter({ hasText: 'Số đề mỗi người soạn cùng lúc' })
  await expect(row.getByRole('cell')).toHaveText(['Số đề mỗi người soạn cùng lúc', '2', '1 – 20 · bộ câu ngắn và sửa câu không tính', ''])
  await row.getByRole('button', { name: 'Sửa Số đề mỗi người soạn cùng lúc', exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Sửa cấu hình' })
  await edit.getByRole('spinbutton', { name: 'Số đề mỗi người soạn cùng lúc' }).fill('3')
  await edit.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(page.getByText('Đã lưu thông số soạn đề.')).toBeVisible()
  await expect(row.getByRole('cell').nth(1)).toHaveText('3')
  expect(state.composeSaved).toMatchObject({ perTeacher: 3, parallelism: 3 })
})

test('administrator loads, switches, tests and saves provider settings', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  const state = installAiSettingsRoutes(page, { modelsUnsupported: false })
  state.modelsMissing = true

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
  await expect(rows.nth(1)).toContainText(/530\s*N/)
  await expect(rows.nth(2)).toContainText('Google Gemini')
  await expect(rows.nth(2)).toContainText('Đã cấu hình')
  await expect(rows.nth(2)).toContainText('Lỗi')
  await expect(rows.nth(2)).toContainText('Gemini HTTP 429')
  await expect(rows.nth(3)).toContainText('Chưa cấu hình')

  await page.getByRole('button', { name: 'OpenAI', exact: true }).click()
  const panel = page.getByRole('region', { name: 'OpenAI' })
  await expect(panel.getByText('40 lượt')).toBeVisible()
  await expect(panel.getByRole('cell', { name: 'saved-model', exact: true })).toBeVisible()
  await expect(page.getByLabel('Khóa API', { exact: true })).toHaveAttribute(
    'placeholder',
    'Đã lưu ••••1234'
  )
  await expect(page.getByLabel('Model', { exact: true })).toHaveClass(/text-text-tertiary/)
  await page.getByLabel('Model', { exact: true }).fill('edited-model')
  await expect(page.getByLabel('Model', { exact: true })).not.toHaveClass(/text-text-tertiary/)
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
  expect(state.modelsAsked).toMatchObject({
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
  expect(state.testAsked).toMatchObject({ provider: 'cloudflare', model: 'fake-model' })
  await page.getByRole('region', { name: 'Cloudflare Workers AI' })
  await expect(page.getByText('Kết nối thành công')).toHaveCount(0)

  state.shouldFail = true
  await connected.click()
  await expect(page.getByText('Không thể kết nối.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Kiểm tra kết nối', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Lưu và bật' }).click()
  await expect(page.getByText('Đã lưu và đang dùng nhà cung cấp này.')).toBeVisible()
  expect(state.saved).toMatchObject({
    provider: 'cloudflare',
    accountId: 'fake-account',
    apiKey: 'fake-token-5678',
    model: 'fake-model',
    reviewModel: 'typed-review',
    photoPreviewModel: '',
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
  expect(state.saved).toEqual({ provider: 'none' })
  await expect(
    page.getByRole('switch', { name: 'Dùng Cloudflare Workers AI', exact: true })
  ).not.toBeChecked()

  await page.getByRole('switch', { name: 'Dùng OpenAI', exact: true }).click()
  await expect(page.getByText('Đã bật nhà cung cấp này.')).toBeVisible()
  expect(state.saved).toMatchObject({
    provider: 'openai',
    model: 'saved-model',
    photoPreviewModel: 'saved-reader',
    apiKey: '',
  })
  await expect(page.getByRole('switch', { name: 'Dùng OpenAI', exact: true })).toBeChecked()

  await page.getByRole('switch', { name: 'Dùng Google Gemini', exact: true }).click()
  await expect(page.getByText('Nhập thông tin kết nối rồi bấm "Lưu và bật".')).toBeVisible()
  await expect(page.getByLabel('Model', { exact: true })).toHaveValue('')
  await expect(page.getByText('2 model', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('switch', { name: 'Dùng OpenAI', exact: true })).toBeChecked()
  await expect(page.getByLabel('Số phần chạy song song')).toBeHidden()
  await expect(page.getByRole('button', { name: 'TypeSafe Jev' })).toBeHidden()

  await page.getByRole('tab', { name: 'Thêm nhãn' }).click()
  await page.getByRole('button', { name: 'TypeSafe Jev' }).click()
  await expect(page.getByLabel('Khóa API Jev')).toHaveAttribute('placeholder', 'Đã lưu ••••9999')
  // A saved value reads gray until it is edited.
  await expect(page.getByLabel('Model Jev')).toHaveClass(/text-text-tertiary/)
  await page.getByRole('button', { name: 'Kiểm tra kết nối Jev' }).click()
  await expect(page.getByRole('button', { name: 'Đã kết nối Jev · 18 ms' })).toBeVisible()
  await page.getByRole('button', { name: 'Lưu Jev' }).click()
  await expect(page.getByText('Đã lưu cấu hình thêm nhãn.')).toBeVisible()

  await page.getByRole('tab', { name: 'Soạn đề' }).click()
  await expect(page.getByLabel('Số phần chạy song song')).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Dùng OpenAI', exact: true })).toBeHidden()
  await expect(page.getByRole('cell', { name: '1 – 20', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Sửa Số phần chạy song song' }).click()
  const edit = page.getByRole('dialog', { name: 'Sửa cấu hình' })
  const parallelism = edit.getByRole('spinbutton', { name: 'Số phần chạy song song' })
  await expect(parallelism).toHaveValue('3')
  await parallelism.fill('5')
  await edit.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(page.getByText('Đã lưu thông số soạn đề.')).toBeVisible()
  expect(state.composeSaved).toMatchObject({ parallelism: 5 })
  expect(state.jevSaved).toMatchObject({
    baseUrl: 'https://example.invalid',
    model: 'jev-test',
    apiKey: '',
  })
})

test('administrator can change and disable the saved photo preview model', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  const state = installAiSettingsRoutes(page)
  await page.goto('/console/admin/ai-settings')
  await page.getByRole('button', { name: 'OpenAI', exact: true }).click()
  const label = 'Model đọc đề ảnh (xem trước)'
  await expect(page.getByLabel(label)).toHaveValue('saved-reader')

  await page.getByRole('button', { name: 'Lấy danh sách model' }).click()
  const picker = page.getByRole('button', { name: label })
  const save = page.getByRole('button', { name: 'Lưu', exact: true })
  await picker.click()
  await page.getByRole('option', { name: 'fake-reader' }).click()
  await save.click()
  await expect(page.getByText('Đã lưu và đang dùng nhà cung cấp này.')).toBeVisible()
  expect(state.saved).toMatchObject({ provider: 'openai', photoPreviewModel: 'fake-reader' })
  await expect(picker).toContainText('fake-reader')

  await picker.click()
  await page.getByRole('option', { name: 'Không dùng' }).click()
  await save.click()
  await expect(page.getByText('Đã lưu và đang dùng nhà cung cấp này.')).toBeVisible()
  expect(state.saved).toMatchObject({ provider: 'openai', photoPreviewModel: '' })
})

test('administrator keeps several OpenAI-compatible providers side by side', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  const state = installAiSettingsRoutes(page)

  await page.goto('/console/admin/ai-settings')
  await expect(page.getByRole('switch', { name: 'Dùng OpenAI', exact: true })).toBeChecked()
  await expect(page.getByRole('switch')).toHaveCount(5)

  const add = page.getByRole('button', { name: 'Thêm OpenAI-compatible' })
  const name = page.getByLabel('Tên', { exact: true })
  const address = page.getByLabel('Địa chỉ API')
  await add.click()
  await expect(page.getByRole('region', { name: 'OpenAI-compatible mới' })).toBeVisible()
  // Nothing is stored yet, so there is nothing to delete.
  await expect(page.getByRole('button', { name: 'Xóa', exact: true })).toHaveCount(0)
  await name.fill('Router A')
  await address.fill('https://a.example.invalid/v1')
  await page.getByLabel('Model', { exact: true }).fill('model-a')
  await page.getByRole('button', { name: 'Lưu và bật' }).click()
  await expect(page.getByText('Đã lưu và đang dùng nhà cung cấp này.')).toBeVisible()
  const first = String(state.saved?.provider)
  expect(first).toMatch(/^compatible-[0-9a-f]{8}$/)
  expect(state.saved).toMatchObject({
    name: 'Router A',
    baseUrl: 'https://a.example.invalid/v1',
    model: 'model-a',
  })
  await expect(page.getByRole('switch', { name: 'Dùng Router A', exact: true })).toBeChecked()

  // A second one gets its own key and an empty form; the first one is not touched.
  await add.click()
  await expect(name).toHaveValue('')
  await expect(address).toHaveValue('')
  await name.fill('Router B')
  await address.fill('https://b.example.invalid/v1')
  await page.getByLabel('Model', { exact: true }).fill('model-b')
  await page.getByRole('button', { name: 'Lưu và bật' }).click()
  await expect(page.getByRole('switch', { name: 'Dùng Router B', exact: true })).toBeChecked()
  const second = String(state.saved?.provider)
  expect(second).toMatch(/^compatible-[0-9a-f]{8}$/)
  expect(second).not.toBe(first)
  expect(state.saved).toMatchObject({ name: 'Router B', baseUrl: 'https://b.example.invalid/v1' })
  await expect(page.getByRole('switch', { name: 'Dùng Router A', exact: true })).not.toBeChecked()
  await expect(page.getByRole('switch')).toHaveCount(7)
  // The one in use cannot be deleted.
  await expect(page.getByRole('button', { name: 'Xóa', exact: true })).toBeDisabled()

  // Turning the first one on again sends its own saved settings, name included.
  await page.getByRole('switch', { name: 'Dùng Router A', exact: true }).click()
  await expect(page.getByText('Đã bật nhà cung cấp này.')).toBeVisible()
  expect(state.saved).toMatchObject({
    provider: first,
    name: 'Router A',
    baseUrl: 'https://a.example.invalid/v1',
    model: 'model-a',
    apiKey: '',
  })

  // Router B's details are still open, and it can be deleted now that it is not in use.
  await expect(address).toHaveValue('https://b.example.invalid/v1')
  await page.getByRole('button', { name: 'Xóa', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa', exact: true }).click()
  await expect(page.getByText('Đã xóa nhà cung cấp.')).toBeVisible()
  expect(state.removed).toBe(second)
  await expect(page.getByRole('switch', { name: 'Dùng Router B', exact: true })).toHaveCount(0)
  await expect(page.getByRole('switch', { name: 'Dùng Router A', exact: true })).toBeChecked()

  // One that is being added and then cancelled leaves no row.
  await add.click()
  await expect(page.getByRole('switch')).toHaveCount(7)
  await page.getByRole('button', { name: 'Hủy', exact: true }).click()
  await expect(page.getByRole('switch')).toHaveCount(6)
  await expect(name).toHaveCount(0)
})

test('administrator sees usage costs and can price a model', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  const state = installAiSettingsRoutes(page)

  await page.goto('/console/admin/ai-settings')
  await page.getByRole('button', { name: 'OpenAI', exact: true }).click()
  const usage = page.getByRole('region', { name: 'Lượt dùng' })
  const today = usage.locator('dl > div').filter({ hasText: 'Hôm nay' })
  const week = usage.locator('dl > div').filter({ hasText: '7 ngày' })
  const month = usage.locator('dl > div').filter({ hasText: '30 ngày' })
  // A period with no priced usage shows its calls only; tokens and failures are on hover.
  await expect(today).toContainText('40 lượt')
  await expect(today.getByText('$')).toHaveCount(0)
  await expect(week).toHaveAttribute('title', /^470\sN token · 3 lỗi$/)
  await expect(week.getByText('$1,36', { exact: true })).toBeVisible()
  await expect(month.getByText('≥ $1,36', { exact: true })).toHaveAttribute(
    'title',
    'Một số model chưa có giá.'
  )

  const priced = usage.getByRole('row').filter({ hasText: 'saved-model' })
  await expect(priced.getByText('$2,00 / $8,00', { exact: true })).toBeVisible()
  await expect(priced.getByRole('cell', { name: '$1,36', exact: true })).toBeVisible()
  const unpriced = usage.getByRole('row').filter({ hasText: 'unpriced-model' })
  await expect(unpriced.getByText('Chưa có giá', { exact: true })).toBeVisible()
  await expect(unpriced.getByRole('cell', { name: '—', exact: true })).toBeVisible()
  await expect(usage.getByRole('row', { name: /Không rõ/ }).getByRole('button')).toHaveCount(0)

  const dialog = page.getByRole('dialog')
  const input = dialog.getByLabel('Giá token vào (USD / triệu token)')
  const output = dialog.getByLabel('Giá token ra (USD / triệu token)')
  await priced.getByRole('button', { name: 'Sửa giá saved-model' }).click()
  await expect(input).toHaveValue('2')
  await expect(output).toHaveValue('8')
  await dialog.getByRole('button', { name: 'Hủy', exact: true }).click()
  await expect(dialog).toBeHidden()

  await unpriced.getByRole('button', { name: 'Sửa giá unpriced-model' }).click()
  await expect(input).toHaveValue('')
  await expect(output).toHaveValue('')
  const save = dialog.getByRole('button', { name: 'Lưu', exact: true })
  await save.click()
  await expect(dialog.getByRole('alert')).toHaveText('Nhập cả hai mức giá từ 0 trở lên.')
  expect(state.priceSaved).toBeNull()
  await input.fill('0')
  await output.fill('15.25')
  await save.click()
  await expect(dialog).toBeHidden()
  expect(state.priceSaved).toEqual({
    provider: 'openai',
    model: 'unpriced-model',
    inputUsdPerMillion: 0,
    outputUsdPerMillion: 15.25,
  })
  await expect(unpriced.getByText('$0,00 / $15,25', { exact: true })).toBeVisible()
  await expect(unpriced.getByRole('cell', { name: '$0,1525', exact: true })).toBeVisible()
  await expect(month.getByText('$1,5125', { exact: true })).toBeVisible()
})

test('price dialog shows validation and unsupported errors from the server', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  const state = installAiSettingsRoutes(page)
  state.priceStatus = 400

  await page.goto('/console/admin/ai-settings')
  await page.getByRole('button', { name: 'OpenAI', exact: true }).click()
  await page.getByRole('button', { name: 'Sửa giá unpriced-model' }).click()
  const dialog = page.getByRole('dialog', { name: 'Giá model unpriced-model' })
  await dialog.getByLabel('Giá token vào (USD / triệu token)').fill('1.12345')
  await dialog.getByLabel('Giá token ra (USD / triệu token)').fill('2')
  const save = dialog.getByRole('button', { name: 'Lưu', exact: true })
  await save.click()
  await expect(dialog.getByRole('alert')).toHaveText(priceError)
  await expect(dialog.getByLabel('Giá token vào (USD / triệu token)')).toHaveValue('1.12345')

  state.priceStatus = 404
  await save.click()
  await expect(dialog.getByRole('alert')).toHaveText('Máy chủ chưa hỗ trợ lưu giá model.')
})

test('page still works and shows unsupported messages when /status and /models return 404, including null selectedProvider', async ({
  page,
}) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  const state = installAiSettingsRoutes(page, {
    active: 'none',
    configured: [],
    statusUnsupported: true,
    modelsUnsupported: true,
  })

  await page.goto('/console/admin/ai-settings')
  await expect(
    page.getByText('Máy chủ chưa hỗ trợ xem trạng thái và lượt dùng của nhà cung cấp.')
  ).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Dùng OpenAI', exact: true })).not.toBeChecked()
  await expect(page.getByText('Chưa cấu hình', { exact: true })).toHaveCount(5)

  await page.getByRole('button', { name: 'OpenAI', exact: true }).click()
  await page.getByLabel('Khóa API', { exact: true }).fill('sk-fallback-test')
  await page.getByRole('button', { name: 'Lấy danh sách model' }).click()
  await expect(
    page.getByText(/^Máy chủ chưa hỗ trợ lấy danh sách model\. Bạn vẫn có thể tự nhập/)
  ).toBeVisible()

  const modelInput = page.getByLabel('Model', { exact: true })
  await expect(modelInput).toBeEditable()
  await modelInput.fill('gpt-4.1-mini')
  await page.getByRole('button', { name: 'Lưu và bật' }).click()
  await expect(page.getByText('Đã lưu và đang dùng nhà cung cấp này.')).toBeVisible()
  expect(state.saved).toMatchObject({
    provider: 'openai',
    model: 'gpt-4.1-mini',
    apiKey: 'sk-fallback-test',
  })
  await expect(page.getByRole('switch', { name: 'Dùng OpenAI', exact: true })).toBeChecked()
})

test('all three AI settings tabs display table-shaped loading skeletons while loading', async ({
  page,
}) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  const state = installAiSettingsRoutes(page)
  let releaseSystem!: () => void
  let releaseCompose!: () => void
  let releaseJev!: () => void
  state.systemGate = new Promise<void>((resolve) => {
    releaseSystem = resolve
  })
  state.composeGate = new Promise<void>((resolve) => {
    releaseCompose = resolve
  })
  state.jevGate = new Promise<void>((resolve) => {
    releaseJev = resolve
  })

  await page.goto('/console/admin/ai-settings')
  const systemSkeleton = page.getByLabel('Đang tải cấu hình AI', { exact: true })
  await expect(systemSkeleton).toBeVisible()
  releaseSystem()
  await expect(systemSkeleton).toHaveCount(0)
  await expect(page.getByRole('switch', { name: 'Dùng OpenAI', exact: true })).toBeVisible()

  await page.getByRole('tab', { name: 'Soạn đề' }).click()
  const composeSkeleton = page.getByLabel('Đang tải thông số soạn đề', { exact: true })
  await expect(composeSkeleton).toBeVisible()
  releaseCompose()
  await expect(composeSkeleton).toHaveCount(0)
  await expect(page.getByLabel('Số phần chạy song song')).toBeVisible()

  await page.getByRole('tab', { name: 'Thêm nhãn' }).click()
  const jevSkeleton = page.getByLabel('Đang tải cấu hình thêm nhãn', { exact: true })
  await expect(jevSkeleton).toBeVisible()
  releaseJev()
  await expect(jevSkeleton).toHaveCount(0)
  await page.getByRole('button', { name: 'TypeSafe Jev' }).click()
  await expect(page.getByLabel('Model Jev')).toBeVisible()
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
