import assert from 'node:assert/strict'
import { test } from 'node:test'
import { areaTag, describeAreaSummary, summarizeAreas } from '../../src/components/management/quiz/question-area.ts'

const choices = [
  { id: 'toan', name: 'Toán học' },
  { id: 'anh', name: 'Tiếng Anh' },
]
const question = (questionId, areaId, areaName, checked = true) => ({ questionId, areaId, areaName, source: null, checked })

test('a question with an area shows it, whatever the job is doing', () => {
  assert.deepEqual(areaTag(question('q1', 'toan', 'Toán học'), true), { kind: 'area', name: 'Toán học' })
  assert.deepEqual(areaTag(question('q1', 'toan', 'Toán học', false), true), { kind: 'area', name: 'Toán học' })
})

test('an unchecked question is being decided only while the job runs; otherwise nobody has chosen', () => {
  assert.deepEqual(areaTag(question('q1', null, null, false), true), { kind: 'checking' })
  assert.deepEqual(areaTag(undefined, true), { kind: 'checking' })
  assert.deepEqual(areaTag(question('q1', null, null, false), false), { kind: 'unknown' })
  assert.deepEqual(areaTag(undefined, false), { kind: 'unknown' })
  // the AI looked and was unsure: a person chooses, even while the job runs on other questions
  assert.deepEqual(areaTag(question('q1', null, null, true), true), { kind: 'unknown' })
})

test('the publish summary counts questions per area in the exam order, and those with none apart', () => {
  const areas = {
    choices,
    questions: [
      question('1', 'anh', 'Tiếng Anh'), question('2', 'toan', 'Toán học'), question('3', 'toan', 'Toán học'),
      question('4', null, null), question('5', null, null, false),
    ],
  }
  const summary = summarizeAreas(areas)
  assert.deepEqual(summary, { counts: [{ name: 'Toán học', count: 2 }, { name: 'Tiếng Anh', count: 1 }], unknown: 2 })
  assert.equal(describeAreaSummary(summary), 'Toán học 2 · Tiếng Anh 1 · Chưa rõ lĩnh vực 2')
})

test('a summary with every question placed has no unknown part', () => {
  const summary = summarizeAreas({ choices, questions: [question('1', 'anh', 'Tiếng Anh')] })
  assert.equal(describeAreaSummary(summary), 'Tiếng Anh 1')
})
