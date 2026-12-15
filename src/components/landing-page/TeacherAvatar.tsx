import { useState } from 'react'
import type { FeaturedTeacher } from '../../services/teacherService'
import { teacherInitials } from './teacher-showcase-helpers'

interface TeacherAvatarProps {
  teacher: Pick<FeaturedTeacher, 'name' | 'avatarUrl' | 'portraitUrl'>
  mode: 'avatar' | 'portrait'
  className?: string
  loading?: 'lazy' | 'eager'
}

export default function TeacherAvatar({
  teacher,
  mode,
  className = '',
  loading = 'eager',
}: TeacherAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const primary = mode === 'portrait' ? teacher.portraitUrl || teacher.avatarUrl : teacher.avatarUrl || teacher.portraitUrl
  const src = primary && primary !== failedSrc ? primary : null
  const alt =
    mode === 'portrait'
      ? `Chân dung giáo viên ${teacher.name}`
      : `Ảnh đại diện giáo viên ${teacher.name}`

  if (!src) {
    return (
      <div className={`teacher-photo-fallback ${className}`} role="img" aria-label={alt}>
        <span>{teacherInitials(teacher.name)}</span>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      onError={() => setFailedSrc(primary)}
      className={className}
    />
  )
}
