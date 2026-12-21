import { expect, test, type Page } from '@playwright/test'
import { installQuizFixture, QUIZ_IDS } from './quiz-permissions-fixture'

// The console menu is declared once in src/lib/console-nav.ts. This spec pins the
// menu each role gets (groups and order), and the router's answer for pages that
// were deleted from that menu or are still marked `soon`.

type MenuRole = 'MANAGER' | 'STAFF' | 'TEACHER' | 'MENTOR' | 'ADMINISTRATOR'

interface SidebarGroup {
  /** Empty for the group that sits on top without a heading. */
  label: string
  items: string[]
}

const AREA: Record<MenuRole, string> = {
  MANAGER: 'manager',
  STAFF: 'staff',
  TEACHER: 'teacher',
  MENTOR: 'mentor',
  ADMINISTRATOR: 'admin',
}

// Most used first: the overview, then training (courses, tests, the question bank), learners and payments, daily
// operations, and the system last.
const EXPECTED_MENU: Record<MenuRole, SidebarGroup[]> = {
  MANAGER: [
    { label: '', items: ['Tổng quan'] },
    { label: 'Đào tạo', items: ['Khóa học', 'Bài kiểm tra', 'Ngân hàng câu hỏi'] },
    { label: 'Học viên & thanh toán', items: ['Học viên', 'Thanh toán', 'Doanh thu'] },
    { label: 'Vận hành', items: ['Lịch dạy', 'KPI giảng viên', 'Giám sát hỗ trợ'] },
    { label: 'Hệ thống', items: ['Nhân sự & phân quyền', 'Giấy tờ giáo viên'] },
  ],
  STAFF: [
    { label: '', items: ['Tổng quan'] },
    { label: 'Đào tạo', items: ['Khóa học', 'Bài kiểm tra', 'Ngân hàng câu hỏi'] },
    { label: 'Học viên & thanh toán', items: ['Học viên', 'Thanh toán'] },
    { label: 'Vận hành', items: ['Lịch dạy', 'KPI giảng viên', 'Phân công Mentor'] },
    { label: 'Hệ thống', items: ['Nhân sự & phân quyền', 'Giấy tờ giáo viên'] },
  ],
  TEACHER: [
    { label: '', items: ['Tổng quan'] },
    { label: 'Lớp học', items: ['Lịch dạy', 'Chỉ số dạy'] },
    { label: 'Đào tạo', items: ['Lớp của tôi'] },
  ],
  MENTOR: [
    { label: '', items: ['Tổng quan'] },
    { label: 'Hỗ trợ', items: ['Hỏi Mentor', 'Học viên'] },
  ],
  // The administrator owns no classes of its own; the system is last for it too.
  ADMINISTRATOR: [
    { label: '', items: ['Tổng quan'] },
    { label: 'Đào tạo', items: ['Khóa học', 'Trường và ngành', 'Bài kiểm tra', 'Ngân hàng câu hỏi'] },
    { label: 'Học viên & thanh toán', items: ['Học viên', 'Thanh toán', 'Doanh thu'] },
    { label: 'Vận hành', items: ['Lịch dạy', 'KPI giảng viên', 'Phân công Mentor'] },
    { label: 'Hệ thống', items: ['Nhân sự & phân quyền', 'Giấy tờ giáo viên'] },
    {
      label: 'Cấu hình hệ thống',
      items: ['Ngưỡng AI', 'Giá và Star', 'Cài đặt lớp trực tuyến', 'Zoom', 'Email', 'SePay', 'Cấu hình AI'],
    },
  ],
}

// Entries removed from the menu: their screens are gone and no URL should expose them.
const DELETED_PAGES = ['Báo cáo', 'Cấu hình nghiệp vụ', 'Lời giải ngân hàng']
// Entries kept with `soon: true`, hidden while the `unfinishedPages` flag is off.
const UNFINISHED_PAGES = ['Nhật ký hoạt động', 'Duyệt lời giải AI']
// Pages reached through another page's tabs or heading, never listed as their own menu entries.
const TAB_ONLY_PAGES = [
  'Môn học',
  'Đợt thi',
  'Đánh giá đầu vào',
  'Bài thi thử',
  'Bài làm học viên',
  'Khung đề thi',
  'Điểm danh',
  'Ghi danh',
  'Star',
  'Tuần dạy',
  'Ca chuẩn',
  'Chỉ tiêu',
]
const ALSO_HIDDEN: Partial<Record<MenuRole, string[]>> = {
  TEACHER: ['Trợ lý AI', 'Bài kiểm tra', 'Bài thi thử', 'Bài làm học viên', 'Duyệt lời giải AI'],
}

