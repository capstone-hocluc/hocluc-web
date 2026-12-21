import TeacherAvatar from '../landing-page/TeacherAvatar'
import { subjectFor } from '../landing-page/course-subjects'
import type { PublicTeacherProfile } from '../../services/teacherDocumentService'

interface TeacherProfileHeaderProps {
  profile: PublicTeacherProfile
  compact?: boolean
}

export default function TeacherProfileHeader({
  profile,
  compact = false,
}: TeacherProfileHeaderProps) {
  const portrait = profile.portraitUrl || profile.avatarUrl

  return (
    <header
      className={
        compact
          ? 'flex items-center gap-4 border-b border-card-border pb-4'
          : 'flex flex-col items-start gap-6 rounded-2xl border border-card-border bg-card-background p-6 sm:flex-row sm:items-center sm:p-8'
      }
    >
      <div
        className={
          compact
            ? 'size-18 shrink-0 overflow-hidden rounded-2xl border border-card-border bg-background-gray-secondary'
            : 'size-28 shrink-0 overflow-hidden rounded-2xl border border-card-border bg-background-gray-secondary sm:size-32'
        }
      >
        <TeacherAvatar
          teacher={profile}
          mode={portrait ? 'portrait' : 'avatar'}
          className="size-full object-cover object-top"
        />
      </div>

      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="space-y-1">
          {compact ? (
            <h2 className="text-lg font-semibold text-text-primary">{profile.name}</h2>
          ) : (
            <h1 className="text-3xl! leading-tight! font-bold! tracking-tight! text-text-primary sm:text-4xl!">
              {profile.name}
            </h1>
          )}
          {profile.title && (
            <p className="text-sm font-medium text-primary-text sm:text-base">{profile.title}</p>
          )}
        </div>

        {profile.subjects.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Môn giảng dạy">
            {profile.subjects.map((subjectName) => {
              const style = subjectFor(subjectName)
              return (
                <li
                  key={subjectName}
                  style={{ color: style.tone, backgroundColor: style.soft }}
                  className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold"
                >
                  {subjectName}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </header>
  )
}
