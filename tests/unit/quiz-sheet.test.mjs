import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let vite, schema, read, seed
before(async () => {
  vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, watch: null, ws: false } })
  const { getSchema } = await vite.ssrLoadModule('@tiptap/core')
  const extensions = await vite.ssrLoadModule('/src/components/management/exam-doc/editor-extensions.ts')
  schema = getSchema(extensions.examDocExtensions({ onEditFormula: () => {}, onPages: () => {}, markAnswers: true }))
  read = await vite.ssrLoadModule('/src/components/management/quiz/sheet/read-quiz-sheet.ts')
  seed = await vite.ssrLoadModule('/src/components/management/quiz/sheet/quiz-sheet-doc.ts')
})
after(async () => { await vite?.close() })

const option = (index, text, correct = false) => ({ id: `o${index}-${text}`, sequence: index, label: 'ABCD'[index], text, correct })
const question = (id, sequence, text, correct, extra = {}) => ({
  id, sequence, sectionId: 's1', groupId: null, questionText: text, questionType: 'SINGLE_CHOICE', categoryId: null, categoryName: null,
  explanation: null, imageUrl: null, sourcePage: null, marks: 1, marksFixed: false, needsReview: false, reviewNote: null, correctLabels: '',
  options: ['một', 'hai', 'ba', 'bốn'].map((value, index) => option(index, `${text} ${value}`, index === correct)),
  ...extra,
})
const quiz = (questions, more = {}) => ({
  quiz: { id: 'quiz', title: 'Đề thử', type: 'EXAM', durationMinutes: 60, status: 'DRAFT' },
  sections: [{ id: 's1', parentId: null, title: 'Phần 1', sequence: 1, categoryId: null, categoryName: null, suggestedMinutes: null,
    questionCount: questions.length, firstQuestion: 1, lastQuestion: questions.length, children: [] }],
  groups: [],
  questions,
  pages: [],
  ...more,
})

const doc = (json) => schema.nodeFromJSON(json)
const text = (value, marks) => ({ type: 'text', text: value, ...(marks ? { marks: marks.map((type) => ({ type })) } : {}) })
const line = (value, attrs) => ({ type: 'paragraph', ...(attrs ? { attrs } : {}), content: [text(value)] })
const grid = (texts, correct) => ({
  type: 'choiceGrid',
  attrs: { columns: 'auto' },
  content: texts.map((value, index) => ({ type: 'choiceCell', attrs: { label: 'ABCD'[index], examCorrect: index === correct ? true : null }, ...(value ? { content: [text(value)] } : {}) })),
})
const sheet = (...blocks) => doc({ type: 'doc', content: [{ type: 'heading', attrs: { level: 1 }, content: [text('ĐỀ')] }, ...blocks, line('--- HẾT ---')] })

test('a saved quiz written onto its first sheet reads back as it was: nothing to send but its ids', () => {
  const saved = quiz([question('q1', 1, 'Hai cộng hai?', 2), question('q2', 2, 'Ba nhân ba?', 0)])
  const result = read.readQuizSheet(doc(seed.quizSheetSeed(saved)), saved)

  assert.deepEqual(result.problems, [])
  assert.deepEqual(result.retags, [])
  assert.deepEqual(result.request.questions, [{ id: 'q1' }, { id: 'q2' }])
  assert.deepEqual(result.request.sections, [{ id: 's1', title: 'PHẦN 1', fromQuestion: 1, toQuestion: 2 }])
  // the options marked right on the sheet are the saved ones
  assert.deepEqual(result.questions.map((item) => item.options.findIndex((entry) => entry.correct)), [2, 0])
})

test('an empty quiz starts with "Câu 1." waiting for its words', () => {
  const saved = quiz([], { sections: [] })
  const result = read.readQuizSheet(doc(seed.quizSheetSeed(saved)), saved)

  assert.deepEqual(result.request.questions, [])
  assert.equal(result.problems.length, 1)
  assert.match(result.problems[0].message, /Câu 1 chưa có nội dung/)
})

test('a question typed on the sheet is new, with its options and the one marked right', () => {
  const saved = quiz([], { sections: [] })
  const result = read.readQuizSheet(sheet(line('Câu 1. Thủ đô của Việt Nam?'), grid(['Huế', 'Hà Nội', 'Đà Nẵng', 'Sài Gòn'], 1)), saved)

  assert.equal(result.retags.length, 1)
  const [only] = result.request.questions
  assert.equal(only.key, result.retags[0].value)
  assert.deepEqual(only.question, {
    questionText: 'Thủ đô của Việt Nam?',
    questionType: 'SINGLE_CHOICE',
    options: [{ text: 'Huế', correct: false }, { text: 'Hà Nội', correct: true }, { text: 'Đà Nẵng', correct: false }, { text: 'Sài Gòn', correct: false }],
  })
})

test('"A. …" lines are options too, and two marked right make it a multiple-choice question', () => {
  const saved = quiz([], { sections: [] })
  const result = read.readQuizSheet(sheet(
    line('Câu 1. Số nào là số nguyên tố?'),
    line('A. 2', { examCorrect: true }), line('B. 4'), line('C. 7', { examCorrect: true }), line('D. 9'),
  ), saved)

  const [only] = result.request.questions
  assert.equal(only.question.questionType, 'MULTIPLE_CHOICE')
  assert.deepEqual(only.question.options.map((entry) => entry.text), ['2', '4', '7', '9'])
})

