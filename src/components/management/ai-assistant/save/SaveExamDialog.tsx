import { roleHome } from '../../../../lib/role-home'
import type { UserRole } from '../../../../services/userService'
import AppLink from '../../../landing-page/AppLink'
import Button from '../../../console/button'
import ConsoleDialog from '../../../console/dialog'
import Field, { fieldControlClass } from '../../../console/form-field'
import Notice from '../../../console/notice'
import { Landmark } from '../../../console/icons'
import { Skeleton } from '../../../tailgrids/core/skeleton'
import { RadioGroup, RadioGroupItem } from '../../../ui/RadioGroup'
import QuizPlaceFields from './QuizPlaceFields'
import SaveExamResult from './SaveExamResult'
import SaveUseChoice from './SaveUseChoice'
import { useSaveExam, type SaveExamInput } from './use-save-exam'

interface SaveExamDialogProps extends SaveExamInput {
  role: UserRole | null
  onClose: () => void
  /** Closes the dialog and pages through the questions one at a time, from the one given (else the first). */
  onReview: (id?: string) => void
}

/** "Lưu đề": one save of the written exam, as a mock exam, a quiz, a placement test or only into the bank. */
export default function SaveExamDialog({ role, onClose, onReview, ...input }: SaveExamDialogProps) {
  const form = useSaveExam(input)
  const { outcome } = form

  if (outcome) {
    const quiz = outcome.quiz.state === 'done' ? outcome.quiz.value : null
    const section = quiz?.type === 'PLACEMENT' ? 'placements' : quiz?.type === 'EXAM' ? 'mock-exams' : 'quizzes'
    const editor = quiz && role ? roleHome(role).replace('/dashboard', `/${section}/${quiz.quizId}/edit`) : null
    const failed = [outcome.quiz, outcome.bank, outcome.publish].some((step) => step.state === 'failed')
    return (
      <ConsoleDialog
        open
        onClose={onClose}
        title={failed ? 'Lưu chưa xong' : 'Đã lưu đề'}
        maxWidth={560}
        footer={
          <>
            {/* The form's body is replaced by this one, and the focus with it: it lands here so Esc still closes. */}
            <Button appearance="outline" onClick={onClose} autoFocus>
              Đóng
            </Button>
            {editor && (
              <Button asChild>
                <AppLink href={editor}>Mở đề</AppLink>
              </Button>
            )}
          </>
        }
      >
        <SaveExamResult outcome={outcome} numberOf={input.numberOf} />
      </ConsoleDialog>
    )
  }

  const firstFlagged = form.flagged[0]
  return (
    <ConsoleDialog
      open
      onClose={onClose}
      title="Lưu đề"
      maxWidth={640}
      dismissable={!form.busy}
      onSubmit={(event) => {
        event.preventDefault()
        void form.submit()
      }}
      footer={
        <>
          <Button appearance="ghost" className="mr-auto" onClick={() => onReview()} disabled={form.busy}>
            Xem từng câu
          </Button>
          <Button appearance="outline" onClick={onClose} disabled={form.busy}>
            Huỷ
          </Button>
          <Button type="submit" disabled={!form.ready || form.busy}>
            {form.busy ? 'Đang lưu…' : 'Lưu'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {form.uses.length > 1 && (
          <SaveUseChoice uses={form.uses} value={form.use} onChange={form.setUse} disabled={form.busy} />
        )}
        {form.makesQuiz && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <QuizPlaceFields place={form.place} placement={form.use === 'PLACEMENT'} disabled={form.busy} />
            </div>
            <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
              <Field label="Tên đề">
                <input
                  className={fieldControlClass}
                  value={form.name}
                  maxLength={500}
                  disabled={form.busy}
                  onChange={(event) => form.setName(event.target.value)}
                  placeholder="Nhập tên đề"
                />
              </Field>
              <Field label="Thời gian (phút)">
                <input
                  className={fieldControlClass}
                  inputMode="numeric"
                  value={form.minutes}
                  placeholder="Theo số câu"
                  aria-invalid={form.minutesInvalid || undefined}
                  disabled={form.busy}
                  onChange={(event) => form.setMinutes(event.target.value)}
                />
              </Field>
            </div>
            <RadioGroup
              aria-label="Mở cho học sinh"
              value={form.openNow ? 'open' : 'draft'}
              disabled={form.busy}
              onValueChange={(value) => form.setOpenNow(value === 'open')}
              className="grid gap-2 sm:grid-cols-2"
            >
              <RadioGroupItem value="open" disabled={!form.canOpen}>
                Mở cho học sinh ngay
              </RadioGroupItem>
              <RadioGroupItem value="draft">Để nháp, mở sau</RadioGroupItem>
            </RadioGroup>
            {firstFlagged && (
              <Notice tone="warning" className="items-center">
                <span className="min-w-0 flex-1">
                  {form.flagged.map((question) => `Câu ${question.number}`).join(', ')} AI đánh dấu cần xem chưa xử
                  lý, nên chưa mở cho học sinh được.
                </span>
                <Button
                  appearance="ghost"
                  size="sm"
                  onClick={() => onReview(firstFlagged.id)}
                >
                  Xem câu {firstFlagged.number}
                </Button>
              </Notice>
            )}
          </>
        )}
        {input.bank && <BankLine form={form} />}
      </div>
    </ConsoleDialog>
  )
}

/** How many of the exam's questions the save also puts in the bank, and how many it cannot. */
function BankLine({ form }: { form: ReturnType<typeof useSaveExam> }) {
  if (!form.bankReady) return <Skeleton className="h-5 w-72" role="status" aria-label="Đang tải ngân hàng câu hỏi" />
  const count = form.bankItemIds.length
  const text =
    count === 0
      ? 'Không có câu nào cần lưu vào ngân hàng câu hỏi.'
      : form.makesQuiz
        ? `${count} câu cũng được lưu vào ngân hàng câu hỏi.`
        : `${count} câu được lưu vào ngân hàng câu hỏi.`
  return (
    <p className="m-0 flex items-start gap-2 text-sm text-text-secondary">
      <Landmark size={16} className="mt-0.5 shrink-0" />
      <span>
        {text}
        {form.bankBlocked > 0 && ` ${form.bankBlocked} câu thuộc môn bạn chưa có quyền soạn hoặc chưa rõ môn.`}
      </span>
    </p>
  )
}
