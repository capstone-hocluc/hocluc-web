import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let vite, format, cover
before(async () => {
  vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, watch: null, ws: false } })
  format = await vite.ssrLoadModule('/src/components/management/ai-assistant/exam-format.ts')
  cover = await vite.ssrLoadModule('/src/components/management/exam-doc/exam-cover.ts')
})
after(async () => { await vite?.close() })

const item = (id, sectionCode, position) => ({
  id, sectionCode, groupKey: null, position, source: 'AI', kept: true, checkResult: null,
  question: { text: `Câu ${id}`, options: [{ label: 'A', text: 'a', correct: true }] },
})
const record = (config) => ({ id: 'd', name: 'Đề', examFormat: 'VACT_2025', status: 'DRAFT', config })
const items = [item('a', 'P1.1', 1), item('b', 'P1.1', 2), item('c', 'P1.2', 1), item('d', 'P2', 1)]

test('an exam over the whole format gets a cover, a set of questions gets none', () => {
  const whole = (config, examFormat = 'VACT_2025') => format.buildPaper({ ...record(config), examFormat }, items, 'Đề').whole
  // The whole paper, said or left unsaid, and a paper cut down in proportion.
  assert.equal(whole({ questionCount: 'full', subjectIds: [] }), true)
  assert.equal(whole({ subjectIds: [] }), true)
  assert.equal(whole({ questionCount: 120, subjectIds: [] }), true)
  assert.equal(whole({ questionCount: 60, subjectIds: [] }), true)
  assert.equal(whole({ questionCount: 21 }), true)
  // A few questions are a set, however many parts they fall in.
  for (const count of [1, 8, 10, 20]) assert.equal(whole({ questionCount: count, subjectIds: [] }), false, `${count} câu`)
  // One subject is never the whole format, nor is an imitated paper of no more questions than a set.
  assert.equal(whole({ questionCount: 'full', subjectIds: ['toan'] }), false)
  assert.equal(whole({ questionCount: 60, subjectIds: ['toan'] }), false)
  assert.equal(whole({ questionCount: 'full', bankSourceId: 'paper' }), false)
  // An imitated paper with no count is as long as that paper; a count past a set makes it an exam, as for any paper.
  assert.equal(whole({ questionCount: 60, bankSourceId: 'paper' }), true)
  // A count that is not a number of questions.
  for (const count of [0, -5, '60', Number.NaN]) assert.equal(whole({ questionCount: count }), false, String(count))
  assert.equal(whole(null), false)
  // A format this screen has no part list for is judged the same way.
  assert.equal(whole({ questionCount: 60 }, 'VACT_2018'), true)
  assert.equal(whole({ questionCount: 10 }, 'VACT_2018'), false)
})
test('the cover counts the questions each part holds, a section named once above its parts', () => {
  const paper = format.buildPaper(record({ questionCount: 'full' }), items, 'Đề')
  assert.deepEqual(cover.structureRows(paper), [
    { label: 'Phần 1. Sử dụng ngôn ngữ', count: null, section: true },
    { label: '1.1. Tiếng Việt', count: 2, section: false },
    { label: '1.2. Tiếng Anh', count: 1, section: false },
    { label: 'Phần 2. Toán học', count: 1, section: true },
  ])
  const blocks = cover.coverBlocks(paper)
  assert.deepEqual(blocks.map((block) => block.type), ['table', 'paragraph', 'table'])
  assert.ok(blocks.every((block) => block.attrs.examCover === 'cover'))
  const words = JSON.stringify(blocks)
  assert.ok(words.includes('150 phút (không kể thời gian phát đề)'))
  assert.ok(words.includes('"4 câu"'))
})