test('a stem edited keeps its id; a question taken off the sheet is left out; one with no options is an essay', () => {
  const saved = quiz([question('q1', 1, 'Câu cũ', 0), question('q2', 2, 'Sẽ bị xoá', 0)])
  const result = read.readQuizSheet(sheet(
    line('Câu 1. Câu đã sửa', { examItem: 'q1' }), grid(['Câu cũ một', 'Câu cũ hai', 'Câu cũ ba', 'Câu cũ bốn'], 0),
    line('Câu 2. Viết một đoạn văn về mùa thu.'),
  ), saved)

  assert.equal(result.request.questions.length, 2)
  assert.equal(result.request.questions[0].id, 'q1')
  assert.equal(result.request.questions[0].question.questionText, 'Câu đã sửa')
  assert.equal(result.request.questions[1].question.questionType, 'LONG_ANSWER')
  assert.ok(!result.request.questions.some((entry) => entry.id === 'q2'))
})

test('an option left empty keeps a saved question as saved and a new one off the quiz', () => {
  const saved = quiz([question('q1', 1, 'Câu một', 0)])
  const result = read.readQuizSheet(sheet(
    line('Câu 1. Câu một sửa', { examItem: 'q1' }), grid(['a', '', 'c', 'd'], 0),
    line('Câu 2. Câu mới'), grid(['', '', '', ''], null),
  ), saved)

  assert.deepEqual(result.request.questions, [{ id: 'q1' }])
  assert.deepEqual(result.problems.map((problem) => problem.number), [1, 2])
})

test('a line copied with its tag becomes a new question; a line that lost its tag takes its question back', () => {
  const saved = quiz([question('q1', 1, 'Giữ nguyên', 0), question('q2', 2, 'Mất nhãn', 1)])
  const options = (stem) => grid([`${stem} một`, `${stem} hai`, `${stem} ba`, `${stem} bốn`], 0)
  const result = read.readQuizSheet(sheet(
    line('Câu 1. Giữ nguyên', { examItem: 'q1' }), options('Giữ nguyên'),
    line('Câu 2. Giữ nguyên', { examItem: 'q1' }), options('Giữ nguyên'),
    line('Câu 3. Mất nhãn'), grid(['Mất nhãn một', 'Mất nhãn hai', 'Mất nhãn ba', 'Mất nhãn bốn'], 1),
  ), saved)

  const [first, copy, back] = result.request.questions
  assert.deepEqual(first, { id: 'q1' })
  assert.ok(copy.key?.startsWith('new-'))
  assert.deepEqual(back, { id: 'q2' })
  assert.deepEqual(result.retags.map((tag) => tag.value).sort(), [copy.key, 'q2'].sort())
})

test('a passage holds the questions under it; a new part gets a key and the numbers it covers', () => {
  const saved = quiz([], { sections: [] })
  const result = read.readQuizSheet(sheet(
    { type: 'heading', attrs: { level: 2, examPart: 'new-part' }, content: [text('PHẦN ĐỌC HIỂU')] },
    line('Đọc đoạn văn sau', { examGroup: 'new-group' }),
    line('Ngày xưa có một cậu bé.'),
    line('Câu 1. Cậu bé là ai?'), grid(['a', 'b', 'c', 'd'], 0),
    line('Câu 2. Chuyện xảy ra khi nào?'), grid(['a', 'b', 'c', 'd'], 1),
  ), saved)

  assert.deepEqual(result.request.groups, [{ key: 'new-group', instruction: 'Đọc đoạn văn sau', passage: 'Ngày xưa có một cậu bé.' }])
  assert.deepEqual(result.request.questions.map((entry) => entry.group), ['new-group', 'new-group'])
  assert.deepEqual(result.request.sections, [{ title: 'PHẦN ĐỌC HIỂU', fromQuestion: 1, toQuestion: 2 }])
  assert.deepEqual(result.sectionRefs, ['new-part'])
})

test('nothing after the end line is read: the answer key is not a question', () => {
  const saved = quiz([], { sections: [] })
  const result = read.readQuizSheet(sheet(line('Câu 1. Có'), grid(['a', 'b', 'c', 'd'], 0), line('Câu 2. Sau dòng hết')), saved)
  // the second "Câu" is before HẾT in this sheet: both are read
  assert.equal(result.request.questions.length, 2)
  const ended = read.readQuizSheet(doc({ type: 'doc', content: [line('Câu 1. Có'), grid(['a', 'b', 'c', 'd'], 0), line('--- HẾT ---'), line('Câu 2. Đáp án: A')] }), saved)
  assert.equal(ended.request.questions.length, 1)
})

test('a sheet saved before the quiz changed elsewhere gets the new questions and loses the gone ones', () => {
  const saved = quiz([question('q1', 1, 'Còn', 0), question('q3', 2, 'Mới thêm', 3)])
  const stored = {
    type: 'doc',
    content: [line('Câu 1. Còn', { examItem: 'q1' }), grid(['Còn một', 'Còn hai', 'Còn ba', 'Còn bốn'], null),
      line('Câu 2. Đã xoá', { examItem: 'q2' }), grid(['x', 'y', 'z', 't'], 0), line('--- HẾT ---')],
  }
  const reconciled = seed.reconcileSheet(stored, saved)
  const items = reconciled.content.map((block) => block.attrs?.examItem).filter(Boolean)
  assert.deepEqual(items, ['q1', 'q3'])
  // q1's right option comes from the quiz
  assert.equal(reconciled.content[1].content[0].attrs.examCorrect, true)
})
