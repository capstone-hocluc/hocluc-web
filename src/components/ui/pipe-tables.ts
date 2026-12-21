/** A run of plain text, or a Markdown pipe table read out of the text. */
export type TextPiece =
  | { kind: 'text'; text: string }
  | { kind: 'table'; header: string[]; body: string[][] }

const TABLE_ROW = /^\s*\|.*\|\s*$/
const TABLE_RULE = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/

/** The cells of a `| a | b |` row; a `|` inside a `$…$` formula (an absolute value) does not split a cell. */
function tableCells(row: string): string[] {
  const inner = row.trim().replace(/^\|/, '').replace(/\|$/, '')
  const cells: string[] = []
  let current = ''
  let inMath = false
  for (const char of inner) {
    if (char === '$') inMath = !inMath
    if (char === '|' && !inMath) {
      cells.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  cells.push(current.trim())
  return cells
}

/** Rows as a Markdown pipe table, the first row its header: what `pipeTablePieces` reads back as the same table. */
export function pipeTableText(rows: string[][]): string {
  const width = Math.max(1, ...rows.map((row) => row.length))
  const line = (cells: string[]) => `| ${Array.from({ length: width }, (_, column) => cells[column] ?? '').join(' | ')} |`
  const [header = [], ...body] = rows
  return [line(header), line(Array<string>(width).fill('---')), ...body.map(line)].join('\n')
}

/**
 * Text split at its Markdown pipe tables (a header row, a `|---|` rule, then rows). The text between tables keeps its
 * line breaks, without the blank lines that only separated it from a table; blank runs are left out.
 */
export function pipeTablePieces(text: string): TextPiece[] {
  const pieces: TextPiece[] = []
  let lines: string[] = []
  const flush = () => {
    const kept = lines.join('\n').replace(/^\s*\n|\n\s*$/g, '')
    if (kept.trim()) pieces.push({ kind: 'text', text: kept })
    lines = []
  }
  const rows = text.split('\n')
  for (let index = 0; index < rows.length; index++) {
    if (TABLE_ROW.test(rows[index]) && TABLE_RULE.test(rows[index + 1] ?? '')) {
      flush()
      const header = tableCells(rows[index])
      const body: string[][] = []
      index += 2
      while (index < rows.length && TABLE_ROW.test(rows[index])) body.push(tableCells(rows[index++]))
      index--
      pieces.push({ kind: 'table', header, body })
      continue
    }
    lines.push(rows[index])
  }
  flush()
  return pieces
}