/** An editor as `replaceCover` uses it: the document's schema and state, without a page to draw on. */
async function sheet(paper) {
  const { getSchema } = await vite.ssrLoadModule('@tiptap/core')
  const { EditorState } = await vite.ssrLoadModule('@tiptap/pm/state')
  const { examDocExtensions } = await vite.ssrLoadModule('/src/components/management/exam-doc/editor-extensions.ts')
  const { draftToDoc } = await vite.ssrLoadModule('/src/components/management/exam-doc/draft-to-doc.ts')
  const schema = getSchema(examDocExtensions({ onEditFormula() {}, onPages() {} }))
  const editor = { schema, state: EditorState.create({ schema, doc: schema.nodeFromJSON(draftToDoc(paper)) }) }
  editor.view = { dispatch: (tr) => { editor.state = editor.state.apply(tr) } }
  const lines = () => {
    const out = []
    editor.state.doc.forEach((node) => out.push(node.attrs.examCover ? `cover:${node.type.name}` : node.textContent.slice(0, 28)))
    return out
  }
  return { editor, lines }
}

test('a whole exam gets its cover above the first part, in place of the time line', async () => {
  const { editor, lines } = await sheet(format.buildPaper(record({ questionCount: 'full' }), items, 'Đề'))
  assert.equal(lines()[1], 'Thời gian làm bài: 150 phút')
  assert.equal(cover.replaceCover(editor, format.buildPaper(record({ questionCount: 'full' }), items, 'Đề'), 'write'), true)
  assert.deepEqual(lines().slice(0, 5), ['ĐỀ', 'cover:table', 'cover:paragraph', 'cover:table', 'PHẦN 1. SỬ DỤNG NGÔN NGỮ'])
  // Written again for the same exam, nothing changes; with a question fewer, the counts follow.
  assert.equal(cover.replaceCover(editor, format.buildPaper(record({ questionCount: 'full' }), items, 'Đề'), 'refresh'), false)
  assert.equal(cover.replaceCover(editor, format.buildPaper(record({ questionCount: 'full' }), items.slice(1), 'Đề'), 'refresh'), true)
  assert.ok(editor.state.doc.textBetween(0, editor.state.doc.content.size, ' ').includes('3 câu'))
})

test('a set of questions gets no cover and no time line', async () => {
  const paper = format.buildPaper(record({ questionCount: 8, subjectIds: [] }), items, 'Đề')
  assert.equal(paper.durationMinutes, null)
  const { editor, lines } = await sheet(paper)
  assert.equal(cover.replaceCover(editor, paper, 'write'), false)
  assert.equal(cover.replaceCover(editor, paper, 'refresh'), false)
  assert.ok(lines().every((line) => !line.startsWith('cover:') && !line.startsWith('Thời gian làm bài')))
})

const half = (list) => format.buildPaper(record({ questionCount: 60, subjectIds: [] }), list, 'Đề')
/** What the cover says: the total, then each row of the structure table as "name=count". */
function coverSays(editor) {
  const tables = []
  editor.state.doc.forEach((node) => { if (node.attrs.examCover && node.type.name === 'table') tables.push(node) })
  if (tables.length === 0) return null
  const rows = (table) => { const out = []; table.forEach((row) => out.push([row.child(0).textContent, row.child(1).textContent])); return out }
  return {
    tables: tables.length,
    total: rows(tables[0]).find(([label]) => label === 'Tổng số câu hỏi:')?.[1],
    parts: rows(tables.at(-1)).slice(1).filter(([, count]) => count !== '').map(([label, count]) => `${label}=${count}`),
  }
}
test('the cover of a 60-question exam counts up as each question is written', async () => {
  const { editor, lines } = await sheet(half(items.slice(0, 1)))
  assert.equal(cover.replaceCover(editor, half(items.slice(0, 1)), 'write'), true)
  assert.deepEqual(coverSays(editor), { tables: 2, total: '1 câu', parts: ['1.1. Tiếng Việt=1'] })
  assert.equal(cover.replaceCover(editor, half(items.slice(0, 2)), 'write'), true)
  assert.deepEqual(coverSays(editor), { tables: 2, total: '2 câu', parts: ['1.1. Tiếng Việt=2'] })
  // A question of another part adds that part's row.
  assert.equal(cover.replaceCover(editor, half(items.slice(0, 3)), 'write'), true)
  assert.deepEqual(coverSays(editor), { tables: 2, total: '3 câu', parts: ['1.1. Tiếng Việt=2', '1.2. Tiếng Anh=1'] })
  assert.equal(cover.replaceCover(editor, half(items), 'write'), true)
  assert.deepEqual(coverSays(editor), { tables: 2, total: '4 câu', parts: ['1.1. Tiếng Việt=2', '1.2. Tiếng Anh=1', 'Phần 2. Toán học=1'] })
  // Written again with nothing new (the run ended), the sheet is left alone: one cover, the time line gone once.
  assert.equal(cover.replaceCover(editor, half(items), 'write'), false)
  assert.equal(lines().filter((line) => line === 'cover:paragraph').length, 1)
  assert.ok(lines().every((line) => !line.startsWith('Thời gian làm bài')))
})

