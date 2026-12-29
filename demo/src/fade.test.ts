// While a look fades in, the browser gives every press to the html element: here the presses are made there.
import { afterEach, expect, test } from 'bun:test'
import { fadeOver } from './fade'

const root = document.documentElement
let ends = (): void => undefined
let skipped = 0
Object.assign(document, { startViewTransition: (change: () => Promise<void>) => {
  const finished = new Promise<void>((resolve) => { ends = resolve })
  void change()
  return { ready: Promise.reject(new Error('skipped')), finished, skipTransition: () => { skipped += 1; ends() } }
} })
const under = document.elementFromPoint
afterEach(() => { document.elementFromPoint = under; document.body.replaceChildren(); skipped = 0 })

function press(on: Element): void {
  on.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }))
  on.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 5, clientY: 5, metaKey: true }))
}

test('a press while a look fades in ends the fade and goes to what lies there', async () => {
  const button = document.body.appendChild(document.createElement('button'))
  const heard: boolean[] = []
  button.addEventListener('click', ({ metaKey }) => heard.push(metaKey))
  document.elementFromPoint = () => button
  fadeOver(async () => undefined)
  press(root)
  // The keys that were held count as well: in another tab.
  expect([skipped, heard]).toEqual([1, [true]])
  await Promise.resolve()
  // Afterwards a press on nothing is one on nothing, and one on the button is heard once.
  press(root)
  press(button)
  expect([skipped, heard.length]).toEqual([1, 2])
})
