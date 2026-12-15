import DropdownField from '../../console/dropdown-field'
import { QUESTION_TYPE_OPTIONS, type QuestionDraft } from './question-draft'

const DIFFICULTY_OPTIONS = [
  { id: 'DE', label: 'Dễ' },
  { id: 'TB', label: 'Trung bình' },
  { id: 'KHO', label: 'Khó' },
]

interface Props {
  value: QuestionDraft
  onChange: (update: Partial<QuestionDraft>) => void
  disabled?: boolean
  busy?: boolean
  categoryOptions: Array<{ id: string; label: string }>
  categoriesReady: boolean
  categoriesLoading: boolean
  showCategory?: boolean
  showType?: boolean
  showDifficulty?: boolean
  categoryAriaLabel: string
  categoryLabel: string
  categoryPlaceholder: string
}

export default function QuestionClassificationFields({
  value, onChange, disabled, busy, categoryOptions, categoriesReady, categoriesLoading,
  showCategory = true, showType = true, showDifficulty = true,
  categoryAriaLabel, categoryLabel, categoryPlaceholder,
}: Props) {
  return (
    <>
      {showType && (
        <label className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
          Loại câu hỏi
          <DropdownField ariaLabel="Loại câu hỏi" options={QUESTION_TYPE_OPTIONS} value={value.questionType}
            isDisabled={disabled || busy} onChange={(next) => {
              const type = QUESTION_TYPE_OPTIONS.find((option) => option.id === next)?.id
              if (type === 'SINGLE_CHOICE') {
                const firstCorrect = value.options.findIndex((option) => option.correct)
                onChange({ questionType: type, options: value.options.map((option, index) => ({ ...option, correct: index === firstCorrect })) })
              } else if (type) onChange({ questionType: type })
            }} />
        </label>
      )}

      {showCategory && (
        <label className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
          {categoryLabel}
          <DropdownField ariaLabel={categoryAriaLabel}
            options={categoryOptions.some((option) => option.id === value.categoryId) || !value.categoryId ? categoryOptions : [...categoryOptions, { id: value.categoryId, label: 'Môn đã gắn' }]}
            value={value.categoryId} placeholder={categoryPlaceholder}
            isLoading={categoriesLoading} emptyMessage="Chưa có môn khả dụng."
            isDisabled={disabled || busy || !categoriesReady}
            onChange={(value) => onChange({ categoryId: value })} />
        </label>
      )}

      {showDifficulty && (
        <label className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
          Độ khó
          <DropdownField ariaLabel="Độ khó" options={DIFFICULTY_OPTIONS} value={value.difficulty}
            placeholder="Chọn độ khó" isDisabled={disabled || busy}
            onChange={(difficulty) => onChange({ difficulty })} />
        </label>
      )}
    </>
  )
}
