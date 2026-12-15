import { useMemo } from 'react'
import { cn } from '../../lib/cn'
import MathText from '../ui/MathText'
import { splitText } from '../ui/math-split'

/** What a message with `$…$` will look like once sent; nothing for plain text. */
export default function FormulaPreview({ text, className }: { text: string; className?: string }) {
  const hasFormula = useMemo(() => splitText(text).some((piece) => 'formula' in piece), [text])
  if (!hasFormula) return null
  return (
    <div
      aria-label="Xem trước công thức"
      className={cn(
        'max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-dashed px-3 py-2 text-sm',
        className
      )}
    >
      <MathText>{text}</MathText>
    </div>
  )
}
