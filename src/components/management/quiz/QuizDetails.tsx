import { useMemo, useState } from 'react'
import { usePageResource } from '../../../hooks/usePageResource'
import { duplicateTeacherQuiz, getTeacherQuiz, updateTeacherQuiz, type TeacherQuizType } from '../../../services/teacherQuizService'
import { ApiError } from '../../../lib/api'
import { getErrorMessage } from '../../../lib/errors'
import Button from '../../console/button'
import Card, { CardTitle } from '../../console/card'
import { Pencil } from '../../console/icons'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import Status from '../../console/status'
import { EXAM_KINDS, examKind, isCourseQuizType, quizTypeLabel, quizRequirement } from '../../../lib/quiz-types'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import { isExamLocked } from './exam-settings'
import QuizAnswerReviewSetting from './QuizAnswerReviewSetting'
import QuizAreaList from './QuizAreaList'
import { usePlacementAreaPicker } from './use-placement-area-picker'
import QuizQuestionsView from './paper/QuizQuestionsView'
import { quizToPaper } from './paper/quiz-to-paper'

const statusLabels = { DRAFT: 'Bản nháp', PUBLISHED: 'Đã xuất bản', ARCHIVED: 'Đã lưu trữ' }

/** What a writer may do from an exam's content page; left out for a reader and for a course quiz. */
interface ExamWriting {
  /** The exam was published before: it is changed through a copy, even as a draft. */
  forceCopy: boolean
  /** Opens a draft in the editor; `copied` when it was just made from this exam. */
  onEdit: (id: string, copied: boolean) => void
}

/** Reads the existing editor response without mounting any editor; it writes only what `examWriting` allows. */
export default function QuizDetails({ quizId, onBack, expectedType, examWriting }: {
  quizId: string; onBack: () => void; expectedType?: TeacherQuizType; examWriting?: ExamWriting
}) {
  const resource = usePageResource(async () => {
    const result = await getTeacherQuiz(quizId)
    if (expectedType && result.quiz.type !== expectedType) throw new ApiError('Bài kiểm tra không thuộc loại đang mở.', 404)
    return result
  }, [quizId, expectedType])
  const editor = resource.status === 'ready' ? resource.data : null
  const quiz = editor?.quiz
  // Built once per loaded quiz: the sheet lays its pages out again whenever it is handed a new paper.
  const paper = useMemo(() => (editor ? quizToPaper(editor) : null), [editor])
  const [busy, setBusy] = useState<'copy' | 'answers' | null>(null)
  const [notice, setNotice] = useState<{ tone: 'info' | 'danger'; text: string } | null>(null)
  // The setting as last saved here, kept apart from the loaded quiz so that the sheet is not laid out again.
  const [savedShowAnswers, setSavedShowAnswers] = useState<boolean | null>(null)
  const writing = quiz && !isCourseQuizType(quiz.type) ? examWriting : undefined
  const editable = quiz?.status === 'DRAFT' && !isExamLocked(quiz) && !writing?.forceCopy
  const run = async (kind: 'copy' | 'answers', operation: () => Promise<void>) => {
    if (busy) return
    setBusy(kind)
    setNotice(null)
    try {
      await operation()
    } catch (error) {
      setNotice({ tone: 'danger', text: getErrorMessage(error) })
    } finally {
      setBusy(null)
    }
  }
  const edit = () => {
    if (!writing) return
    if (editable) {
      writing.onEdit(quizId, false)
      return
    }
    void run('copy', async () => writing.onEdit((await duplicateTeacherQuiz(quizId)).id, true))
  }
  const saveShowAnswers = (showAnswers: boolean) => run('answers', async () => {
    await updateTeacherQuiz(quizId, { showAnswers })
    setSavedShowAnswers(showAnswers)
    setNotice({ tone: 'info', text: 'Đã lưu cấu hình xem đáp án.' })
  })
  const areas = usePlacementAreaPicker(quizId, quiz?.type === 'PLACEMENT')
  return (
    <section className="flex min-w-0 flex-col gap-5">
      <PageHeading onBack={onBack} backLabel="Quay lại danh sách" parent="Bài kiểm tra" title="Nội dung bài kiểm tra" readOnly={!examWriting}
        action={writing && <Button disabled={busy !== null} onClick={edit}>
          <Pencil size={16} />{busy === 'copy' ? 'Đang tạo...' : editable ? 'Chỉnh sửa' : 'Tạo bản nháp sửa'}
        </Button>} />
      {notice && <Notice tone={notice.tone} role={notice.tone === 'danger' ? 'alert' : 'status'}>{notice.text}</Notice>}
      <ScheduleResourceState status={resource.status} skeleton="detail" errorMessage={resource.errorMessage}
        onRetry={resource.reload} empty={resource.status === 'ready' && !resource.data}
        emptyMessage="Không có dữ liệu bài kiểm tra.">
        {editor && quiz && paper && <>
          <Card padding="lg">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <CardTitle className="text-lg break-words">{quiz.title}</CardTitle>
                <Status tone="info">{isCourseQuizType(quiz.type) ? quizTypeLabel(quiz.type) : EXAM_KINDS.find(kind => kind.id === examKind(quiz))?.label}</Status>
                <p className="text-sm text-text-tertiary">{[quiz.courseTitle, quiz.chapterTitle, quiz.lessonTitle].filter(Boolean).join(' · ') || (quiz.type === 'PLACEMENT' ? 'Bài đánh giá đầu vào độc lập' : 'Chưa gắn khóa học')}</p>
                <p className="text-sm text-text-tertiary">{quizRequirement(quiz.type)}</p>
              </div>
              <Status tone={quiz.status === 'PUBLISHED' ? 'success' : quiz.status === 'DRAFT' ? 'warning' : 'neutral'}>{statusLabels[quiz.status]}</Status>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-card-border pt-4 lg:grid-cols-4">
              {[
                ['Câu hỏi', `${editor.questions.length} câu`],
                ['Thời gian', quiz.durationMinutes ? `${quiz.durationMinutes} phút` : 'Không giới hạn'],
                ['Số lần làm tối đa', quiz.maxAttempts ?? '—'],
                ['Lượt làm bài', quiz.attemptCount + (quiz.previousAttemptCount ?? 0)],
              ].map(([label, value]) => <div key={label} className="space-y-1">
                <dt className="text-xs text-text-tertiary">{label}</dt>
                <dd className="text-sm font-medium text-text-primary">{value}</dd>
              </div>)}
            </dl>
            {quiz.description && <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-text-secondary">{quiz.description}</p>}
          </Card>
          {areas && <QuizAreaList paper={paper} areas={areas} />}
          {writing && quiz.type === 'EXAM' && quiz.status !== 'ARCHIVED' && <Card padding="md">
            <QuizAnswerReviewSetting enabled={savedShowAnswers ?? quiz.showAnswers} disabled={busy !== null}
              onChange={(enabled) => void saveShowAnswers(enabled)} />
          </Card>}
          {editor.questions.length === 0
            ? <Card><p className="py-5 text-center text-sm text-text-tertiary">Chưa có câu hỏi.</p></Card>
            : <QuizQuestionsView paper={paper} label={`Đề ${quiz.title} (chỉ đọc)`} />}
        </>}
      </ScheduleResourceState>
    </section>
  )
}
