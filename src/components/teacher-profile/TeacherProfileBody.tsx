import type {
  PublicTeacherDocument,
  PublicTeacherProfile,
} from '../../services/teacherDocumentService'
import TeacherProfileBio from './TeacherProfileBio'
import TeacherProfileCourses from './TeacherProfileCourses'
import TeacherProfileDocuments from './TeacherProfileDocuments'
import TeacherProfileHeader from './TeacherProfileHeader'

interface TeacherProfileBodyProps {
  profile: PublicTeacherProfile
  onViewDocument: (document: PublicTeacherDocument) => void
  compact?: boolean
  openCoursesInNewTab?: boolean
}

/** Reusable teacher profile content shared between the public page and the live-room sheet. */
export default function TeacherProfileBody({
  profile,
  onViewDocument,
  compact = false,
  openCoursesInNewTab = false,
}: TeacherProfileBodyProps) {
  return (
    <div className={compact ? 'space-y-5' : 'space-y-6'}>
      <TeacherProfileHeader profile={profile} compact={compact} />
      <TeacherProfileBio
        bio={profile.bio}
        highlights={profile.highlights}
        compact={compact}
      />
      <TeacherProfileCourses
        courses={profile.courses}
        compact={compact}
        openInNewTab={openCoursesInNewTab}
      />
      <TeacherProfileDocuments
        documents={profile.documents}
        onViewDocument={onViewDocument}
        compact={compact}
      />
    </div>
  )
}
