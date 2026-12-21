import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let vite, format, replace
before(async () => {
  vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, watch: null, ws: false } })
  format = await vite.ssrLoadModule('/src/components/management/ai-assistant/exam-format.ts')
  replace = await vite.ssrLoadModule('/src/components/management/exam-doc/replace-question.ts')
})
after(async () => { await vite?.close() })

const PASSAGE = 'Bảy diễn giả A, B, C, D, E, F, G phát biểu lần lượt.'
const record = { id: 'd', name: 'Đề', examFormat: 'VACT_2025', status: 'DRAFT', config: { questionCount: 2, subjectIds: [] } }
const failed = (id, position) => ({
  id, sectionCode: 'P3.1', groupKey: 'LR-G1', position, source: 'AI', kept: true, checkResult: null,
  question: { text: '', failed: true, options: [] },
})
const written = (id, position) => ({
  id, sectionCode: 'P3.1', groupKey: 'LR-G1', position, source: 'AI', kept: true, checkResult: null,
  question: { text: `Câu hỏi ${id}`, passage: PASSAGE, options: [{ label: 'A', text: 'a', correct: true }, { label: 'B', text: 'b' }] },
})

/** An editor as `replaceQuestionBlocks` uses it: the document's schema and state, without a page to draw on. */
async function sheet(paper) {
  const { getSchema } = await vite.ssrLoadModule('@tiptap/core')
  const { EditorState } = await vite.ssrLoadModule('@tiptap/pm/state')
  const { examDocExtensions } = await vite.ssrLoadModule('/src/components/management/exam-doc/editor-extensions.ts')
  const { draftToDoc } = await vite.ssrLoadModule('/src/components/management/exam-doc/draft-to-doc.ts')
  const schema = getSchema(examDocExtensions({ onEditFormula() {}, onPages() {} }))
  const editor = { schema, state: EditorState.create({ schema, doc: schema.nodeFromJSON(draftToDoc(paper)) }) }
  editor.view = { dispatch: (tr) => { editor.state = editor.state.apply(tr) } }
  const words = () => editor.state.doc.textBetween(0, editor.state.doc.content.size, '\n')
  return { editor, words }
}

test('a group whose questions all failed gets its passage once, when its questions are written', async () => {
  const { editor, words } = await sheet(format.buildPaper(record, [failed('q1', 1), failed('q2', 2)], 'Đề'))
  assert.ok(!words().includes(PASSAGE))

  // The second question is written first: the group takes its passage from it.
  const second = format.buildPaper(record, [failed('q1', 1), written('q2', 2)], 'Đề')
  assert.equal(second.groups.find((group) => group.id === 'LR-G1').passage, PASSAGE)
  assert.notEqual(replace.replaceQuestionBlocks(editor, second, second.questions[1]), null)
  const once = words()
  assert.equal(once.split(PASSAGE).length - 1, 1)
  assert.ok(once.indexOf(PASSAGE) < once.indexOf('Câu hỏi q2'))

  const both = format.buildPaper(record, [written('q1', 1), written('q2', 2)], 'Đề')
  replace.replaceQuestionBlocks(editor, both, both.questions[0])
  const after = words()
  assert.equal(after.split(PASSAGE).length - 1, 1, after)
  assert.ok(after.indexOf(PASSAGE) < after.indexOf('Câu hỏi q1'))
  assert.ok(after.indexOf('Câu hỏi q1') < after.indexOf('Câu hỏi q2'))
})
