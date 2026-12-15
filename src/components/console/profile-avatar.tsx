import { useEffect, useRef, useState } from 'react'
import { Loader2 } from './icons'
import { useCurrentUser } from '../../hooks/useCurrentUser'
import { cn } from '../../lib/cn'
import { getErrorMessage } from '../../lib/errors'
import { uploadAvatar, type UserProfile } from '../../services/userService'
import { Avatar, AvatarFallback, AvatarImage } from '../tailgrids/core/avatar'
import Button from './button'
import { getDisplayName, getInitials } from './profile-utils'

/**
 * The account's photo and its "Đổi ảnh" button. The picture chosen shows at once, dimmed under a spinner while it is
 * sent, and stays as the photo once the upload is done; a failed upload brings the old photo back.
 */
export default function ProfileAvatar({ profile }: { profile: UserProfile }) {
  const { loadCurrentUser } = useCurrentUser()
  const fileInput = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)

  // The browser keeps a chosen file's picture in memory until it is released.
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const onPick = async (file?: File) => {
    if (!file) return
    setPreview(URL.createObjectURL(file))
    setUploading(true)
    setMessage('')
    try {
      await uploadAvatar(file)
      // The header and every other place that shows the photo read it from the shared profile.
      await loadCurrentUser()
      setFailed(false)
      setMessage('Đã cập nhật ảnh đại diện.')
    } catch (error) {
      setPreview(null)
      setFailed(true)
      setMessage(getErrorMessage(error) || 'Không tải được ảnh.')
    } finally {
      setUploading(false)
    }
  }

  const photo = preview ?? profile.avatarUrl

  return (
    <div className="flex items-center gap-4" aria-busy={uploading}>
      <Avatar size="xxl">
        {photo && <AvatarImage src={photo} alt={getDisplayName(profile)} />}
        <AvatarFallback>{getInitials(profile)}</AvatarFallback>
        {uploading && (
          <span className="absolute inset-0 grid place-items-center rounded-full bg-surface-overlay text-white-100">
            <Loader2 size={22} className="motion-safe:animate-spin" aria-hidden="true" />
          </span>
        )}
      </Avatar>
      <div className="flex flex-col gap-2.5">
        <Button appearance="outline" size="sm" disabled={uploading} onClick={() => fileInput.current?.click()}>
          {uploading ? 'Đang tải ảnh lên...' : 'Đổi ảnh'}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/gif"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            // Cleared so that choosing the same file again still counts as a change.
            event.target.value = ''
            void onPick(file)
          }}
        />
        <p
          role={message ? (failed ? 'alert' : 'status') : undefined}
          className={cn('text-sm', !message ? 'text-text-tertiary' : failed ? 'text-danger' : 'text-success')}
        >
          {message || 'PNG, JPEG hoặc GIF.'}
        </p>
      </div>
    </div>
  )
}
