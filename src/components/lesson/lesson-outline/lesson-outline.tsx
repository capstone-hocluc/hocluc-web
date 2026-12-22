import { useEffect, useRef } from 'react'
import { RefreshCw } from '../../console/icons'
import Button from '../../ui/Button'
import Progress from '../../ui/Progress'
import Skeleton from '../../ui/Skeleton'
import type { LessonDetail } from '../../../services/lessonService'
import { getCourseStudy } from '../../../services/courseService'
import { usePageResource } from '../../../hooks/usePageResource'
import { bySequence } from '../../../lib/sequence'
import LessonOutlineChapter from './lesson-outline-chapter'
import LessonOutlineItem from './lesson-outline-item'
import LessonOutlineQuiz from './lesson-outline-quiz'
import { lessonMeta } from './lesson-meta'

interface Props {
  courseId: string
  lesson: LessonDetail
  activeVideoId: string
  onSelectVideo: (videoId: string) => void
  onNavigateLesson: (lessonId: string) => void
  onOpenQuiz: (quizId: string) => void
}

const kindOf = (contentType: string) => (contentType === 'VIDEO' ? 'VIDEO' : 'TEXT')

function OutlineSkeleton() {
  return (
    <div aria-label="Đang tải" role="status" className="flex flex-col">
      {[0, 1].map((chapter) => (
        <div key={chapter} className="flex flex-col gap-3 border-b border-line-soft px-5 py-4">
          <Skeleton className="h-3.5 w-16" />
          <Skeleton className="h-4 w-3/4" />
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-3">
              <Skeleton className="size-[18px] rounded-full" />
              <Skeleton className="h-4 flex-1" />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

/** The course outline beside the lesson: chapters that fold, lessons and quizzes with their state, the course's progress. */
export default function LessonOutline({
  courseId,
  lesson,
  activeVideoId,
  onSelectVideo,
  onNavigateLesson,
  onOpenQuiz,
}: Props) {
  const {
    data: study,
    status,
    reload,
    reloadInBackground,
  } = usePageResource(() => getCourseStudy(courseId), [courseId])
  const seen = new Set<string>()
  const chapters = study
    ? bySequence(study.phases)
        .flatMap((phase) => bySequence(phase.sections))
        .flatMap((section) => bySequence(section.chapters))
        .filter((chapter) => {
          if (seen.has(chapter.id)) return false
          seen.add(chapter.id)
          return true
        })
    : []
  // The open lesson may have been finished on this page after the outline loaded.
  const finishedHere = (lessonId: string, savedStatus: string) =>
    lessonId === lesson.id && lesson.progress?.status === 'COMPLETED' && savedStatus !== 'COMPLETED'
  const doneIn = (chapter: (typeof chapters)[number]) =>
    Math.min(
      chapter.lessonCount,
      chapter.completedLessonCount +
        (chapter.lessons.some((item) => finishedHere(item.id, item.status)) ? 1 : 0)
    )
  // Finishing the open lesson may unlock its chapter's quizzes, so the outline is read once more.
  const justFinished = chapters.some((chapter) =>
    chapter.lessons.some((item) => finishedHere(item.id, item.status))
  )
  const refreshed = useRef(false)
  useEffect(() => {
    if (!justFinished || refreshed.current) return
    refreshed.current = true
    reloadInBackground()
  }, [justFinished, reloadInBackground])
  const total = chapters.reduce((sum, chapter) => sum + chapter.lessonCount, 0)
  const done = chapters.reduce((sum, chapter) => sum + doneIn(chapter), 0)
  const percent = total > 0 ? Math.round((done * 100) / total) : 0

  const videos = bySequence(lesson.videos ?? [])
  const renderVideos = () =>
    videos.length > 1 && (
      <ul className="m-0 list-none p-0" aria-label="Các video trong bài">
        {videos.map((video, index) => (
          <LessonOutlineItem
            key={video.id}
            nested
            kind="VIDEO"
            title={video.title || `Video ${index + 1}`}
            meta={lessonMeta('VIDEO', video.durationSeconds)}
            current={activeVideoId === video.id}
            done={Boolean(
              lesson.progress?.videos?.find((progress) => progress.videoId === video.id)?.completed
            )}
            onClick={() => onSelectVideo(video.id)}
          />
        ))}
      </ul>
    )
  const inOutline = chapters.some((chapter) =>
    chapter.lessons.some((item) => item.id === lesson.id)
  )

  return (
    <nav aria-label="Nội dung khóa học" className="flex flex-col">
      <header className="flex flex-col gap-3 border-b border-line-soft px-5 py-5">
        <strong className="text-lg leading-snug break-words text-text-heading">
          {lesson.sectionCourseTitle || 'Nội dung khóa học'}
        </strong>
        {status === 'ready' && total > 0 && (
          <div className="flex flex-col gap-2">
            <Progress value={percent} aria-label="Tiến độ khóa học" />
            <span className="text-sm text-text-secondary">
              {done}/{total} bài · {percent}%
            </span>
          </div>
        )}
      </header>

      {status === 'loading' && <OutlineSkeleton />}
      {status !== 'ready' && status !== 'loading' && (
        <div className="flex flex-col gap-3 px-5 py-4 text-sm text-text-secondary">
          <p>
            {status === 'forbidden'
              ? 'Chưa có quyền xem danh sách bài học.'
              : 'Chưa tải được danh sách bài học.'}
          </p>
          <Button size="sm" appearance="outline" onClick={reload}>
            <RefreshCw size={14} />
            Thử lại
          </Button>
        </div>
      )}
      {status === 'ready' &&
        chapters.map((chapter, index) => (
          <LessonOutlineChapter
            key={chapter.id}
            index={index + 1}
            title={chapter.title}
            done={doneIn(chapter)}
            total={chapter.lessonCount}
            defaultOpen={
              chapter.lessons.some((item) => item.id === lesson.id) || chapters.length === 1
            }
          >
            {bySequence(chapter.lessons).map((item) => {
              const current = item.id === lesson.id
              return (
                <LessonOutlineItem
                  key={item.id}
                  kind={kindOf(item.contentType)}
                  title={item.title}
                  meta={lessonMeta(item.contentType, item.durationSeconds)}
                  current={current}
                  done={
                    current ? lesson.progress?.status === 'COMPLETED' : item.status === 'COMPLETED'
                  }
                  onClick={() => {
                    if (!current) onNavigateLesson(item.id)
                  }}
                >
                  {current && renderVideos()}
                  {(current ? lesson.quizzes : item.quizzes).length > 0 && (
                    <ul className="m-0 list-none p-0" aria-label={`Bài kiểm tra của ${item.title}`}>
                      {(current ? lesson.quizzes : item.quizzes).map((quiz) => (
                        <LessonOutlineQuiz key={quiz.id} nested quiz={quiz} onOpenQuiz={onOpenQuiz} />
                      ))}
                    </ul>
                  )}
                </LessonOutlineItem>
              )
            })}
            {chapter.quizzes.map((quiz) => (
              <LessonOutlineQuiz key={quiz.id} quiz={quiz} onOpenQuiz={onOpenQuiz} />
            ))}
          </LessonOutlineChapter>
        ))}
      {status === 'ready' && !inOutline && (
        <ul className="m-0 list-none p-0">
          <LessonOutlineItem
            kind={kindOf(lesson.contentType)}
            title={lesson.title}
            meta={lessonMeta(lesson.contentType, lesson.durationSeconds)}
            current
            done={lesson.progress?.status === 'COMPLETED'}
            onClick={() => {}}
          >
            {renderVideos()}
          </LessonOutlineItem>
        </ul>
      )}
    </nav>
  )
}
