import { splitText } from '../../../ui/math-split'
import { loadKatex } from '../../../ui/katex-loader'

/** A tag or a formula mark cut off at the end of words still being written: "<", "<u", "</". */
const PARTIAL_TAG = /<\/?[a-z]*$/i

/**
 * Words as the sheet prints them, outside the editor: text runs with the underline and bold their tags set, and typeset
 * formulas. With `partial` the words are still being written, so a tag cut off at their end and a formula mark not yet
 * closed are left out instead of showing as text.
 */
export function renderWords(target: HTMLElement, words: string, { partial = false }: { partial?: boolean } = {}) {
  for (const piece of splitText(partial ? words.replace(PARTIAL_TAG, '') : words)) {
    if ('text' in piece) {
      let run: Node = document.createTextNode(partial ? piece.text.replace(/\$+/g, '') : piece.text)
      for (const mark of piece.marks ?? []) {
        const wrapper = document.createElement(mark === 'bold' ? 'strong' : 'u')
        wrapper.append(run)
        run = wrapper
      }
      target.append(run)
      continue
    }
    const formula = document.createElement('span')
    formula.className = 'relative'
    formula.textContent = piece.display ? `$$${piece.formula}$$` : `$${piece.formula}$`
    target.append(formula)
    loadKatex().then(
      (katex) => katex.render(piece.formula, formula, { displayMode: piece.display, throwOnError: false, strict: 'ignore' }),
      () => undefined
    )
  }
}
