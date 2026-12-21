import type { Editor, JSONContent } from '@tiptap/core'
import type { TeacherQuizEditor, TeacherQuizQuestion } from '../../../../services/teacherQuizService'
import { draftToDoc, questionsToBlocks } from '../../exam-doc/draft-to-doc'
import { choiceGridContent } from '../../exam-doc/nodes/choice-grid'
import { END_LINE } from '../../exam-doc/exam-lines'
import { quizToPaper } from '../paper/quiz-to-paper'
import { newKey } from './read-quiz-sheet'

const CHOICE = new Set(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE'])

/** A question's options as the sheet shows them: a short or long answer shows none (its accepted answers are the key). */
function shownOptions(question: TeacherQuizQuestion) {
  return CHOICE.has(question.questionType) ? [...question.options].sort((a, b) => a.sequence - b.sequence) : []
}

/** The quiz with each question's options as the sheet shows them. */
function shownQuiz(editor: TeacherQuizEditor): TeacherQuizEditor {
  return { ...editor, questions: editor.questions.map((question) => ({ ...question, options: shownOptions(question) })) }
}

const textOf = (node: JSONContent): string =>
  node.text ?? (node.content ?? []).map(textOf).join('')

const isEndLine = (block: JSONContent) => block.type === 'paragraph' && END_LINE.test(textOf(block).trim())

/** A new question's lines: "Câu n. " (tagged with a key) and four empty options, the first marked by nobody yet. */
export function newQuestionBlocks(number: number, key = newKey()): JSONContent[] {
  return [
    // Only the number is bold: the words typed after it are not.
    { type: 'paragraph', attrs: { examItem: key }, content: [{ type: 'text', text: `Câu ${number}.`, marks: [{ type: 'bold' }] }, { type: 'text', text: ' ' }] },
    choiceGridContent([[], [], [], []]),
  ]
}

/** Marks the options of each choice grid right as `correctOf` says for the question the grid follows (by its tag). */
export function markChoices(blocks: JSONContent[], correctOf: (item: string) => readonly boolean[] | undefined): JSONContent[] {
  let current: readonly boolean[] | undefined
  return blocks.map((block) => {
    const item = block.attrs?.examItem
    if (typeof item === 'string') current = correctOf(item)
    else if (block.type === 'heading' || block.attrs?.examGroup) current = undefined
    if (block.type !== 'choiceGrid' || !current) return block
    const correct = current
    current = undefined
    return {
      ...block,
      content: (block.content ?? []).map((cell, index) => ({
        ...cell,
        attrs: { ...cell.attrs, examCorrect: correct[index] ? true : null },
      })),
    }
  })
}

/** Marks each option of the sheet right as the saved quiz says, by the question its grid follows. */
function markAnswers(blocks: JSONContent[], questions: ReadonlyMap<string, TeacherQuizQuestion>): JSONContent[] {
  return markChoices(blocks, (item) => {
    const question = questions.get(item)
    return question && shownOptions(question).map((option) => option.correct)
  })
}

/** Puts `blocks` just before the end line, or at the end of a sheet that has none. */
function beforeEnd(content: JSONContent[], blocks: JSONContent[]): JSONContent[] {
  const end = content.findIndex(isEndLine)
  return end === -1 ? [...content, ...blocks] : [...content.slice(0, end), ...blocks, ...content.slice(end)]
}

/**
 * The first sheet of a quiz never written as one: the quiz as the A4 sheet has always shown it (title, time, parts,
 * passages, questions), its right options marked. An empty quiz starts with "Câu 1." ready to be written.
 */
export function quizSheetSeed(editor: TeacherQuizEditor): JSONContent {
  const doc = draftToDoc(quizToPaper(shownQuiz(editor)))
  const content = markAnswers(doc.content ?? [], new Map(editor.questions.map((question) => [question.id, question])))
  return { ...doc, content: editor.questions.length === 0 ? beforeEnd(content, newQuestionBlocks(1)) : content }
}

function itemsOf(content: JSONContent[]): Set<string> {
  const ids = new Set<string>()
  for (const block of content) if (typeof block.attrs?.examItem === 'string') ids.add(block.attrs.examItem)
  return ids
}

/** The questions of the quiz the sheet does not show (`shown`: the ids it does), as blocks with their answers marked. */
function missingBlocks(shown: ReadonlySet<string>, editor: TeacherQuizEditor): JSONContent[] {
  const missing = new Set(editor.questions.filter((question) => !shown.has(question.id)).map((question) => question.id))
  if (missing.size === 0) return []
  const paper = quizToPaper(shownQuiz(editor))
  const blocks = questionsToBlocks(paper, paper.questions.filter((question) => missing.has(question.id)))
  return markAnswers(blocks, new Map(editor.questions.map((question) => [question.id, question])))
}

/**
 * Writes onto the open sheet the questions of the quiz it does not show yet (the assistant added them): just before the
 * end line, or before the answer key when the sheet has no end line. The caret stays, Ctrl+Z does not take them back
 * out, and nothing else on the sheet changes. Returns whether it wrote any.
 */
export function insertMissingQuestions(editor: Editor, quiz: TeacherQuizEditor): boolean {
  const { doc } = editor.state
  const shown = new Set<string>()
  let end: number | null = null
  let key: number | null = null
  doc.forEach((node, pos) => {
    if (typeof node.attrs.examItem === 'string') shown.add(node.attrs.examItem)
    if (end === null && node.type.name === 'paragraph' && END_LINE.test(node.textContent.trim())) end = pos
    if (key === null && node.attrs.examKey) key = pos
  })
  const blocks = missingBlocks(shown, quiz)
  if (blocks.length === 0) return false
  const tr = editor.state.tr.insert(end ?? key ?? doc.content.size, blocks.map((block) => editor.schema.nodeFromJSON(block)))
  editor.view.dispatch(tr.setMeta('addToHistory', false))
  return true
}

/**
 * The saved sheet made to agree with the quiz, which other screens may have changed since (an import, the answer key,
 * a copy): a question the quiz no longer has loses its tag (its words stay, and are saved as a new question if they
 * still read as one), a question the sheet lacks is written before the end line, and options are marked right as the
 * quiz says.
 */
export function reconcileSheet(content: JSONContent, editor: TeacherQuizEditor): JSONContent {
  const questions = new Map(editor.questions.map((question) => [question.id, question]))
  const groups = new Set(editor.groups.map((group) => group.id))
  const blocks = (content.content ?? []).map((block) => {
    const item = block.attrs?.examItem
    const group = block.attrs?.examGroup
    const loose = (typeof item === 'string' && !item.startsWith('new-') && !questions.has(item)) ||
      (typeof group === 'string' && !group.startsWith('new-') && !groups.has(group))
    if (!loose) return block
    const attrs = { ...block.attrs }
    if (typeof item === 'string' && !questions.has(item)) attrs.examItem = null
    if (typeof group === 'string' && !groups.has(group)) attrs.examGroup = null
    return { ...block, attrs }
  })
  const missing = missingBlocks(itemsOf(blocks), editor)
  return { ...content, content: markAnswers(missing.length > 0 ? beforeEnd(blocks, missing) : blocks, questions) }
}
