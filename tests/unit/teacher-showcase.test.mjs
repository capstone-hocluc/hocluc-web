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

test('courseHref and formatExperience format links and years cleanly', () => {
  assert.equal(helpers.courseHref('abc-123'), '/courses/abc-123')
  assert.equal(helpers.formatExperience(8), '8 năm kinh nghiệm')
  assert.equal(helpers.formatExperience(0), null)
  assert.equal(helpers.formatExperience(null), null)
  assert.equal(helpers.teacherInitials('Nguyễn Hoàng Minh'), 'NM')
  assert.equal(helpers.teacherInitials('Cô Như'), 'CN')
})

test('teacherPrimarySubject takes the first subject and falls back to the shared one', () => {
  const teacher = (subjects) => ({ id: 't', name: 'T', highlights: [], courses: [], subjects })
  assert.equal(helpers.teacherPrimarySubject(teacher(['Toán học', 'Tiếng Việt'])).key, 'toan')
  assert.equal(helpers.teacherPrimarySubject(teacher([])).key, 'chung')
})
