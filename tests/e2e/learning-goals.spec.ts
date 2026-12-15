import { expect, test, type Page } from '@playwright/test'
import { installQuizFixture } from './quiz-permissions-fixture'
import type { GoalEntry } from '../../src/services/learningGoalService'

const A = 'a0000000-0000-4000-8000-000000000001'
const B = 'a0000000-0000-4000-8000-000000000002'
const MA = 'b0000000-0000-4000-8000-000000000001'
const universities: GoalEntry[] = [{ id: A, code: 'QSB', name: 'Đại học Bách khoa', active: true }, { id: B, code: 'QST', name: 'Đại học Khoa học Tự nhiên', active: true }]

async function catalog(page: Page) {
  const rows: Record<string, GoalEntry[]> = { universities: universities.map(item => ({ ...item })), majors: [{ id: MA, code: '7480201', name: 'Công nghệ thông tin', active: true, universityId: A, universityName: universities[0].name }] }
  const calls: { method: string; search: string; body: unknown }[] = []
  let imports = 0
  await page.route('**/api/v1/**/learning-goals/**', async route => {
    const url = new URL(route.request().url())
    const path = url.pathname.split('/')
    const kind = path.includes('universities') ? 'universities' : 'majors'
    const method = route.request().method()
    const ok = (data: unknown) => route.fulfill({ json: { success: true, status: 200, data } })
    if (url.pathname.endsWith('/template.xlsx')) return route.fulfill({ contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', body: Buffer.from('PK') })
    if (url.pathname.endsWith('/import')) {
      imports++
      return ok({ universitiesCreated: imports === 1 ? 0 : 1, majorsCreated: 0, skipped: 0, errors: imports === 1 ? [{ sheet: 'Majors', row: 3, column: 'universityCode', message: 'Mã trường chưa tồn tại' }] : [] })
    }
    const body = method === 'POST' || method === 'PUT' ? route.request().postDataJSON() : undefined
    calls.push({ method, search: url.search, body })
    if (method === 'POST') { const entry = { ...body, id: 'created-' + kind }; rows[kind].push(entry); return ok(entry) }
    if (method === 'PUT') { const index = rows[kind].findIndex(item => item.id === path.at(-1)); rows[kind][index] = { ...rows[kind][index], ...body }; return ok(rows[kind][index]) }
    if (method === 'DELETE') { rows[kind].find(item => item.id === path.at(-1))!.active = false; return ok(null) }
    let result = rows[kind].filter(item => !url.searchParams.get('universityId') || item.universityId === url.searchParams.get('universityId'))
    const search = url.searchParams.get('search')?.toLowerCase()
    if (search) result = result.filter(item => `${item.name} ${item.code}`.toLowerCase().includes(search))
    if (url.pathname.includes('/admin/')) return ok({ content: result, pageNumber: 0, totalElements: result.length, totalPages: 1, last: true })
    return ok(result.filter(item => item.active))
  })
  // The non-admin path has one fewer segment.
  await page.route('**/api/v1/learning-goals/**', async route => {
    const url = new URL(route.request().url())
    const kind = url.pathname.endsWith('universities') ? 'universities' : 'majors'
    return route.fulfill({ json: { success: true, data: rows[kind].filter(item => item.active && (!url.searchParams.get('universityId') || item.universityId === url.searchParams.get('universityId'))) } })
  })
  return { rows, calls, imports: () => imports }
}

test('admin creates, searches, edits and hides universities and manages a university major', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  const state = await catalog(page)
  await page.goto('/console/admin/learning-goals')
  await page.getByRole('button', { name: 'Thêm trường', exact: true }).click()
  let dialog = page.getByRole('dialog', { name: 'Thêm trường', exact: true })
  await dialog.getByRole('textbox', { name: 'Mã trường', exact: true }).fill('QSC')
  await dialog.getByRole('textbox', { name: 'Tên trường', exact: true }).fill('Trường thử nghiệm')
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(dialog).toBeHidden()
  await page.getByRole('searchbox', { name: 'Tìm mã hoặc tên trường…' }).fill('QSC')
  await expect(page.getByRole('table')).toContainText('Trường thử nghiệm')
  await expect.poll(() => state.calls.some(call => call.search.includes('search=QSC'))).toBe(true)
  await page.getByRole('button', { name: 'Sửa Trường thử nghiệm', exact: true }).click()
  dialog = page.getByRole('dialog', { name: 'Sửa trường', exact: true })
  await dialog.getByRole('textbox', { name: 'Tên trường', exact: true }).fill('Trường đã sửa')
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(dialog).toBeHidden()
  await page.getByRole('button', { name: 'Xóa Trường đã sửa', exact: true }).click()
  await page.getByRole('dialog', { name: 'Xóa trường?', exact: true }).getByRole('button', { name: 'Xóa', exact: true }).click()
  await expect(page.getByRole('table')).toContainText('Đã ẩn')
  await page.getByRole('tab', { name: 'Ngành học', exact: true }).click()
  await page.getByRole('button', { name: 'Thêm ngành', exact: true }).click()
  dialog = page.getByRole('dialog', { name: 'Thêm ngành', exact: true })
  await dialog.getByRole('button', { name: 'Trường của ngành', exact: true }).click()
  await dialog.getByRole('option', { name: 'QSB · Đại học Bách khoa', exact: true }).click()
  await dialog.getByRole('textbox', { name: 'Mã ngành', exact: true }).fill('7510101')
  await dialog.getByRole('textbox', { name: 'Tên ngành', exact: true }).fill('Kỹ thuật xây dựng')
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(dialog).toBeHidden()
  expect(state.calls.filter(call => call.method === 'POST').at(-1)?.body).toMatchObject({ universityId: A, code: '7510101', name: 'Kỹ thuật xây dựng' })
  await expect(page.getByRole('table')).toContainText('Kỹ thuật xây dựng')
  await page.screenshot({ path: 'test-results/learning-goals-admin.png', fullPage: true })
})

test('Excel template downloads and invalid rows are shown before retrying a corrected file', async ({ page }) => {
  await installQuizFixture(page, 'ADMINISTRATOR')
  const state = await catalog(page)
  await page.goto('/console/admin/learning-goals')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Tải file mẫu', exact: true }).click()
  expect((await download).suggestedFilename()).toBe('mau-truong-nganh-dgnl.xlsx')
  await page.getByRole('button', { name: 'Nhập Excel', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Nhập trường và ngành từ Excel', exact: true })
  await dialog.getByLabel('File Excel trường và ngành', { exact: true }).setInputFiles({ name: 'danh-muc.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('PK') })
  await dialog.getByRole('button', { name: 'Nhập file', exact: true }).click()
  await expect(dialog.getByRole('table')).toContainText('Mã trường chưa tồn tại')
  await expect(dialog.getByRole('alert')).toContainText('Chưa lưu dữ liệu')
  await dialog.getByRole('button', { name: 'Nhập file', exact: true }).click()
  await expect(dialog.getByRole('status')).toContainText('Đã thêm 1 trường')
  expect(state.imports()).toBe(2)
})

test('student can search goals and a new university clears the incompatible major before saving', async ({ page }) => {
  await installQuizFixture(page, 'STUDENT')
  await catalog(page)
  const writes: Record<string, unknown>[] = []
  const student = { id: 'profile', onboardingState: 'COMPLETED', targetUniversity: 'Trường đã lưu trước đây', targetMajor: 'Ngành cũ', subjectAssessments: [] }
  await page.route('**/api/v1/users/profiles', route => route.fulfill({ json: { success: true, data: { id: 'student', role: 'STUDENT', firstName: 'Học', lastName: 'Viên', onboardingState: 'COMPLETED', studentProfile: student } } }))
  await page.route('**/api/v1/users/student-profiles', route => { const body = route.request().postDataJSON(); writes.push(body); return route.fulfill({ json: { success: true, data: { ...student, ...body } } }) })
  await page.goto('/student/learning-profile')
  await page.getByRole('button', { name: 'Chỉnh sửa mục tiêu', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: 'Trường đại học mục tiêu', exact: true })).toContainText('Trường đã lưu trước đây')
  await dialog.getByRole('button', { name: 'Trường đại học mục tiêu', exact: true }).click()
  await page.getByRole('searchbox').fill('Bách khoa')
  await page.getByRole('option', { name: 'Đại học Bách khoa', exact: true }).click()
  await dialog.getByRole('button', { name: 'Ngành học mục tiêu', exact: true }).click()
  await page.getByRole('option', { name: 'Công nghệ thông tin', exact: true }).click()
  await dialog.getByRole('button', { name: 'Trường đại học mục tiêu', exact: true }).click()
  await page.getByRole('option', { name: 'Đại học Bách khoa', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Ngành học mục tiêu', exact: true })).toContainText('Công nghệ thông tin')
  await dialog.getByRole('button', { name: 'Trường đại học mục tiêu', exact: true }).click()
  await page.getByRole('option', { name: 'Đại học Khoa học Tự nhiên', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Ngành học mục tiêu', exact: true })).toContainText('Chưa xác định')
  await dialog.getByRole('button', { name: 'Lưu và đóng', exact: true }).click()
  await expect(dialog).toBeHidden()
  expect(writes[0]).toMatchObject({ targetUniversityId: B, targetUniversity: universities[1].name, targetMajorId: null, targetMajor: '' })
})

test('manager cannot access administrative learning goal catalog', async ({ page }) => {
  await installQuizFixture(page, 'MANAGER')
  await page.goto('/console/manager/learning-goals')
  await expect(page.getByRole('heading', { name: '403 · Không có quyền truy cập', exact: true })).toBeVisible()
})

test('editing another profile field preserves catalog goals when the catalog is unavailable', async ({ page }) => {
  await installQuizFixture(page, 'STUDENT')
  const writes: Record<string, unknown>[] = []
  const student = { id: 'profile', onboardingState: 'COMPLETED', targetUniversityId: A, targetMajorId: MA,
    targetUniversity: universities[0].name, targetMajor: 'Công nghệ thông tin', subjectAssessments: [] }
  await page.route('**/api/v1/users/profiles', route => route.fulfill({ json: { success: true, data: { id: 'student', role: 'STUDENT', firstName: 'Học', lastName: 'Viên', onboardingState: 'COMPLETED', studentProfile: student } } }))
  await page.route('**/api/v1/users/student-profiles', route => { const body = route.request().postDataJSON(); writes.push(body); return route.fulfill({ json: { success: true, data: { ...student, ...body } } }) })
  await page.route('**/api/v1/learning-goals/**', route => route.fulfill({ status: 503, json: { success: false, message: 'Không thể tải danh mục' } }))
  await page.goto('/student/learning-profile')
  await page.getByRole('button', { name: 'Chỉnh sửa mục tiêu', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('alert')).toContainText('Mục tiêu đã lưu vẫn được giữ')
  await expect(dialog.getByRole('button', { name: 'Trường đại học mục tiêu', exact: true })).toContainText(universities[0].name)
  await dialog.getByRole('spinbutton', { name: 'Điểm mục tiêu', exact: true }).fill('950')
  await dialog.getByRole('button', { name: 'Lưu và đóng', exact: true }).click()
  await expect(dialog).toBeHidden()
  expect(writes[0].targetScore).toBe(950)
  for (const key of ['targetUniversityId', 'targetMajorId', 'targetUniversity', 'targetMajor']) expect(writes[0]).not.toHaveProperty(key)
})
