# Frontend plan — Learning Analytics screen (MA-06)

Backend: `/api/v1/admin/analytics/*` (HocLuc, uncommitted on `develop`, see
`HocLuc/plans/261028-missing-features/03-learning-analytics.md`).
Scope: **one console page** that shows what the 9 endpoints return. No new libraries, no new design
primitives, no new permission, no extra features beyond the backend.

## 1. Where it fits in the current app
| Concern | Existing piece reused |
|---|---|
| URL | `/console/{manager\|admin}/analytics` — same `/console/<area>/<page>` scheme as `lib/console-routes.ts` |
| Sidebar | one new entry in `CONSOLE_NAV` (`lib/console-nav.ts`), group `overview`, right after `dashboard` |
| Permission | existing `REPORT_READ` (already granted to MANAGER; ADMINISTRATOR has all). STAFF does not get the page in v1 |
| Page switch | new `case 'analytics'` in `components/management/ManagementDashboard.tsx` |
| HTTP | `request()` + `requireData()` from `lib/api.ts`, like `services/enrollmentAdminService.ts` |
| Loading / 403 / retry | `hooks/usePageResource.ts` |
| Layout | `PageHeading`, `Card`/`Panel`, `StatCard`, `FilterToolbar` + `FilterSelect`, `ConsoleTabs*`, `DataTable` (`@tanstack/react-table`), `ForbiddenPage` |
| Styling | Tailwind tokens already used (`bg-card-background`, `border-card-border`, `text-text-*`, `bg-badge-*`) |
| Charts | **no chart package** in `package.json` → simple bars drawn with Tailwind divs (same approach as progress bars elsewhere). No line charts. |

```
nav: Tổng quan (dashboard) · Phân tích học tập (analytics) · Báo cáo (reports, still "soon")
```

## 2. Files
| File | Type | Content |
|---|---|---|
| `src/services/analyticsService.ts` | new | Types mirroring backend DTOs + 9 functions |
| `src/components/management/analytics/LearningAnalytics.tsx` | new | Page body: filters, KPI row, tabs |
| `src/components/management/analytics/AnalyticsBars.tsx` | new | Tiny presentational bar list (label, value, max) — Tailwind only |
| `src/components/management/analytics/analyticsFormat.ts` | new | `formatVnd`, `formatPercent`, `formatChange`, date-preset helpers |
| `src/lib/console-nav.ts` | edit | add nav item |
| `src/components/management/ManagementDashboard.tsx` | edit | add `case 'analytics'` |
| `tests/e2e/analytics.spec.ts` | new | Playwright smoke test with mocked API (same pattern as existing specs) |

## 3. Service (`analyticsService.ts`)
```ts
import { request, requireData } from '../lib/api'

export type Granularity = 'DAY' | 'WEEK' | 'MONTH'
export interface AnalyticsFilter { from: string; to: string; courseId?: string; granularity?: Granularity }

export interface KpiValue { value: number; previous: number | null; changePercent: number | null }
export interface AnalyticsOverview {
  from: string; to: string
  activeStudents: KpiValue; newEnrollments: KpiValue; completedEnrollments: KpiValue; activeCourses: KpiValue
  revenue: KpiValue; paidOrders: KpiValue; sessionsHeld: KpiValue; attendanceRate: KpiValue
  averagePercentage: KpiValue; passRate: KpiValue; avgCompletion: KpiValue; generatedAt: string
}
export interface TimeSeriesPoint { bucketStart: string; series: string; value: number }
export interface CourseValue { courseId: string; courseTitle: string; value: number; count: number }
export interface CourseAttendance { courseId: string; courseTitle: string; sessions: number; present: number; late: number; absent: number; excused: number; rate: number }
export interface ScoreBucket { fromPercent: number; toPercent: number; count: number }
export interface CourseAssessment { courseId: string; courseTitle: string; gradedAttempts: number; averagePercentage: number; passRate: number; distribution: ScoreBucket[] }
export interface CourseProgress { courseId: string; courseTitle: string; notStarted: number; inProgress: number; completed: number; avgCompletion: number }
export interface AtRiskStudent { studentId: string; fullName: string; email: string; courseId: string; courseTitle: string; attendanceRate: number | null; averagePercentage: number | null; lastAccessedAt: string | null; reasons: ('LOW_ATTENDANCE' | 'LOW_SCORE' | 'INACTIVE')[] }
export interface StudentScore { studentId: string; fullName: string; gradedAttempts: number; averagePercentage: number }
export interface CourseAnalytics { courseId: string; courseTitle: string; from: string; to: string; enrollments: TimeSeriesPoint[]; attendance: CourseAttendance; assessment: CourseAssessment; progress: CourseProgress; topStudents: StudentScore[]; bottomStudents: StudentScore[] }
export interface AnalyticsPage<T> { content: T[]; pageNumber: number; pageSize: number; totalElements: number; totalPages: number; last: boolean }

const base = '/admin/analytics'
function qs(f: AnalyticsFilter, extra: Record<string, string | number> = {}) { /* URLSearchParams, skip empty */ }

export const getAnalyticsOverview     = (f: AnalyticsFilter) => get<AnalyticsOverview>(`${base}/overview?${qs(f)}`)
export const getEnrollmentTrend       = (f: AnalyticsFilter) => get<TimeSeriesPoint[]>(`${base}/enrollments?${qs(f)}`)
export const getRevenueTrend          = (f: AnalyticsFilter) => get<TimeSeriesPoint[]>(`${base}/revenues?${qs(f)}`)
export const getRevenueByCourse       = (f: AnalyticsFilter, limit = 10) => get<CourseValue[]>(`${base}/revenues/courses?${qs(f, { limit })}`)
export const getAttendanceByCourse    = (f: AnalyticsFilter) => get<CourseAttendance[]>(`${base}/attendances?${qs(f)}`)
export const getAssessmentByCourse    = (f: AnalyticsFilter) => get<CourseAssessment[]>(`${base}/assessments?${qs(f)}`)
export const getProgressByCourse      = (f: AnalyticsFilter) => get<CourseProgress[]>(`${base}/progresses?${qs(f)}`)
export const getAtRiskStudents        = (f: AnalyticsFilter, page = 0, size = 20) => get<AnalyticsPage<AtRiskStudent>>(`${base}/at-risk-students?${qs(f, { page, size })}`)
export const getCourseAnalytics       = (courseId: string, f: AnalyticsFilter) => get<CourseAnalytics>(`${base}/courses/${courseId}?${qs(f)}`)
// get<T>(p) = requireData(await request<T>(p, { auth: true }))
```
Check the backend JSON for `PageResponse.isLast` (Lombok may emit `last`) — match whatever `EnrollmentAdminPage` already uses (`last`).

