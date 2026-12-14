import { useCurrentUser } from './useCurrentUser'
import { usePageResource } from './usePageResource'
import { getGoalGap } from '../services/goalGapService'

/** Loads the learner's goal gap and reloads it whenever the saved goal changes. */
export function useGoalGap() {
  const { profile } = useCurrentUser()
  const saved = profile?.studentProfile
  return usePageResource(getGoalGap, [
    saved?.targetExam,
    saved?.targetExamYear,
    saved?.targetScore,
    saved?.targetUniversityId,
    saved?.targetMajorId,
    saved?.targetUniversity,
    saved?.targetMajor,
  ])
}
