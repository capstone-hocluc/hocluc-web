import type { ReactNode } from 'react'
import MathText from '../../ui/MathText'
import { pipeTablePieces } from '../../ui/pipe-tables'
import styles from './AttemptPaper.module.css'

interface PaperTextProps {
  text: string
  /** The paragraph class of the sheet (stem, passage). */
  className: string
  /** Leads the first paragraph ("Câu 3:"). */
  lead?: ReactNode
  /** Closes the last paragraph. */
  tail?: ReactNode
}

/** Text of the paper with its formulas set and its Markdown pipe tables drawn as tables. */
function PaperText({ text, className, lead, tail }: PaperTextProps) {
  const pieces = pipeTablePieces(text)
  // The lead and the tail always have a paragraph to sit in, even next to a table.
  if (pieces[0]?.kind !== 'text') pieces.unshift({ kind: 'text', text: '' })
  if (pieces[pieces.length - 1].kind !== 'text') pieces.push({ kind: 'text', text: '' })
  const last = pieces.length - 1
  return pieces.map((piece, index) => piece.kind === 'table' ? (
    <table key={index} className={styles.table}>
      <thead><tr>{piece.header.map((cell, column) => <th key={column}><MathText>{cell}</MathText></th>)}</tr></thead>
      <tbody>{piece.body.map((row, rowIndex) => (
        <tr key={rowIndex}>{piece.header.map((_, column) => <td key={column}><MathText>{row[column] ?? ''}</MathText></td>)}</tr>
      ))}</tbody>
    </table>
  ) : (
    <p key={index} className={className}>
      {index === 0 && lead}{piece.text && <MathText>{piece.text}</MathText>}{index === last && tail}
    </p>
  ))
}

export default PaperText
