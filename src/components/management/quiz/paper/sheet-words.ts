import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { END_LINE } from '../../exam-doc/exam-lines'

/*
 * The words of a quiz as its sheet holds them, and what of the sheet the author may type in. A question stores plain
 * text: formulas as $latex$, bold as <b>…</b>, underline as <u>…</u>, line breaks. So on the sheet only a question's
 * stem (after its "Câu n. ") and its lettered options take typing, and only with those marks; the number, headings,
 * pictures, tables and passages are changed in the question's panel, where each is a field of its own.
 */

/** A question's words on the sheet. `null`: that part is not one the sheet can write back (a stem with a table). */
export interface SheetWords {
  prompt: string | null
  options: string[] | null
}

/** What typing changed in one question: its new stem (null: untouched) and the new text of each option typed in. */
export interface SheetEdit {
  prompt: string | null
  options: ReadonlyMap<number, string>
}

/** Which words of a question the sheet takes typing in. */
export interface SheetAccess {
  stem: boolean
  options: boolean
}

const PREFIX = /^Câu \d+\. /u
const MARK_TAGS = [['bold', 'b'], ['underline', 'u']] as const
const INLINE_NODES = new Set(['text', 'math', 'hardBreak'])
const KEPT_MARKS = new Set(['bold', 'underline'])

/** A textblock as the text a question stores, without its first `skip` letters (the "Câu n. " of a stem). */
export function runText(node: ProseMirrorNode, skip = 0): string {
  let out = ''
  let open: string[] = []
  const close = () => {
    for (const tag of [...open].reverse()) out += `</${tag}>`
    open = []
  }
  /** Opens the tags of this piece's marks, closing the ones before it when they differ. */
  const wear = (child: ProseMirrorNode) => {
    const tags = MARK_TAGS.filter(([mark]) => child.marks.some((item) => item.type.name === mark)).map(([, tag]) => tag)
    if (tags.join() === open.join()) return
    close()
    for (const tag of tags) out += `<${tag}>`
    open = tags
  }
  node.forEach((child) => {
    if (child.isText) {
      let text = child.text ?? ''
      if (skip > 0) {
        const cut = Math.min(skip, text.length)
        text = text.slice(cut)
        skip -= cut
        if (!text) return
      }
      wear(child)
      // A dollar sign that is a letter of the text is stored escaped, so it never opens a formula.
      out += text.replaceAll('$', '\\$')
    } else if (child.type.name === 'math') {
      close()
      const latex = String(child.attrs.latex ?? '')
      out += child.attrs.display ? `$$${latex}$$` : `$${latex}$`
    } else if (child.type.name === 'hardBreak') {
      // A break carries marks of its own: a bold word before it ends before it.
      wear(child)
      out += '\n'
    }
  })
  close()
  return out
}

interface SheetQuestion {
  id: string
  /** The stem's "Câu n. ", or null when the line no longer opens with it. */
  prefix: string | null
  stem: ProseMirrorNode
  stemIndex: number
  /** The lettered options, when the question has them as a grid. */
  grid: ProseMirrorNode | null
  gridIndex: number
  /** Nothing but the stem line, pictures and the option grid: the sheet can write the question back whole. */
  plain: boolean
}

function closesQuestion(block: ProseMirrorNode) {
  const { attrs } = block
  return block.type.name === 'heading' || Boolean(attrs.examItem || attrs.examGroup || attrs.examPart) || END_LINE.test(block.textContent)
}

function questionsOf(doc: ProseMirrorNode): SheetQuestion[] {
  const blocks: ProseMirrorNode[] = []
  doc.forEach((block) => blocks.push(block))
  const questions: SheetQuestion[] = []
  blocks.forEach((stem, stemIndex) => {
    const id = stem.attrs.examItem as string | null | undefined
    if (!id || stem.type.name !== 'paragraph') return
    let grid: ProseMirrorNode | null = null
    let gridIndex = -1
    let plain = true
    for (let index = stemIndex + 1; index < blocks.length && !closesQuestion(blocks[index]); index++) {
      const block = blocks[index]
      if (block.type.name === 'choiceGrid' && !grid) {
        grid = block
        gridIndex = index
      } else if (block.type.name !== 'image' && block.type.name !== 'chart') plain = false
    }
    questions.push({ id, prefix: PREFIX.exec(stem.textContent)?.[0] ?? null, stem, stemIndex, grid, gridIndex, plain })
  })
  return questions
}