/** The expanded sidebar's groups, in the order the DOM renders them; a group without a heading has label ''. */
async function readSidebar(page: Page) {
  const nav = page.locator('aside nav')
  await expect(nav.locator('div[id^="nav-group-"]').first()).toBeVisible()
  return nav.evaluate((element) => Array.from(element.children).flatMap((group) => {
    const panel = group.querySelector(':scope > div[id^="nav-group-"]')
    if (!panel) return []
    const heading = group.querySelector(':scope > button[aria-controls]')
    const items = Array.from(panel.querySelectorAll(':scope > button')).map((button) => button.textContent?.trim() ?? '')
    return [{ label: heading?.textContent?.trim() ?? '', hidden: panel.hasAttribute('hidden'), items }]
  }))
}

for (const role of Object.keys(EXPECTED_MENU) as MenuRole[]) {
  test(`${role}: the sidebar lists the role's pages under the new groups, in order`, async ({ page }) => {
    await installQuizFixture(page, role)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`/console/${AREA[role]}/dashboard`)

    const nav = page.locator('aside nav')
    await expect(nav.locator('button[aria-controls^="nav-group-"]')).toHaveCount(
      EXPECTED_MENU[role].filter((group) => group.label).length
    )
    const groups = await readSidebar(page)
    expect(groups.map((group) => ({ label: group.label, items: group.items }))).toEqual(EXPECTED_MENU[role])
    expect(groups.filter((group) => group.hidden).map((group) => group.label)).toEqual([])
    for (const item of EXPECTED_MENU[role].flatMap((group) => group.items)) {
      await expect(nav.getByRole('button', { name: item, exact: true })).toBeVisible()
    }

    for (const title of [...DELETED_PAGES, ...UNFINISHED_PAGES, ...TAB_ONLY_PAGES, ...(ALSO_HIDDEN[role] ?? [])]) {
      await expect(nav.getByRole('button', { name: title, exact: true })).toHaveCount(0)
    }
  })
}

test('a page deleted from the menu opens the 404 screen in place', async ({ page }) => {
  await installQuizFixture(page, 'STAFF')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/console/staff/reports')

  await expect(page.getByRole('heading', { name: 'Không tìm thấy trang', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: '404 · Không tìm thấy trang', exact: true })).toBeVisible()
  expect(new URL(page.url()).pathname).toBe('/console/staff/reports')
})

test('Removed teacher course, quiz and assignment URLs show the console 404', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'TEACHER')
  await page.setViewportSize({ width: 1440, height: 900 })

  for (const removedPath of [
    '/teacher/my-courses',
    '/teacher/mock-exams',
    `/teacher/my-courses/${QUIZ_IDS.course}/quiz`,
    `/teacher/my-courses/${QUIZ_IDS.course}/quiz/new`,
    `/teacher/my-courses/${QUIZ_IDS.course}/assignments`,
  ]) {
    await page.goto(removedPath)
    await expect(page).toHaveURL(`/console${removedPath}`)
    await expect(page.getByRole('heading', { name: 'Không tìm thấy trang', exact: true })).toBeVisible()
  }

  expect(state.requests.filter((r) => r.path.startsWith('/api/v1/teacher/quizzes') || r.path.includes('/ai/'))).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('TEACHER: attempt, AI and solution-queue URLs land on teacher home without 403 or fetches', async ({ page }) => {
  test.setTimeout(60_000)
  const state = await installQuizFixture(page, 'TEACHER')
  await page.setViewportSize({ width: 1440, height: 900 })

  for (const otherRolePath of [
    '/console/teacher/attempts',
    '/console/teacher/ai-assistant',
    '/console/teacher/solution-queue',
  ]) {
    await page.goto(otherRolePath)
    await expect(page).toHaveURL(/\/console\/teacher\/dashboard$/)
    await expect(page.getByRole('heading', { name: '403 · Không có quyền truy cập' })).toHaveCount(0)
  }

  expect(state.requests.filter((r) => r.path.startsWith('/api/v1/teacher/quizzes') || r.path.includes('/ai/'))).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('Unknown staff student and batch detail URLs show the console 404', async ({ page }) => {
  await installQuizFixture(page, 'STAFF')
  for (const path of ['/staff/students/missing', '/staff/batches/missing']) {
    await page.goto(path)
    await expect(page).toHaveURL(`/console${path}`)
    await expect(page.getByRole('heading', { name: 'Không tìm thấy trang', exact: true })).toBeVisible()
  }
})

for (const [role, pageKey, title] of [
  ['ADMINISTRATOR', 'audit-log', 'Nhật ký hoạt động'],
] as const) {
  test(`${role}: unfinished ${pageKey} stays out of the menu but opens "Đang phát triển"`, async ({ page }) => {
    await installQuizFixture(page, role)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`/console/${AREA[role]}/${pageKey}`)

    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Đang phát triển', exact: true })).toBeVisible()
    await expect(page.getByText('Màn hình này đã có trong kế hoạch nhưng chưa được xây dựng.', { exact: true })).toBeVisible()
    const groups = await readSidebar(page)
    expect(groups.flatMap((group) => group.items)).not.toContain(title)
  })
}
