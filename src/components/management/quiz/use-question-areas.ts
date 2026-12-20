import { useState } from 'react'
import { getErrorMessage } from '../../../lib/errors'
import { setQuestionArea, type QuizAreaChoice } from '../../../services/quizLabelService'
import { areaTag, type AreaTag } from './question-area'
import type { QuizLabelResource } from './useQuizLabels'

/** What the question list needs to show each question's area and let a person change it. */
export interface QuestionAreas {
  /** False until the areas are read: the rows hold a skeleton meanwhile. */
  ready: boolean
  choices: QuizAreaChoice[]
  tagOf: (serverId: string) => AreaTag
  pick: (serverId: string, areaId: string) => Promise<void>
  /** The question whose pick is being saved. */
  savingId: string | null
  error: string
}

/**
 * The areas of a placement exam's questions, read from the quiz's label view (which the editor already reads again
 * while the labelling job runs, so the list follows the job without a reload). Undefined for any other quiz.
 */
export function useQuestionAreas(quizId: string, resource: QuizLabelResource, placement: boolean): QuestionAreas | undefined {
  const [savingId, setSavingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const areas = resource.data?.areas
  if (!placement || (resource.status === 'ready' && !areas)) return undefined
  const active = resource.data?.status === 'PENDING' || resource.data?.status === 'RUNNING'

  async function pick(serverId: string, areaId: string) {
    setSavingId(serverId)
    setError('')
    try {
      const saved = await setQuestionArea(quizId, serverId, areaId)
      resource.setData(current => current?.areas ? {
        ...current,
        areas: { ...current.areas, questions: current.areas.questions.map(item => item.questionId === serverId ? saved : item) },
      } : current)
      // the question's skill is looked at again, which the label view reports
      resource.reloadInBackground()
    } catch (failure) {
      setError(getErrorMessage(failure))
    } finally {
      setSavingId(null)
    }
  }

  return {
    ready: Boolean(areas),
    choices: areas?.choices ?? [],
    tagOf: serverId => areaTag(areas?.questions.find(item => item.questionId === serverId), active),
    pick,
    savingId,
    error,
  }
}
