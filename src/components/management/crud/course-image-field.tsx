import { useState } from 'react'
import { cn } from '../../../lib/cn'
import Button from '../../console/button'
import FileField from '../../console/file-field'
import Notice from '../../console/notice'
import { fieldControlClass, RequiredMark } from '../../console/form-field'
import { imageFileProblem, uploadPublicImage } from '../../../services/fileService'

interface Props {
  /** Form field the chosen address is submitted under. */
  name: string
  defaultValue: string
  disabled?: boolean
  /** Tells the form to hold its save button while a file is on its way. */
  onUploadingChange?: (uploading: boolean) => void
  /** Called with the address whenever it changes, for forms that check what is still missing. */
  onChange?: (value: string) => void
  /** Shows the required star. */
  required?: boolean
}

// Paste an image address or upload a file to set the same form value.
// Either way the form submits one address through a hidden input.
export default function CourseImageField({
  name,
  defaultValue,
  disabled,
  onUploadingChange,
  onChange,
  required,
}: Props) {
  const [value, setValue] = useState(defaultValue)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  function change(next: string) {
    setValue(next)
    onChange?.(next)
    setError('')
  }

  async function pick(file: File | null) {
    if (!file) return
    const problem = imageFileProblem(file)
    if (problem) {
      setError(problem)
      return
    }
    setError('')
    setUploading(true)
    onUploadingChange?.(true)
    try {
      change(await uploadPublicImage(file, 'course-image'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được ảnh lên.')
    } finally {
      setUploading(false)
      onUploadingChange?.(false)
    }
  }

  return (
    <div
      role="group"
      aria-label="Ảnh khóa học"
      className="flex flex-col gap-2 text-sm font-medium text-text-primary"
    >
      <span>
        Ảnh khóa học
        {required && <RequiredMark />}
      </span>
      <input type="hidden" name={name} value={value} />
      <div className="flex items-center gap-2">
        <input
          aria-label="Địa chỉ ảnh"
          maxLength={2000}
          value={value}
          onChange={(event) => change(event.target.value)}
          placeholder="https://…"
          disabled={disabled || uploading}
          className={cn(fieldControlClass, 'min-w-0 flex-1')}
        />
        {value && !uploading && (
          <Button appearance="ghost" disabled={disabled} onClick={() => change('')}>
            Bỏ ảnh
          </Button>
        )}
      </div>
      <FileField
        value={null}
        accept="image/png,image/jpeg,image/webp"
        ariaLabel="Tải ảnh lên"
        placeholder={uploading ? 'Đang tải ảnh lên…' : 'Tải ảnh lên (PNG, JPG, WebP · tối đa 5 MB)'}
        disabled={disabled || uploading}
        onChange={(file) => void pick(file)}
      />
      {error && (
        <Notice tone="danger">
          <span role="alert">{error}</span>
        </Notice>
      )}
    </div>
  )
}
