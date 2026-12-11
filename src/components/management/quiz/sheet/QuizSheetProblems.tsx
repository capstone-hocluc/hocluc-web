import type { Editor } from '@tiptap/react'
import { AlertTriangle } from '../../../console/icons'
import { scrollToPos } from '../../exam-doc/doc-outline'
import type { SaveState } from '../../exam-doc/exam-doc-context'
import type { SheetProblem } from './read-quiz-sheet'

/**
 * Under the sheet: the questions not saved as they read now (each a link to its line), and why a save failed.
 * Says nothing while all is well.
 */
export default function QuizSheetProblems({ editor, problems, state, error }: {
  editor: Editor | null
  problems: SheetProblem[]
  state: SaveState
  error: string | null
}) {
  const failed = (state === 'error' || state === 'conflict') && error
  if (problems.length === 0 && !failed) return null
  return (
    <div role="status" className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 px-2 text-xs text-text-secondary">
      <AlertTriangle aria-hidden size={14} className="shrink-0 text-warning-500" />
      {failed && <span className="text-error-600">{error}</span>}
      {problems.length > 0 && <span>Chưa lưu thành câu hỏi:</span>}
      {problems.slice(0, 4).map((problem) => (
        <button key={problem.pos} type="button" className="cursor-pointer underline underline-offset-2 hover:text-text-primary"
          onClick={() => editor && scrollToPos(editor, problem.pos)}>
          {problem.message}
        </button>
      ))}
      {problems.length > 4 && <span>và {problems.length - 4} câu khác.</span>}
    </div>
  )
}