test('a set of 1 or 10 questions gets no cover at any point', async () => {
  for (const count of [1, 10]) {
    const set = (list) => format.buildPaper(record({ questionCount: count, subjectIds: [] }), list, 'Đề')
    const { editor } = await sheet(set(items.slice(0, 1)))
    for (let n = 1; n <= items.length; n++) assert.equal(cover.replaceCover(editor, set(items.slice(0, n)), 'write'), false)
    assert.equal(coverSays(editor), null)
  }
})

test('a question that could not be written still has its place, so it is counted', async () => {
  const failed = { ...item('e', 'P2', 2), question: { failed: true, failure: 'Không soạn được' } }
  const { editor } = await sheet(half(items))
  cover.replaceCover(editor, half([...items, failed]), 'write')
  assert.equal(coverSays(editor).total, '5 câu')
  assert.ok(coverSays(editor).parts.includes('Phần 2. Toán học=2'))
})

test('questions added to an exam by a small request keep its cover and raise its counts', async () => {
  const { editor } = await sheet(half(items))
  cover.replaceCover(editor, half(items), 'write')
  // "Thêm 1 câu Toán": the request is now for a set, the exam on the sheet is still the exam.
  // The exam holds more than a set (20 questions), as a 60-question exam does.
  const exam = [...items, ...Array.from({ length: 17 }, (_, at) => item(`m${at}`, 'P2', at + 2))]
  const more = format.buildPaper(record({ questionCount: 1, subjectIds: ['toan'] }), [...exam, item('e', 'P2', 20)], 'Đề')
  assert.equal(more.whole, false)
  assert.equal(cover.replaceCover(editor, more, 'write'), true)
  assert.deepEqual(coverSays(editor), { tables: 2, total: '22 câu', parts: ['1.1. Tiếng Việt=2', '1.2. Tiếng Anh=1', 'Phần 2. Toán học=19'] })
})

test('a cover the teacher took off is not brought back by a change to the exam', async () => {
  const { editor } = await sheet(half(items))
  assert.equal(cover.replaceCover(editor, half(items), 'refresh'), false)
  assert.equal(cover.replaceCover(editor, half(items.slice(1)), 'refresh'), false)
  assert.equal(coverSays(editor), null)
})

test('a deleted question lowers the counts, and a part left empty loses its row', async () => {
  const { editor } = await sheet(half(items))
  cover.replaceCover(editor, half(items), 'write')
  assert.equal(cover.replaceCover(editor, half(items.slice(0, 3)), 'refresh'), true)
  assert.deepEqual(coverSays(editor), { tables: 2, total: '3 câu', parts: ['1.1. Tiếng Việt=2', '1.2. Tiếng Anh=1'] })
})

