import { Fragment, useState } from 'react'
import { ChevronDown } from '../../console/icons'
import Card from '../../ui/Card'
import RoadmapLessonRow from './RoadmapLessonRow'
import RoadmapLessonTile from './RoadmapLessonTile'
import RoadmapAssessmentTile from './RoadmapAssessmentTile'
import type { PhaseAssessments } from '../../../lib/roadmapAssessments'
import type { RoadmapPhase } from '../../../services/roadmapService'
import type { CourseStudyLesson } from '../../../services/courseService'
import styles from './RoadmapPhaseCard.module.css'

interface RoadmapPhaseCardProps {
  phase: RoadmapPhase
  index: number
  initiallyExpanded: boolean
  studyLessons: Map<string, CourseStudyLesson>
  assessments?: PhaseAssessments
  onOpenLesson: (courseId: string, lessonId: string) => void
  onOpenQuiz: (quizId: string) => void
}

export default function RoadmapPhaseCard({
  phase,
  index,
  initiallyExpanded,
  studyLessons,
  assessments,
  onOpenLesson,
  onOpenQuiz,
}: RoadmapPhaseCardProps) {
  const [showSkipped, setShowSkipped] = useState(false)
  const [expanded, setExpanded] = useState(initiallyExpanded)

  const activeLessons = phase.lessons.filter((lesson) => lesson.state !== 'SKIPPED_MASTERED')
  const skippedLessons = phase.lessons.filter((lesson) => lesson.state === 'SKIPPED_MASTERED')
  const doneCount = phase.completedLessons + phase.skippedMasteredLessons
  const percent = phase.totalLessons > 0 ? Math.round((doneCount / phase.totalLessons) * 100) : 0

  return (
    <Card as="section" padding="lg" radius="xl" className="space-y-3">
      <button type="button" className={styles.phaseButton} aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
        <span className={styles.number}>{String(index + 1).padStart(2, '0')}</span>
        <span className="min-w-0 flex-1 text-left">
          <span className="block text-lg font-bold text-text-heading">{phase.name}</span>
          <span className={styles.summary}>{doneCount}/{phase.totalLessons} bài · {percent}%{phase.skippedMasteredLessons > 0 ? ' (gồm bài đã vững)' : ''}</span>
        </span>
        <ChevronDown size={20} className={`${styles.chevron}${expanded ? ` ${styles.chevronOpen}` : ''}`} />
      </button>
      {expanded && <>
      {(activeLessons.length > 0 || Boolean(assessments?.atEnd.length)) && (
        <div className="grid max-h-[640px] gap-3 overflow-y-auto pr-1 min-[740px]:grid-cols-2 min-[1350px]:grid-cols-3" tabIndex={activeLessons.length > 9 ? 0 : undefined} aria-label="Danh sách bài học">
          {activeLessons.map((lesson, index) => (
            <Fragment key={lesson.lessonId}>
            <RoadmapLessonTile
              lesson={lesson}
              study={studyLessons.get(lesson.lessonId)}
              index={index}
              onOpenLesson={onOpenLesson}
              onOpenQuiz={onOpenQuiz}
            />
            {assessments?.afterLesson.get(lesson.lessonId)?.map(quiz => <RoadmapAssessmentTile key={quiz.id} quiz={quiz} onOpenQuiz={onOpenQuiz} />)}
            </Fragment>
          ))}
          {assessments?.atEnd.map(quiz => <RoadmapAssessmentTile key={quiz.id} quiz={quiz} onOpenQuiz={onOpenQuiz} />)}
        </div>
      )}

      {skippedLessons.length > 0 && (
        <div className="border-t border-line pt-2">
          <button
            type="button"
            className={styles.toggle}
            aria-expanded={showSkipped}
            onClick={() => setShowSkipped((prev) => !prev)}
          >
            <span>Đã vững ({skippedLessons.length} bài bỏ qua)</span>
            <ChevronDown
              size={15}
              className={`${styles.chevron}${showSkipped ? ` ${styles.chevronOpen}` : ''}`}
            />
          </button>
          {showSkipped && (
            <div className="mt-2 flex flex-col">
              {skippedLessons.map((lesson) => (
                <RoadmapLessonRow
                  key={lesson.lessonId}
                  lesson={lesson}
                  study={studyLessons.get(lesson.lessonId)}
                  onOpenLesson={onOpenLesson}
                  onOpenQuiz={onOpenQuiz}
                />
              ))}
            </div>
          )}
        </div>
      )}
      </>}
    </Card>
  )
}
