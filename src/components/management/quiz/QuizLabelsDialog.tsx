import { usePageResource } from '../../../hooks/usePageResource'
import { getTeacherQuiz } from '../../../services/teacherQuizService'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Notice from '../../console/notice'
import { Skeleton } from '../../tailgrids/core/skeleton'
import MathText from '../../ui/MathText'
import QuizQuestionSkill from './QuizQuestionSkill'
import { useQuizLabels } from './useQuizLabels'

/**
 * Every question of a quiz with its skill and the micro-skill each wrong option shows missing. Labels are not part of
 * the paper, so a quiz on sale is labelled here as it is, without a draft copy.
 */
export default function QuizLabelsDialog({ quizId, title, onClose }: { quizId: string; title: string; onClose: () => void }) {
  const quiz = usePageResource(() => getTeacherQuiz(quizId), [quizId])
  const labels = useQuizLabels(quizId)
  const questions = [...(quiz.data?.questions ?? [])].sort((a, b) => a.sequence - b.sequence)
  const failed = !quiz.data && quiz.errorMessage ? quiz : !labels.data && labels.errorMessage ? labels : null
  return (
    <ConsoleDialog open onClose={onClose} maxWidth={860} title="Kỹ năng và micro skill của đề" description={title}
      footer={<Button type="button" appearance="outline" onClick={onClose}>Đóng</Button>}>
      <div className="flex flex-col gap-3">
        <Notice>
          Ở mỗi câu, bấm “Micro skill đáp án sai” rồi chọn micro skill cho từng đáp án sai. Học sinh chọn đáp án đó sẽ được
          dẫn tới đoạn video dạy micro skill ấy. Nhãn có hiệu lực ngay, không cần xuất bản lại.
        </Notice>
        {failed ? (
          <Notice tone="danger">
            <span role="alert">{failed.errorMessage}</span>{' '}
            <Button type="button" size="sm" appearance="outline" onClick={failed.reload}>Thử lại</Button>
          </Notice>
        ) : !quiz.data ? (
          <Skeleton className="h-40 w-full rounded-lg" aria-label="Đang tải câu hỏi" />
        ) : questions.length === 0 ? (
          <p className="text-sm text-text-tertiary">Đề chưa có câu hỏi.</p>
        ) : (
          <ol className="flex list-none flex-col divide-y divide-card-border">
            {questions.map((question, index) => (
              <li key={question.id} aria-label={`Câu ${index + 1}`} className="flex flex-col gap-2 py-3 first:pt-0">
                <p className="line-clamp-3 text-sm text-text-primary">
                  <strong className="mr-1.5">Câu {index + 1}.</strong>
                  <MathText>{question.questionText}</MathText>
                </p>
                <QuizQuestionSkill quizId={quizId} questionId={question.id} resource={labels}
                  optionTexts={Object.fromEntries(question.options.map((option) => [option.id, option.text]))} />
              </li>
            ))}
          </ol>
        )}
      </div>
    </ConsoleDialog>
  )
}