## 4. Page layout (`LearningAnalytics.tsx`)
```
PageHeading  "Phân tích học tập"   subtitle "Cập nhật lúc {generatedAt}"   [Làm mới]
FilterToolbar:  [Khoảng thời gian ▾ 7 ngày | 30 ngày | Tháng này | Tháng trước | Học kỳ (from/to)]
                [Khóa học ▾ Tất cả + getMainCourses()]   [Nhóm theo ▾ Tự động | Ngày | Tuần | Tháng]
KPI row (StatCard ×8, 4 per row on desktop, 2 on mobile):
  Học viên đang học · Đăng ký mới (▲/▼ %) · Doanh thu (VND, ▲/▼ %) · Đơn đã thanh toán
  Buổi học đã diễn ra · Tỷ lệ chuyên cần · Điểm TB bài thi · Tỷ lệ đạt
ConsoleTabs:
  Tuyển sinh & doanh thu | Chuyên cần | Kết quả thi | Tiến độ | Học viên cần chú ý
```
| Tab | Endpoints | Content |
|---|---|---|
| Tuyển sinh & doanh thu | A2, A3, A4 | Two `AnalyticsBars` per bucket (NEW vs COMPLETED; REVENUE), totals under each; table "Doanh thu theo khóa" (course, revenue, orders) |
| Chuyên cần | A5 | `DataTable`: course, sessions, present, late, absent, excused, rate (bar cell) |
| Kết quả thi | A6 | `DataTable`: course, graded attempts, average %, pass %; expand row → 10-bucket `AnalyticsBars` |
| Tiến độ | A7 | `DataTable`: course, not started / in progress / completed (stacked bar cell), avg completion |
| Học viên cần chú ý | A8 | `DataTable` (name, email, course, attendance %, average %, last access, reason badges) + pager |
| Course click (any tab) | A9 | `Sheet` (existing `components/console/sheet.tsx`) with that course's numbers + top/bottom 5 students |

Behaviour
- Default filter: last 30 days (to = today, Asia/Ho_Chi_Minh), course = all, granularity = auto.
- One `usePageResource` for the KPI row; each tab loads its own data only when opened (lazy), keyed on the filter.
- Filter state in the URL query (`?from=&to=&courseId=`) so the browser back button and refresh keep it — same as other console lists.
- `Làm mới` re-runs the current requests (backend cache is 10 min; we don't add a cache-busting param).
- Empty state per tab: "Chưa có dữ liệu trong khoảng thời gian này."; 403 → `ForbiddenPage`; 400 range error → inline message under the filter.
- Numbers: VND with `Intl.NumberFormat('vi-VN')`, percentages 0–100 with 1 decimal in UI, change shown as ▲ green / ▼ red, "—" when `changePercent` is null.
- Reason badges: LOW_ATTENDANCE "Chuyên cần thấp", LOW_SCORE "Điểm thấp", INACTIVE "Không hoạt động" using existing `status.tsx` badge styles.

## 5. Steps
| # | Work | Est. |
|---|---|---|
| 1 | `analyticsService.ts` + types; quick check in browser console against local backend | 0.5 d |
| 2 | Nav entry + `case 'analytics'` + page shell with filters and KPI row | 0.5 d |
| 3 | `AnalyticsBars` + tab "Tuyển sinh & doanh thu" | 0.5 d |
| 4 | Tabs Chuyên cần, Kết quả thi, Tiến độ (DataTable columns) | 0.5 d |
| 5 | Tab Học viên cần chú ý (paging) + course drill-down sheet | 0.5 d |
| 6 | Empty/error/403 states, mobile check, dark mode check (existing theme toggle) | 0.25 d |
| 7 | Playwright spec with mocked responses (seed numbers from the backend verification doc) | 0.25 d |
Total ≈ 3 dev-days.

## 6. Verification
1. Backend running with the seed from `HocLuc/plans/261028-missing-features/03-learning-analytics-seed.sql`.
2. Log in as Manager → sidebar shows "Phân tích học tập" → open it, pick 01/10/2026–31/10/2026.
3. KPI row and every tab match the expected numbers table in `03-learning-analytics-verification.md`.
4. Change course to "TEST Course A" → all numbers narrow to that course.
5. Log in as Staff / Teacher / Mentor → item not in sidebar; typing the URL shows `ForbiddenPage`.
6. `npm run lint && npm run build` and the new Playwright spec pass.

## 7. Not in this plan
Reports/export (MA-07, the existing "Báo cáo · soon" item stays as is), Staff access to the page, teacher/mentor dashboards, real-time updates, new chart library.
