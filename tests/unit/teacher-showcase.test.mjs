import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let vite, helpers

before(async () => {
  vite = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, watch: null, ws: false },
  })
  helpers = await vite.ssrLoadModule('/src/components/landing-page/teacher-showcase-helpers.ts')
})

after(async () => {
  await vite?.close()
})

test('parseTeacherVariant picks 1..5 and falls back to recommended default', () => {
  assert.equal(helpers.parseTeacherVariant(''), helpers.DEFAULT_TEACHER_VARIANT)
  assert.equal(helpers.parseTeacherVariant('?gv=1'), 1)
  assert.equal(helpers.parseTeacherVariant('?gv=2'), 2)
  assert.equal(helpers.parseTeacherVariant('?gv=3'), 3)
  assert.equal(helpers.parseTeacherVariant('?gv=4'), 4)
  assert.equal(helpers.parseTeacherVariant('?gv=5'), 5)
  assert.equal(helpers.parseTeacherVariant('?gv=99'), helpers.DEFAULT_TEACHER_VARIANT)
  assert.equal(helpers.parseTeacherVariant('?gv=abc'), helpers.DEFAULT_TEACHER_VARIANT)
})

test('courseHref and formatExperience format links and years cleanly', () => {
  assert.equal(helpers.courseHref('abc-123'), '/courses/abc-123')
  assert.equal(helpers.formatExperience(8), '8 năm kinh nghiệm')
  assert.equal(helpers.formatExperience(0), null)
  assert.equal(helpers.formatExperience(null), null)
  assert.equal(helpers.teacherInitials('Nguyễn Hoàng Minh'), 'NM')
  assert.equal(helpers.teacherInitials('Cô Như'), 'CN')
})

test('groupTeachersBySubject groups teachers in exam subject order without duplicating subject courses', () => {
  const sample = [
    {
      id: 't-math',
      name: 'Nguyễn Hoàng Minh',
      highlights: [],
      subjects: ['Toán học'],
      courses: [
        { id: 'c-math', title: 'Nền tảng Toán', subject: 'Toán học', courseType: 'SECTION' },
        { id: 'c-main', title: 'Lộ trình Dài hạn', subject: null, courseType: 'MAIN' },
      ],
    },
    {
      id: 't-viet',
      name: 'Lê Ngọc Ánh',
      highlights: [],
      subjects: ['Tiếng Việt'],
      courses: [
        { id: 'c-viet', title: 'Nền tảng Tiếng Việt', subject: 'Tiếng Việt', courseType: 'SECTION' },
      ],
    },
    {
      id: 't-advisor',
      name: 'Cô Như',
      highlights: [],
      subjects: ['Tổng hợp & Luyện đề'],
      courses: [
        { id: 'c-main', title: 'Lộ trình Dài hạn', subject: null, courseType: 'MAIN' },
        { id: 'c-strategy', title: 'Chiến lược thi', subject: null, courseType: 'SECTION' },
      ],
    },
  ]

  const groups = helpers.groupTeachersBySubject(sample)
  assert.deepEqual(
    groups.map((g) => g.subject.key),
    ['tieng-viet', 'toan', 'chung']
  )
  assert.deepEqual(
    groups[1].courses.map((c) => c.id),
    ['c-math', 'c-main']
  )
  assert.deepEqual(
    groups[2].courses.map((c) => c.id),
    ['c-main', 'c-strategy']
  )
})
