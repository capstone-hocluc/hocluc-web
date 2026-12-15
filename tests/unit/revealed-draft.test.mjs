import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let vite, reveal
before(async () => {
  vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, watch: null, ws: false } })
  reveal = await vite.ssrLoadModule('/src/components/management/ai-assistant/use-revealed-draft.ts')
})
after(async () => { await vite?.close() })

const view = {
  passage: 'Đoạn',
  questions: [
    { stem: 'Câu một', options: ['A1', 'B1'] },
    { stem: 'Câu hai', options: ['A2'] },
  ],
}

test('the shown words follow the writing order: passage, stem, then its options', () => {
  assert.equal(reveal.visibleLength(view), 4 + 7 + 2 + 2 + 7 + 2)
  assert.deepEqual(reveal.truncateView(view, 0), { passage: null, questions: [] })
  assert.deepEqual(reveal.truncateView(view, 6), { passage: 'Đoạn', questions: [{ stem: 'Câ', options: [] }] })
  assert.deepEqual(reveal.truncateView(view, 12), {
    passage: 'Đoạn',
    questions: [{ stem: 'Câu một', options: ['A'] }],
  })
  assert.deepEqual(reveal.truncateView(view, 1000), view)
})

test('a whole question arriving at once is shown over a couple of seconds, a short tail at a readable pace', () => {
  // 1000 characters waiting: the fastest pace, 400 a second, so 20 per 50 ms step.
  assert.equal(reveal.nextCount(0, 1000, 0.05), 20)
  // 50 characters waiting: the slowest pace, 40 a second, so 2 per step.
  assert.equal(reveal.nextCount(950, 1000, 0.05), 952)
  // Never past what arrived, and nothing to do once everything shows.
  assert.equal(reveal.nextCount(999, 1000, 0.05), 1000)
  assert.equal(reveal.nextCount(1000, 1000, 0.05), 1000)
})
