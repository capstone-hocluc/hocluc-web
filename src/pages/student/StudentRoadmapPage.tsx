import MascotState from '../../components/common/MascotState'
import ResourceState from '../../components/student/common/ResourceState'
import StudentPageContainer from '../../components/student/layout/StudentPageContainer'
import StudentPageHeader from '../../components/student/layout/StudentPageHeader'
import RoadmapCourseSelector from '../../components/student/roadmap/RoadmapCourseSelector'
import RoadmapNextStepCard from '../../components/student/roadmap/RoadmapNextStepCard'
import RoadmapPhaseCard from '../../components/student/roadmap/RoadmapPhaseCard'
import RoadmapProgressPanel from '../../components/student/roadmap/RoadmapProgressPanel'
import RoadmapSkeleton from '../../components/student/roadmap/RoadmapSkeleton'
import RoadmapReviewDialog from '../../components/student/roadmap/RoadmapReviewDialog'
import Notice from '../../components/ui/Notice'
import { useStudentRoadmap } from '../../hooks/useStudentRoadmap'
import { useRoadmapLessonActions } from '../../hooks/useRoadmapLessonActions'
import { arrangeRoadmapAssessments } from '../../lib/roadmapAssessments'
import { BookOpen, FileText, BookOpenCheck } from '../../components/console/icons'
import styles from './StudentRoadmapPage.module.css'

interface StudentRoadmapPageProps {
  onOpenLesson: (courseId: string, lessonId: string) => void
  onOpenQuiz: (quizId: string) => void
  onOpenCourses: () => void
  onOpenPlacement: () => void
}

export default function StudentRoadmapPage({
  onOpenLesson,
  onOpenQuiz,
  onOpenCourses,
  onOpenPlacement,
}: StudentRoadmapPageProps) {
  const { roadmap, status, errorMessage, reload, selectedCourseId, selectCourse } =
    useStudentRoadmap()
  const studyDetails = useRoadmapLessonActions(roadmap?.selectedCourseId)
  const assessments = roadmap && studyDetails.data ? arrangeRoadmapAssessments(roadmap.phases, studyDetails.data.studies) : []


  return (
    <StudentPageContainer width="fluid" spacing="stack" className="pb-8">
      <div className={styles.banner}>
      <div className={styles.decoration} aria-hidden="true">
        <BookOpen size={58} /><FileText size={50} /><BookOpenCheck size={60} />
      </div>
      <StudentPageHeader
        title="Lộ trình học"
        description="Theo dõi và tiếp tục học theo lộ trình phù hợp với bạn."
        className={styles.heading}
        actions={
          roadmap && roadmap.enrolledCourses.length > 1 ? (
            <RoadmapCourseSelector
              courses={roadmap.enrolledCourses}
              selectedCourseId={selectedCourseId}
              onSelect={selectCourse}
            />
          ) : undefined
        }
      />
      </div>

      <ResourceState
        imageSrc="/mascot/03.png"
        status={status}
        errorMessage={errorMessage}
        onRetry={reload}
        loading={<RoadmapSkeleton />}
        forbidden={{ title: 'Bạn chưa có quyền xem lộ trình học' }}
        error={{ title: 'Không thể tải lộ trình học' }}
      />

      {status === 'ready' && roadmap && (
        <>
          {!roadmap.hasEnrolledCourse ? (
            <div className="space-y-5">
              <RoadmapNextStepCard
                nextAction={roadmap.nextAction}
                onOpenLesson={onOpenLesson}
                onOpenQuiz={onOpenQuiz}
                onOpenCourses={onOpenCourses}
                onOpenPlacement={onOpenPlacement}
              />
              <MascotState
                imageSrc="/mascot/03.png"
                title="Bạn chưa đăng ký khóa học nào"
                message="Đăng ký khóa học để xem lộ trình bài học hoặc làm đề đánh giá năng lực."
                actionLabel="Khám phá khóa học"
                onAction={onOpenCourses}
              />
              {(roadmap.weakSkills.length > 0 || roadmap.reviewQueue.length > 0) && (
                <div>
                  <RoadmapReviewDialog
                    weakSkills={roadmap.weakSkills}
                    reviewQueue={roadmap.reviewQueue}
                    onOpenLesson={onOpenLesson}
                    onOpenQuiz={onOpenQuiz}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              <RoadmapNextStepCard
                nextAction={roadmap.nextAction}
                onOpenLesson={onOpenLesson}
                onOpenQuiz={onOpenQuiz}
                onOpenCourses={onOpenCourses}
                onOpenPlacement={onOpenPlacement}
              />

              <div className={styles.layout}>
                <div className={styles.main}>
                  {roadmap.selectedCourseId && studyDetails.status === 'error' && <Notice tone="warning">
                    Chưa tải được bài kiểm tra. <button type="button" className="underline" onClick={studyDetails.reload}>Thử lại</button>
                  </Notice>}
                  {Boolean(studyDetails.data?.failures.length) && <Notice tone="warning">
                    Một số bài kiểm tra chưa tải được. <button type="button" className="underline" onClick={studyDetails.reload}>Thử lại</button>
                  </Notice>}
                  {roadmap.phases.length === 0 ? (
                    <Notice tone="info">Khóa học này chưa có bài học nào.</Notice>
                  ) : (
                    roadmap.phases.map((phase, index) => (
                      <RoadmapPhaseCard
                        key={`${roadmap.selectedCourseId}:${phase.phaseId ?? `${phase.name}-${index}`}`}
                        phase={phase}
                        index={index}
                        initiallyExpanded={index === roadmap.phases.findIndex(item => item.remainingLessons > 0)}
                        studyLessons={studyDetails.data?.lessons ?? new Map()}
                        assessments={assessments[index]}
                        onOpenLesson={onOpenLesson}
                        onOpenQuiz={onOpenQuiz}
                      />
                    ))
                  )}
                </div>
                <aside className={styles.aside}>
                  <RoadmapProgressPanel
                    phases={roadmap.phases}
                    exams={studyDetails.status === 'error' ? 'error'
                      : studyDetails.data ? studyDetails.data.studies.flatMap(study => study.exams ?? []) : null}
                  />
                  <RoadmapReviewDialog
                    weakSkills={roadmap.weakSkills}
                    reviewQueue={roadmap.reviewQueue}
                    onOpenLesson={onOpenLesson}
                    onOpenQuiz={onOpenQuiz}
                  />
                </aside>
              </div>
            </div>
          )}
        </>
      )}
    </StudentPageContainer>
  )
}
