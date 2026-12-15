import { useState } from 'react'
import { placementSubject } from './placement-subject'

/** The course cover; without one (or when it fails to load) the subject's glyph on its colour. */
export default function CourseThumb({ imageUrl, categoryName, className = '' }: { imageUrl: string | null; categoryName: string | null | undefined; className?: string }) {
  const [failed, setFailed] = useState(false)
  const { Icon, tone, soft } = placementSubject(categoryName)
  return (
    <div aria-hidden className={`relative grid shrink-0 place-items-center overflow-hidden ${className}`} style={{ background: soft, color: tone }}>
      {imageUrl && !failed
        ? <img src={imageUrl} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" onError={() => setFailed(true)} />
        : <Icon size={28} />}
    </div>
  )
}
