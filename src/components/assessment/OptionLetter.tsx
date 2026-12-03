import { cn } from '../../lib/cn'

interface OptionLetterProps {
  index: number
  checked: boolean
}

// The A, B, C... badge of an answer tile; filled when the option is picked.
function OptionLetter({ index, checked }: OptionLetterProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-xl border text-[15px] font-bold',
        checked ? 'border-transparent bg-primary text-white' : 'border-line bg-surface-sky text-text-body'
      )}
    >
      {String.fromCharCode(65 + index)}
    </span>
  )
}

export default OptionLetter
