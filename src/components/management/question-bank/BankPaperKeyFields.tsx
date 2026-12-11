import type { BankKeySource } from '../../../services/questionBankService'
import Field from '../../console/form-field'
import FileField from '../../console/file-field'
import SelectField from '../../console/select-field'

const SOURCES: { id: BankKeySource; label: string }[] = [
  { id: 'REFERENCE_KEY', label: 'Đáp án tham khảo' },
  { id: 'PUBLISHED_KEY', label: 'Đáp án chính thức' },
]

export default function BankPaperKeyFields({ file, answerSource, optional, disabled, onFile, onSource }: {
  file: File | null
  answerSource: BankKeySource
  optional: boolean
  disabled: boolean
  onFile: (file: File | null) => void
  onSource: (source: BankKeySource) => void
}) {
  return (
    <>
      <Field label={optional ? 'File đáp án (không bắt buộc)' : 'File đáp án'}>
        <FileField
          value={file}
          onChange={onFile}
          accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
          ariaLabel="File đáp án"
          placeholder="Chọn file PDF, TXT hoặc Markdown"
          disabled={disabled}
        />
      </Field>
      {file && (
        <Field label="Nguồn đáp án">
          <SelectField
            ariaLabel="Nguồn đáp án"
            value={answerSource}
            options={SOURCES}
            onChange={value => onSource(value === 'PUBLISHED_KEY' ? value : 'REFERENCE_KEY')}
            disabled={disabled}
          />
        </Field>
      )}
    </>
  )
}
