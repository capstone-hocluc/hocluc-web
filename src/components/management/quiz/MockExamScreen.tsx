import { useState, type ReactNode } from 'react'
import { ApiError } from '../../../lib/api'
import { getErrorMessage } from '../../../lib/errors'
import { usePageResource } from '../../../hooks/usePageResource'
import { Copy, Eye, ListTree, KeyRound, Pencil, Plus, Send, Trash2, X } from '../../console/icons'
import {
  deleteTeacherQuiz,
  duplicateTeacherQuiz,
  getTeacherQuizzes,
  publishTeacherQuiz,
  unpublishTeacherQuiz,
  updateTeacherQuiz,
  type TeacherQuizRecord,
} from '../../../services/teacherQuizService'
import Button from '../../console/button'
import ConfirmDialog from '../../console/confirm-dialog'
import { IconAction, RowActions } from '../../console/icon-action'
import PageHeading from '../../console/page-heading'
import ExamCreateDialog from './ExamCreateDialog'
import PlacementPublishDialog from './PlacementPublishDialog'
import QuizAnswerReviewDialog from './QuizAnswerReviewDialog'
import QuizCatalog from './QuizCatalog'
import QuizDetails from './QuizDetails'
import QuizLabelsDialog from './QuizLabelsDialog'
import QuizEditor from './QuizEditor'
import { isExamLocked as isLocked } from './exam-settings'
import { describePublishProblems } from './publish-problems'
import { quizPublishConfirmation } from './quiz-publish-confirmation'

const publishedMessage = (exam: TeacherQuizRecord) => exam.type === 'PLACEMENT' ? 'Đã xuất bản đề đánh giá đầu vào.' : 'Đã xuất bản đề thi thử.'

interface TeacherMockExamsProps {
  navigation?: ReactNode
  readOnly?: boolean
  startCreating?: boolean
  /** The quiz open in the editor, from the address; null shows the list. */
  editorId?: string | null
  /** Opens a quiz in the editor (an id) or goes back to the list (null), through the address. */
  onEditorChange: (id: string | null) => void
  onBack: () => void
  onAction: (message: string) => void
}

