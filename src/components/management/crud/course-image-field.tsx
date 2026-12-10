import { useRef, useState } from 'react'
import { cn } from '../../../lib/cn'
import Button from '../../console/button'
import Notice from '../../console/notice'
import { RequiredMark } from '../../console/form-field'
import { Upload } from '../../console/icons'
import { imageFileProblem, uploadPublicImage } from '../../../services/fileService'

interface Props {
  /** Form field the image address is submitted under. */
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

const ACCEPT = 'image/png,image/jpeg,image/webp'

// A cover tile: click it to upload the picture; once set it shows the picture, with buttons to change or drop it.
// The form submits the address through a hidden input.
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
  const input = useRef<HTMLInputElement>(null)

  function change(next: string) {
    setValue(next)
    onChange?.(next)
    setError('')
  }

  async function pick(file: File | undefined) {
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

  const busy = disabled || uploading
  return (
    <div
      role="group"
      aria-label="Ảnh khóa học"
      className="flex flex-col gap-1.5 text-sm font-medium text-text-primary"
    >
      <span>
        Ảnh khóa học
        {required && <RequiredMark />}
      </span>
      <input type="hidden" name={name} value={value} />
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        aria-label="Chọn ảnh khóa học"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          void pick(file)
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        title="PNG, JPG hoặc WebP, tối đa 5 MB"
        aria-label={value ? 'Đổi ảnh khóa học' : 'Tải ảnh khóa học lên'}
        className={cn(
          'relative grid aspect-video w-full cursor-pointer place-items-center overflow-hidden rounded-lg border border-card-border bg-background-gray-secondary text-text-secondary transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-60',
          !value && 'border-dashed'
        )}
      >
        {value ? (
          <img src={value} alt="" className="absolute inset-0 size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1.5 text-sm font-medium">
            <Upload size={20} aria-hidden="true" />
            {uploading ? 'Đang tải ảnh…' : 'Tải ảnh lên'}
          </span>
        )}
        {value && uploading && (
          <span className="absolute inset-0 grid place-items-center bg-black/40 text-sm text-white">
            Đang tải ảnh…
          </span>
        )}
      </button>
      {value && !uploading && (
        <div className="flex gap-2">
          <Button
            size="sm"
            appearance="outline"
            disabled={disabled}
            onClick={() => input.current?.click()}
          >
            Đổi ảnh
          </Button>
          <Button size="sm" appearance="ghost" disabled={disabled} onClick={() => change('')}>
            Bỏ ảnh
          </Button>
        </div>
      )}
      {error && (
        <Notice tone="danger">
          <span role="alert">{error}</span>
        </Notice>
      )}
    </div>
  )
}
