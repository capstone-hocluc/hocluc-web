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

test('only a request for the whole format makes a whole exam', () => {
  const whole = (config) => format.buildPaper(record(config), items, 'Đề').whole
  assert.equal(whole({ questionCount: 'full', subjectIds: [] }), true)
  assert.equal(whole({ questionCount: 120, subjectIds: [] }), true)
  assert.equal(whole({ questionCount: 8, subjectIds: [] }), false)
  assert.equal(whole({ questionCount: 'full', subjectIds: ['toan'] }), false)
  assert.equal(whole({ subjectIds: [] }), true)
  assert.equal(whole({ questionCount: 'full', bankSourceId: 'paper' }), false)
  assert.equal(whole(null), false)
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

test('a set of questions gets no cover', async () => {
  const paper = format.buildPaper(record({ questionCount: 8, subjectIds: [] }), items, 'Đề')
  const { editor, lines } = await sheet(paper)
  assert.equal(cover.replaceCover(editor, paper, 'write'), false)
  assert.equal(cover.replaceCover(editor, paper, 'refresh'), false)
  assert.ok(lines().every((line) => !line.startsWith('cover:')))
})