/** Mock exams and placement tests in one list; which of the two an exam is, is chosen when it is made. */
export default function MockExamScreen({ navigation, onAction, readOnly = true, startCreating = false, editorId = null, onEditorChange }: TeacherMockExamsProps) {
  const quizzes = usePageResource(() => getTeacherQuizzes(), [])
  const [creating, setCreating] = useState(!readOnly && startCreating)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [labelling, setLabelling] = useState<TeacherQuizRecord | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<TeacherQuizRecord | null>(null)
  const [confirmPublish, setConfirmPublish] = useState<TeacherQuizRecord | null>(null)
  const [answerSettingsQuiz, setAnswerSettingsQuiz] = useState<TeacherQuizRecord | null>(null)
  const [forceCopyIds, setForceCopyIds] = useState<Set<string>>(() => new Set())

  const refresh = () => quizzes.reload()
  const runAction = async (
    quiz: TeacherQuizRecord,
    operation: () => Promise<unknown>,
    successMessage: string,
    forceCopyAfterSuccess = false,
  ) => {
    if (readOnly || busyId) return
    setBusyId(quiz.id)
    try {
      await operation()
      if (forceCopyAfterSuccess) {
        setForceCopyIds((current) => new Set(current).add(quiz.id))
      }
      onAction(successMessage)
      refresh()
    } catch (error) {
      const blockers = quiz.publishProblems?.filter(Boolean) ?? []
      onAction(
        error instanceof ApiError && error.status === 409 && quiz.status === 'DRAFT' && blockers.length > 0
          ? 'Chưa thể xuất bản: ' + describePublishProblems(blockers) + '. Mở đề để hoàn thiện.'
          : getErrorMessage(error)
      )
    } finally {
      setBusyId(null)
    }
  }

  const openExamForEdit = async (exam: TeacherQuizRecord) => {
    if (readOnly) return
    const shouldDuplicate =
      exam.status !== 'DRAFT' || isLocked(exam) || forceCopyIds.has(exam.id)
    if (!shouldDuplicate) {
      onEditorChange(exam.id)
      return
    }
    if (readOnly || busyId) return
    setBusyId(exam.id)
    try {
      const copy = await duplicateTeacherQuiz(exam.id)
      onAction('Đã tạo bản nháp để chỉnh sửa. Đề gốc chưa bị thay đổi.')
      refresh()
      onEditorChange(copy.id)
    } catch (error) {
      onAction(getErrorMessage(error))
    } finally {
      setBusyId(null)
    }
  }

  const publishConfirmation = confirmPublish ? quizPublishConfirmation(confirmPublish) : null

  if (viewingId) return <QuizDetails quizId={viewingId} onBack={() => setViewingId(null)} />

  if (!readOnly && editorId) {
    return (
      <QuizEditor
        exam
        quizId={editorId}
        onCancel={() => {
          onEditorChange(null)
          refresh()
        }}
        onSaved={(message) => {
          onEditorChange(null)
          onAction(message)
          refresh()
        }}
      />
    )
  }

  const examItems = (quizzes.data ?? []).filter(quiz => quiz.type === 'EXAM' || quiz.type === 'PLACEMENT')

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <PageHeading title={navigation ? 'Bài kiểm tra' : 'Đề thi'} readOnly={readOnly}
        action={!readOnly && <Button onClick={() => setCreating(true)}><Plus size={16} />Tạo đề</Button>} />
      {navigation}
      <QuizCatalog items={examItems} status={quizzes.status}
        errorMessage={quizzes.errorMessage} onRetry={refresh} readOnly={readOnly} exam
        renderActions={(exam) => <RowActions>
                  <IconAction label="Xem nội dung" icon={Eye} onClick={() => setViewingId(exam.id)} />
                  {!readOnly && <>
                  <IconAction label="Gắn kỹ năng và micro skill" icon={ListTree} onClick={() => setLabelling(exam)} />
                  <IconAction
                    label={exam.status !== 'DRAFT' || isLocked(exam) || forceCopyIds.has(exam.id) ? 'Tạo bản nháp sửa' : 'Chỉnh sửa'}
                    icon={Pencil}
                    disabled={busyId !== null}
                    onClick={() => void openExamForEdit(exam)}
                  />
                  {exam.status !== 'ARCHIVED' && (
                    <IconAction
                      label={exam.status === 'PUBLISHED' ? 'Ẩn đề' : 'Xuất bản'}
                      icon={exam.status === 'PUBLISHED' ? X : Send}
                      disabled={busyId !== null}
                      onClick={() => {
                        if (exam.status !== 'PUBLISHED' && (exam.type === 'PLACEMENT' || quizPublishConfirmation(exam))) {
                          setConfirmPublish(exam)
                          return
                        }
                        void runAction(exam, () => exam.status === 'PUBLISHED' ? unpublishTeacherQuiz(exam.id) : publishTeacherQuiz(exam.id),
                          exam.status === 'PUBLISHED' ? 'Đã ẩn đề.' : publishedMessage(exam), exam.status === 'PUBLISHED')
                      }}
                    />
                  )}
                  {exam.type === 'EXAM' && exam.status !== 'ARCHIVED' && (
                    <IconAction label="Cấu hình xem đáp án" icon={KeyRound} disabled={busyId !== null} onClick={() => setAnswerSettingsQuiz(exam)} />
                  )}
                  <IconAction label="Sao chép thành bản nháp" icon={Copy} disabled={busyId !== null}
                    onClick={() => void runAction(exam, () => duplicateTeacherQuiz(exam.id), 'Đã sao chép đề thành bản nháp.')} />
                  {!isLocked(exam) && (
                    <IconAction label="Xóa đề" icon={Trash2} variant="danger" disabled={busyId !== null} onClick={() => setConfirmDelete(exam)} />
                  )}
                  </>}
        </RowActions>} />

      {!readOnly && labelling && (
        <QuizLabelsDialog quizId={labelling.id} title={labelling.title} onClose={() => setLabelling(null)} />
      )}
      {!readOnly && creating && (
        <ExamCreateDialog onClose={() => { setCreating(false); if (startCreating) onEditorChange(null) }}
          onCreated={(created) => {
            setCreating(false)
            refresh()
            onEditorChange(created.id)
          }} />
      )}
      {!readOnly && answerSettingsQuiz && (
        <QuizAnswerReviewDialog quiz={answerSettingsQuiz} busy={busyId === answerSettingsQuiz.id}
          onCancel={() => setAnswerSettingsQuiz(null)}
          onSave={(showAnswers) => void runAction(answerSettingsQuiz, async () => {
            await updateTeacherQuiz(answerSettingsQuiz.id, { showAnswers })
            setAnswerSettingsQuiz(null)
          }, 'Đã lưu cấu hình xem đáp án.')} />
      )}
      {!readOnly && confirmPublish?.type === 'PLACEMENT' && (
        <PlacementPublishDialog
          quizId={confirmPublish.id}
          note={publishConfirmation?.description}
          busy={busyId === confirmPublish.id}
          onCancel={() => { if (!busyId) setConfirmPublish(null) }}
          onConfirm={async () => {
            const target = confirmPublish
            await runAction(target, () => publishTeacherQuiz(target.id), publishedMessage(target))
            setConfirmPublish(null)
          }}
        />
      )}
      {!readOnly && confirmPublish && confirmPublish.type !== 'PLACEMENT' && publishConfirmation && (
        <ConfirmDialog
          title={publishConfirmation.title}
          description={publishConfirmation.description}
          cancelLabel="Hủy"
          confirmLabel={publishConfirmation.confirmLabel}
          mobileTouchTargets
          busy={busyId === confirmPublish.id}
          busyLabel="Đang xuất bản..."
          onCancel={() => { if (!busyId) setConfirmPublish(null) }}
          onConfirm={async () => {
            const target = confirmPublish
            await runAction(target, () => publishTeacherQuiz(target.id), publishedMessage(target))
            setConfirmPublish(null)
          }}
        />
      )}
      {!readOnly && confirmDelete && (
        <ConfirmDialog
          title="Xóa đề?"
          description={<>Đề <strong>{confirmDelete.title}</strong> sẽ bị xóa khỏi danh sách.</>}
          cancelLabel="Hủy"
          confirmLabel="Xóa đề"
          variant="danger"
          mobileTouchTargets
          busy={busyId === confirmDelete.id}
          busyLabel="Đang xóa..."
          onCancel={() => setConfirmDelete(null)}
          onConfirm={async () => {
            if (readOnly) return
            const target = confirmDelete
            setBusyId(target.id)
            try {
              await deleteTeacherQuiz(target.id)
              setConfirmDelete(null)
              onAction('Đã xóa đề.')
              refresh()
            } catch (error) {
              onAction(getErrorMessage(error))
            } finally {
              setBusyId(null)
            }
          }}
        />
      )}
    </section>
  )
}
