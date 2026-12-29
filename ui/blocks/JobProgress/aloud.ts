// aloud: how the jobs of a list tell somebody who does not see them that one has ended. One line for all of the page:
// twenty rows with a line each would talk at once, and those that end in the same moment are told in one go.
import { topModal } from '../../modal'

let line: HTMLElement | undefined
const waiting = new Map<string, string>()
let soon: ReturnType<typeof setTimeout> | undefined

/** The same job in a list and in the tray is told once. */
export function sayEnd(id: string, text: string): void {
  waiting.set(id, text)
  if (soon !== undefined) return
  line ??= Object.assign(document.createElement('p'), { className: 'ui-visually-hidden' })
  line.setAttribute('role', 'status')
  line.textContent = ''
  // Beside an open dialog nothing is read out.
  const place = topModal.value ?? document.body
  if (line.parentElement !== place) place.append(line)
  // It has to stand there before it says something.
  soon = setTimeout(() => {
    soon = undefined
    line!.textContent = [...waiting.values()].join(' ')
    waiting.clear()
  }, 200)
}
