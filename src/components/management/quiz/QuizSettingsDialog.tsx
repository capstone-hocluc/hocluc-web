import type { TeacherQuizRecord } from '../../../services/teacherQuizService'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import QuizSettingsFields, { type QuizSettingsValues } from './QuizSettingsFields'
import type { QuizFieldError } from './quiz-form-errors'

/**
 * The settings of a lesson or chapter quiz being edited, in a dialog over its questions. Type and place are fixed
 * once the quiz exists; changes stay in the editor's form until it is saved.
 */
export default function QuizSettingsDialog({ open, onClose, quiz, values, onChange, fieldErrors, nameDisabled, rulesDisabled, locked }: {
  open: boolean
  onClose: () => void
  quiz: TeacherQuizRecord
  values: QuizSettingsValues
  onChange: <K extends keyof QuizSettingsValues>(key: K, value: QuizSettingsValues[K]) => void
  fieldErrors: Partial<Record<QuizFieldError, string>>
  nameDisabled: boolean
  rulesDisabled: boolean
  /** Learners have sat the quiz: its time, attempts and pass mark are fixed. */
  locked: boolean
}) {
  return (
    <ConsoleDialog open={open} onClose={onClose} maxWidth={560} title="Thiết lập bài kiểm tra" footer={<Button onClick={onClose}>Xong</Button>}>
      <QuizSettingsFields quiz={quiz} values={values} onChange={onChange} fieldErrors={fieldErrors}
        nameDisabled={nameDisabled} rulesDisabled={rulesDisabled} locked={locked} />
    </ConsoleDialog>
  )
}
