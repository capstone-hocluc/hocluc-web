interface TeacherProfileBioProps {
  bio: string | null
  highlights: string[]
  compact?: boolean
}

export default function TeacherProfileBio({
  bio,
  highlights,
  compact = false,
}: TeacherProfileBioProps) {
  if (!bio && highlights.length === 0) return null

  return (
    <section
      aria-label="Giới thiệu giảng viên"
      className={
        compact
          ? 'space-y-3'
          : 'space-y-4 rounded-2xl border border-card-border bg-card-background p-6'
      }
    >
      <h2 className={compact ? 'text-base font-semibold text-text-primary' : 'text-2xl! leading-snug! font-semibold tracking-tight! text-text-primary'}>
        Giới thiệu
      </h2>
      {bio && (
        <p className="text-sm leading-6 whitespace-pre-line text-text-secondary sm:text-base">
          {bio}
        </p>
      )}
      {highlights.length > 0 && (
        <ul className="space-y-2">
          {highlights.map((item) => (
            <li key={item} className="flex items-start gap-2.5 text-sm leading-6 text-text-primary">
              <span
                aria-hidden="true"
                className="mt-2.5 size-1.5 shrink-0 rounded-full bg-brand-500"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