/** Each question's words as the sheet shows them now, by question id. */
export function readSheet(doc: ProseMirrorNode): Map<string, SheetWords> {
  const words = new Map<string, SheetWords>()
  for (const question of questionsOf(doc)) {
    const writable = question.plain && question.prefix !== null
    const options: string[] = []
    if (writable && question.grid) question.grid.forEach((cell) => options.push(runText(cell)))
    words.set(question.id, {
      prompt: writable ? runText(question.stem, question.prefix?.length ?? 0) : null,
      options: writable && question.grid ? options : null,
    })
  }
  return words
}

const sameText = (one: string, other: string, loose: boolean) => (loose ? one.trim() === other.trim() : one === other)

/** Whether one question says the same words in both. `loose`: as for `sameWords`. */
export function sameQuestion(words: SheetWords, other: SheetWords, loose = false) {
  if ((other.prompt === null) !== (words.prompt === null) || (other.options === null) !== (words.options === null)) return false
  if (words.prompt !== null && other.prompt !== null && !sameText(words.prompt, other.prompt, loose)) return false
  const options = other.options
  return !words.options || !options ||
    (words.options.length === options.length && words.options.every((text, index) => sameText(text, options[index], loose)))
}

/**
 * Whether two sheets say the same words. `loose` leaves the blank ends of a text out of it: the draft drops them when
 * it is written onto a sheet (a line break typed at the end of a stem), so a sheet that still has them says the same.
 */
export function sameWords(a: Map<string, SheetWords>, b: Map<string, SheetWords>, loose = false) {
  if (a.size !== b.size) return false
  for (const [id, words] of a) {
    const other = b.get(id)
    if (!other || !sameQuestion(words, other, loose)) return false
  }
  return true
}

/** What differs between a question's words before and after a change on the sheet; null when nothing does. */
export function sheetEdit(before: SheetWords, after: SheetWords): SheetEdit | null {
  const prompt = before.prompt !== null && after.prompt !== null && before.prompt !== after.prompt ? after.prompt : null
  const options = new Map<number, string>()
  const old = before.options
  if (old && after.options && old.length === after.options.length) {
    after.options.forEach((text, index) => {
      if (text !== old[index]) options.set(index, text)
    })
  }
  return prompt !== null || options.size > 0 ? { prompt, options } : null
}

/** Whether a line the author may type in holds only what a question can store. */
function storable(node: ProseMirrorNode) {
  let fine = true
  node.forEach((child) => {
    if (!INLINE_NODES.has(child.type.name) || child.marks.some((mark) => !KEPT_MARKS.has(mark.type.name))) fine = false
  })
  return fine
}

const blockJson = new WeakMap<ProseMirrorNode, string>()

function jsonOf(block: ProseMirrorNode) {
  let json = blockJson.get(block)
  if (json === undefined) {
    json = JSON.stringify(block.toJSON())
    blockJson.set(block, json)
  }
  return json
}

/**
 * Everything on the sheet that typing must leave as it is, as one string: two sheets with the same string differ only
 * in the words of stems and options the author may type in (`access` says which those are). A stem keeps its
 * "Câu n. " and an option grid its letters, and both hold only text a question can store.
 */
export function lockedSignature(doc: ProseMirrorNode, access: (id: string) => SheetAccess): string {
  const open = new Map<number, string>()
  for (const question of questionsOf(doc)) {
    if (!question.plain || question.prefix === null) continue
    const allowed = access(question.id)
    if (allowed.stem && storable(question.stem)) {
      open.set(question.stemIndex, `stem:${question.id}:${question.prefix}:${JSON.stringify(question.stem.attrs)}`)
    }
    if (!allowed.options || !question.grid) continue
    const cells: string[] = []
    let fine = true
    question.grid.forEach((cell) => {
      cells.push(String(cell.attrs.label))
      if (!storable(cell)) fine = false
    })
    if (fine) open.set(question.gridIndex, `grid:${question.id}:${cells.join()}`)
  }
  const parts: string[] = []
  let index = 0
  doc.forEach((block) => {
    parts.push(open.get(index) ?? jsonOf(block))
    index++
  })
  return parts.join('\n')
}

/** Where a stem's own words start: the end of its "Câu n. ", or null outside a stem line. */
export function stemStart(parent: ProseMirrorNode): number | null {
  if (!parent.attrs.examItem || parent.type.name !== 'paragraph') return null
  return PREFIX.exec(parent.textContent)?.[0].length ?? null
}
