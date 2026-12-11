import type { Page } from '@playwright/test'
import type { ManagerLiveKpi, LiveQuota } from '../../src/services/liveQuotaService'
import type { QuotaColumn, SlotTemplate, WeekBoard } from '../../src/services/liveWeekService'
import { IDS, installCrudFixture } from './core-crud-fixture'

const weekStart = '2026-12-14'
const weekEnd = '2026-12-20'
const teacher = { teacherId: IDS.teacher, name: 'Nguyễn Thị Mai', weeklySessions: 2 }
const slots: SlotTemplate[] = [
  { id: 'slot-1', dayOfWeek: 1, startTime: '18:00:00', durationMinutes: 60 },
  { id: 'slot-2', dayOfWeek: 3, startTime: '18:00:00', durationMinutes: 60 },
  { id: 'slot-3', dayOfWeek: 6, startTime: '19:30:00', durationMinutes: 90 },
]
const quotas: LiveQuota[] = ['Đại số', 'Hình học'].map((subjectName, index) => ({
  id: `quota-${index}`,
  courseId: IDS.main,
  courseTitle: 'Toán lớp 9',
  phaseId: IDS.phase1,
  phaseName: 'Học kỳ 1',
  phaseSequence: 1,
  subjectId: `subject-${index}`,
  subjectName,
  startsOn: weekStart,
  endsOn: weekEnd,
  active: true,
  weeklyTotal: 2,
  teachers: [teacher],
  thisWeek: { scheduled: 1, qualified: 0 },
  nextWeek: { scheduled: 1 },
}))

const columns: QuotaColumn[] = quotas.map((quota, index) => ({
  quotaId: quota.id,
  courseTitle: quota.courseTitle,
  phaseName: quota.phaseName,
  subjectName: quota.subjectName,
  needed: quota.weeklyTotal,
  claimed: 1,
  teachers: [{ ...teacher, claimed: 1, avatarUrl: null }],
  cells: slots.map((slot, slotIndex) => ({
    slotId: slot.id,
    date: `2026-12-${13 + slot.dayOfWeek}`,
    startTime: slot.startTime,
    durationMinutes: slot.durationMinutes,
    ...(index === slotIndex ? { classId: `class-${index}`, teacherId: teacher.teacherId } : {}),
    mine: false,
    state: index === slotIndex ? 'TAKEN' : 'FREE',
  })),
}))

export async function installLiveWeeksUiFixture(
  page: Page,
  state: 'empty' | 'no-quotas' | 'no-slots' | 'no-weeks-with-slots' | 'open'
) {
  await installCrudFixture(page, 'ADMINISTRATOR')
  const populated = state === 'open'
  const open = populated || state === 'no-slots'
  const hasSlots = populated || state === 'no-weeks-with-slots'
  const week: WeekBoard['week'] = {
    weekStart,
    weekEnd,
    status: open ? 'OPEN' : 'PUBLISHED',
    openedAt: '2026-12-09T02:00:00Z',
    publishedAt: open ? null : '2026-12-13T13:00:00Z',
    autoPublishAt: '2026-12-13T13:00:00Z',
    priorityUntil: '2026-12-12T13:00:00Z',
    needed: populated ? 4 : 0,
    claimed: populated ? 2 : 0,
  }
  const kpi: ManagerLiveKpi = {
    from: weekStart,
    to: weekEnd,
    teachers: populated ? [{
      teacherId: teacher.teacherId,
      name: teacher.name,
      target: 4,
      scheduled: 2,
      qualified: 1,
      absent: 0,
      lateCancels: 0,
      helpfulRate: 0.95,
      feedbackCount: 20,
      pendingMakeups: 0,
    }] : [],
    nextWeek: populated ? quotas.map((quota) => ({
      quotaId: quota.id,
      courseTitle: quota.courseTitle,
      phaseName: quota.phaseName,
      subjectName: quota.subjectName,
      target: 2,
      scheduled: 1,
      missing: 1,
    })) : [],
  }

  await page.route('**/api/v1/live-weeks', (route) =>
    route.fulfill(response(state === 'empty' || state === 'no-weeks-with-slots' ? [] : [week]))
  )
  await page.route(`**/api/v1/live-weeks/${weekStart}`, (route) =>
    route.fulfill(response({
      week,
      quotas: state === 'no-slots' ? columns.map((quota) => ({ ...quota, claimed: 0, cells: [] })) : populated ? columns : [],
    } satisfies WeekBoard))
  )
  await page.route('**/api/v1/live-weeks/openable', (route) => route.fulfill(response([
    { weekStart: '2026-12-21', weekEnd: '2026-12-27', claimDeadline: '2026-12-13T17:00:00Z' },
    { weekStart: '2026-12-28', weekEnd: '2027-01-03', claimDeadline: '2026-12-20T17:00:00Z' },
  ])))
  await page.route('**/api/v1/live-slots', (route) => route.fulfill(response(hasSlots ? slots : [])))
  await page.route('**/api/v1/live-quotas**', (route) => route.fulfill(response(populated ? quotas : [])))
  await page.route('**/api/v1/live-kpi?**', (route) => route.fulfill(response(kpi)))
  await page.route('**/api/v1/live-classes/rules', (route) => route.fulfill(response({ weeklyCap: 5 })))
}

function response(data: unknown) {
  return { json: { success: true, status: 200, message: 'OK', data } }
}
