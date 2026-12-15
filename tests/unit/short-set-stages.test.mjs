import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let vite, stages
before(async () => {
  vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, watch: null, ws: false } })
  stages = await vite.ssrLoadModule('/src/hooks/ai-run-stages.ts')
})
after(async () => { await vite?.close() })

const stage = (data) => ({ type: 'stage', data })

test('a short set drops the bank survey and shows its plan as the question patterns it got', () => {
  let run = stages.initialStages('compose', false, 0)
  assert.deepEqual(run.map((step) => step.id), ['explore', 'plan', 'write'])

  run = stages.stepStages(run, stage({ stage: 'plan', status: 'running', set: true }), 'compose', 10, 'a')
  assert.deepEqual(run.map((step) => step.id), ['plan', 'write'])
  assert.equal(run[0].title, 'Chọn dạng câu')

  run = stages.stepStages(run, stage({
    stage: 'plan', status: 'done', set: true, cells: 10, notes: [],
    patterns: [{ name: 'Đơn điệu & cực trị', count: 4 }, { name: 'Thể tích khối đa diện', count: 6 }],
  }), 'compose', 20, 'b')
  assert.equal(run[0].title, 'Chọn dạng câu')
  assert.equal(run[0].state, 'done')
  assert.equal(run[0].detail, '10 câu')
  assert.deepEqual(run[0].notes, ['Đơn điệu & cực trị · 4 câu', 'Thể tích khối đa diện · 6 câu'])
})

test('an exam keeps its survey and its matrix step', () => {
  let run = stages.initialStages('compose', false, 0)
  run = stages.stepStages(run, stage({ stage: 'explore', status: 'done', summary: 'Tóm tắt' }), 'compose', 5, 'a')
  run = stages.stepStages(run, stage({ stage: 'plan', status: 'done', cells: 40, notes: ['Ghi chú'] }), 'compose', 9, 'b')
  assert.deepEqual(run.map((step) => step.id), ['explore', 'plan', 'write'])
  assert.equal(run[1].title, 'Lập ma trận đề')
  assert.deepEqual(run[1].notes, ['Ghi chú'])
})
