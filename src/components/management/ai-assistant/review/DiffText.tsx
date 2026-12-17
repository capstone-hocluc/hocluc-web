import MathText from '../../../ui/MathText'
import type { DiffPiece } from './word-diff'

/** One side of a compared text: the words the other side lacks are struck out (old side) or marked as added (new). */
export default function DiffText({ pieces, side }: { pieces: readonly DiffPiece[]; side: 'before' | 'after' }) {
  return (
    <p className="m-0 whitespace-pre-wrap break-words text-sm leading-6 text-text-primary">
      {pieces.map((piece, index) => {
        if (!piece.changed) return <MathText key={index}>{piece.text}</MathText>
        return side === 'before' ? (
          <del key={index} className="rounded-sm bg-badge-danger-bg text-badge-danger-text decoration-1">
            <MathText>{piece.text}</MathText>
          </del>
        ) : (
          <ins key={index} className="rounded-sm bg-badge-success-bg text-badge-success-text no-underline">
            <MathText>{piece.text}</MathText>
          </ins>
        )
      })}
    </p>
  )
}
