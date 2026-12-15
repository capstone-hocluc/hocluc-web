import { useState } from 'react'
import { ArrowLeft } from '../console/icons'
import Button from '../console/button'
import { ConsoleTabs, ConsoleTabsContent, ConsoleTabsList, ConsoleTabsTrigger } from '../console/tabs'
import ScheduleResourceState from '../console/schedule/schedule-resource-state'
import CourseContentPanel from '../management/crud/course-content-panel'
import TeacherPageHeader from './TeacherPageHeader'
import CourseStudentsPanel from '../course-students/CourseStudentsPanel'
import { useScheduleResource } from '../../hooks/useScheduleResource'
import { getAdminCourse, type CourseAdmin } from '../../services/courseAdminService'
import { getContentSections } from '../../services/contentSectionService'
import type { ChapterAdmin } from '../../services/chapterAdminService'
import { teacherOutlineSummary } from './teacher-outline-summary'

interface Props {
  course: Pick<CourseAdmin, 'id' | 'title'>
  onBack: () => void
}

export default function TeacherCourseDetail({ course, onBack }: Props) {
  const [tab, setTab] = useState('outline')
  const [chapters, setChapters] = useState<ChapterAdmin[] | null>(null)
  const { data, status, errorMessage, reload } = useScheduleResource(course.id, async () => {
    const [detail, contentSections] = await Promise.all([getAdminCourse(course.id), getContentSections(course.id)])
    return { ...detail, contentSections }
  })

  return (
    <section className="flex flex-col gap-5">
      <div>
        <Button appearance="ghost" size="sm" type="button" onClick={onBack}>
          <ArrowLeft size={16} />
          Quay lại
        </Button>
      </div>
      <TeacherPageHeader
        title={data?.title ?? course.title}
        description={data ? teacherOutlineSummary(data, chapters) : undefined}
      />
      <ScheduleResourceState skeleton="cards" status={status} errorMessage={errorMessage} onRetry={reload}>
        {data && (
          <ConsoleTabs value={tab} onValueChange={setTab}>
            <ConsoleTabsList>
              <ConsoleTabsTrigger value="outline">Đề cương</ConsoleTabsTrigger>
              <ConsoleTabsTrigger value="students">Học viên</ConsoleTabsTrigger>
            </ConsoleTabsList>
            <ConsoleTabsContent value="outline">
              <CourseContentPanel
                courseId={course.id}
                isOnSale={data.status === 'PUBLISHED'}
                sections={data.contentSections}
                onChapters={setChapters}
                readOnly
              />
            </ConsoleTabsContent>
            <ConsoleTabsContent value="students">
              {tab === 'students' && <CourseStudentsPanel scope="teacher" courseId={course.id} />}
            </ConsoleTabsContent>
          </ConsoleTabs>
        )}
      </ScheduleResourceState>
    </section>
  )
}
