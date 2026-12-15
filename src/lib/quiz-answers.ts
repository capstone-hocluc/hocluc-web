// What a student answers on the attempt screen: one option of a single-answer or true/false
// question, or any number of options of a multiple-answer question (graded right only when
// exactly the right ones are ticked). Written answers are not taken yet.
const SINGLE_PICK_TYPES = ['SINGLE_CHOICE', 'TRUE_FALSE']

export function isSinglePick(questionType: string) {
  return SINGLE_PICK_TYPES.includes(questionType)
}

export function isMultipleChoice(questionType: string) {
  return questionType === 'MULTIPLE_CHOICE'
}

export function isAnswerable(questionType: string) {
  return isSinglePick(questionType) || isMultipleChoice(questionType)
}

/** The options a saved answer picked: every tick of a multiple-answer question, or the one choice of any other. */
export function pickedOptionIds(answer: { selectedOptionId?: string | null; selectedOptionIds?: string[] | null }): string[] {
  if (answer.selectedOptionIds?.length) return answer.selectedOptionIds
  return answer.selectedOptionId ? [answer.selectedOptionId] : []
}
