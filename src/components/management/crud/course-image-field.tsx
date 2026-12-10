import { useRef, useState, type ReactNode } from 'react'
import { IconAction } from '../../console/icon-action'
import Notice from '../../console/notice'
import { RequiredMark } from '../../console/form-field'
import { Pencil, Trash2, Upload } from '../../console/icons'
import { imageFileProblem, uploadPublicImage } from '../../../services/fileService'
import { courseImageSrc } from './course-image-src'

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
  /** Shown under the picture, as the rest of the course card. */
  children?: ReactNode
}

const ACCEPT = 'image/png,image/jpeg,image/webp'

// A cover tile: click it to upload the picture; once set it shows the picture, with edit and delete buttons on its corner.
// The form submits the address through a hidden input.
export default function CourseImageField({
  name,
  defaultValue,
  disabled,
  onUploadingChange,
  onChange,
  required,
  children,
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
  const src = courseImageSrc(value)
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
      <div className="overflow-hidden rounded-lg border border-card-border bg-card-background">
        <div className="relative">
          <button
            type="button"
            disabled={busy || !!value}
            onClick={() => input.current?.click()}
            title="PNG, JPG hoặc WebP, tối đa 5 MB"
            aria-label="Tải ảnh khóa học lên"
            className="relative grid aspect-video w-full place-items-center bg-background-gray-secondary text-text-secondary transition-colors enabled:cursor-pointer enabled:hover:text-primary disabled:cursor-default"
          >
            {src ? (
              <img
                src={src}
                alt="Ảnh khóa học"
                className="absolute inset-0 size-full object-cover"
              />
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
            <div className="absolute top-2 right-2 flex gap-1 rounded-lg bg-card-background/90 p-0.5 shadow-sm">
              <IconAction
                hover="info"
                label="Đổi ảnh khóa học"
                icon={Pencil}
                disabled={disabled}
                onClick={() => input.current?.click()}
              />
              <IconAction
                label="Xóa ảnh khóa học"
                icon={Trash2}
                variant="danger"
                disabled={disabled}
                onClick={() => change('')}
              />
            </div>
          )}
        </div>
        {children && <div className="border-t border-card-border p-3">{children}</div>}
      </div>
      {error && (
        <Notice tone="danger">
          <span role="alert">{error}</span>
        </Notice>
      )}
    </div>
  )
}
