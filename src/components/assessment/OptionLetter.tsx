import styles from './paper/AttemptPaper.module.css'

interface OptionLetterProps {
  index: number
  /** Square for a question where several options may be ticked. */
  shape?: 'round' | 'square'
}

// The A, B, C... bubble of an answer on the paper; its answer row fills it when picked.
function OptionLetter({ index, shape = 'round' }: OptionLetterProps) {
  return (
    <span aria-hidden="true" className={styles.bubble} data-shape={shape}>
      {String.fromCharCode(65 + index)}
    </span>
  )
}

export default OptionLetter
