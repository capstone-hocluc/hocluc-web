import { useCurrentUser } from '../../../hooks/useCurrentUser'
import type { QuizLabelResource } from './useQuizLabels'
import { useQuizLabels } from './useQuizLabels'
import { useQuestionAreas, type QuestionAreas } from './use-question-areas'

/** Roles the server lets read a quiz's areas and place its questions. */
const PLACERS = ['STAFF', 'MANAGER', 'ADMINISTRATOR']

/**
 * The areas of a placement exam that is only read, for a viewer who may place its questions. Undefined for any other
 * quiz or viewer, and when the server will not give the areas: the view then shows none and no menu that would be refused.
 */
export function usePlacementAreaPicker(quizId: string, placement: boolean): QuestionAreas | undefined {
  const { profile } = useCurrentUser()
  const allowed = placement && Boolean(profile && PLACERS.includes(profile.role))
  const labels: QuizLabelResource = useQuizLabels(allowed ? quizId : null)
  const areas = useQuestionAreas(quizId, labels, allowed)
  return labels.status === 'error' ? undefined : areas
}