test('the teacher\'s own words on the cover stay while the counts still hold', async () => {
  const { editor } = await sheet(half(items))
  cover.replaceCover(editor, half(items), 'write')
  // The teacher rewrites "CẤU TRÚC BÀI THI".
  let at = null
  editor.state.doc.forEach((node, pos) => { if (node.attrs.examCover && node.type.name === 'paragraph') at = { pos, node } })
  editor.view.dispatch(editor.state.tr.insertText('CẤU TRÚC ĐỀ', at.pos + 1, at.pos + at.node.nodeSize - 1))
  assert.equal(cover.replaceCover(editor, half(items), 'write'), false)
  assert.equal(cover.replaceCover(editor, half(items), 'refresh'), false)
  assert.ok(editor.state.doc.textBetween(0, editor.state.doc.content.size, ' ').includes('CẤU TRÚC ĐỀ'))
})
test('a cut-down exam is timed at the full paper\'s pace', () => {
  const minutes = (config) => format.buildPaper(record(config), items, 'Đề').durationMinutes
  assert.equal(minutes({ questionCount: 60 }), 75)
  assert.equal(minutes({ questionCount: 40 }), 50)
  assert.equal(minutes({ questionCount: 21 }), 27)
  assert.equal(minutes({ questionCount: 120 }), 150)
  assert.equal(minutes({ questionCount: 'full' }), 150)
  assert.equal(minutes({}), 150)
  assert.ok(JSON.stringify(cover.coverBlocks(half(items))).includes('75 phút (không kể thời gian phát đề)'))
})

test('a set that replaces an exam leaves no cover, whichever lands first: its question or the clearing of the sheet', async () => {
  const { clearExam } = await vite.ssrLoadModule('/src/components/management/exam-doc/exam-tags.ts')
  const set = format.buildPaper(record({ questionCount: 10, subjectIds: ['toan'] }), [item('x', 'P2', 1)], 'Đề')
  const { editor } = await sheet(half(items))
  cover.replaceCover(editor, half(items), 'write')
  // The new run's first question lands while the old exam is still on the sheet: its cover is still there.
  cover.replaceCover(editor, set, 'write')
  assert.equal(coverSays(editor).tables, 2)
  // The server took the run: the old exam leaves the sheet, its cover with it, and the question is written again.
  clearExam(editor)
  assert.equal(coverSays(editor), null)
  assert.equal(cover.replaceCover(editor, set, 'write'), false)
  assert.equal(coverSays(editor), null)
})
test('a set is headed by its subjects alone, in the order of their codes; an exam keeps the format\'s headings', () => {
  const set = format.buildPaper(record({ questionCount: 10, subjectIds: ['toan'] }), [item('a', 'P2', 1), item('b', 'P2', 2)], 'Đề')
  assert.deepEqual(set.parts.find((part) => part.id === 'P2'), {
    id: 'P2', title: 'Toán học', code: null, parentTitle: null, firstNumber: 61, targetCount: 30,
  })
  assert.equal(set.parts.find((part) => part.id === 'P1.1').title, 'Tiếng Việt')
  // "10 câu Toán", then "thêm 1 câu Tiếng Anh": the set is still headed by subject.
  const spread = format.buildPaper(record({ questionCount: 1, subjectIds: [] }), items, 'Đề')
  assert.deepEqual(spread.parts.find((part) => part.id === 'P1.2'), {
    id: 'P1.2', title: 'Tiếng Anh', code: null, parentTitle: null, firstNumber: 31, targetCount: 30,
  })
  const exam = format.buildPaper(record({ questionCount: 60, subjectIds: [] }), items, 'Đề')
  assert.equal(exam.parts.find((part) => part.id === 'P1.1').code, '1.1')
  assert.equal(exam.parts.find((part) => part.id === 'P1.1').parentTitle, 'Phần 1. Sử dụng ngôn ngữ')
  // A format this screen has no part list for orders its parts by code, whatever order the questions came in.
  const other = format.buildPaper({ ...record({ questionCount: 2 }), examFormat: 'VACT_2018' },
    [item('x', 'P2.1', 1), item('y', 'P1.2', 1), item('z', 'P10', 1)], 'Đề')
  assert.deepEqual(other.parts.map((part) => part.id).filter((id) => id.startsWith('P')), ['P1.2', 'P2.1', 'P10'])
  assert.deepEqual(other.questions.map((question) => question.id), ['y', 'x', 'z'])
})
