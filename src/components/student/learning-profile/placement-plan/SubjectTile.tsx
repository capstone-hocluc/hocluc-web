import { placementSubject } from './placement-subject'

/** A square tile with the subject's glyph on its soft colour. */
export default function SubjectTile({ categoryName, size = 'md' }: { categoryName: string | null | undefined; size?: 'sm' | 'md' | 'lg' }) {
  const { Icon, tone, soft } = placementSubject(categoryName)
  const box = size === 'lg' ? 'size-12 rounded-2xl' : size === 'sm' ? 'size-7 rounded-lg' : 'size-9 rounded-xl'
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center ${box}`} style={{ background: soft, color: tone }}>
      <Icon size={size === 'lg' ? 24 : size === 'sm' ? 15 : 18} />
    </span>
  )
}
