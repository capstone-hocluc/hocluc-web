/** One thing the editor can do, with the rule for when it may: the header's button and the menu's item both read it. */
export interface EditorCommand {
  label: string
  disabled: boolean
  run: () => void
  /** Why it is off, for a control with no room for the sentence. */
  hint?: string
}
