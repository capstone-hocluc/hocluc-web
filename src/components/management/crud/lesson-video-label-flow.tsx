import { useState } from 'react'
import LessonSkillsDialog from './lesson-skills-dialog'
import LessonVideoLabelsDialog from './lesson-video-labels-dialog'

/**
 * Labels one video. Its micro-skills come from the lesson's skills, so a lesson without any is sent to pick them
 * and then comes back to the video.
 */
export default function LessonVideoLabelFlow({ lessonId, videoId, categoryId, onClose }: {
  lessonId: string
  videoId: string
  categoryId: string | null
  onClose: () => void
}) {
  const [pickingSkills, setPickingSkills] = useState(false)
  const back = () => setPickingSkills(false)
  return pickingSkills ? (
    <LessonSkillsDialog lessonId={lessonId} categoryId={categoryId} onClose={back} onSaved={back} />
  ) : (
    <LessonVideoLabelsDialog lessonId={lessonId} videoId={videoId} onClose={onClose} onPickSkills={() => setPickingSkills(true)} />
  )
}
