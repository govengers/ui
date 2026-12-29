// folding: a row closes and what is under it comes up, or it opens and what is under it makes room; then the
// rows in it are there. The same in the lanes and in their table, where nothing else moves a row.
import { nextTick } from 'vue'
import { roomOf } from '../../rows'
import { tempoOf } from '../../tempo'

const rowsIn = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('.ui-lanes__row, tbody')]
/** In the table a row has its bars under it, as lines of the same body. */
const linesIn = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('tbody > tr')]

/** Makes the change, and lets the eye follow it. */
export async function slideWith(root: HTMLElement, change: () => void): Promise<void> {
  const stood = new Map(rowsIn(root).map((row) => [row, row.getBoundingClientRect().top]))
  const lines = new Set(linesIn(root))
  const box = root.querySelector<HTMLElement>('.ui-lanes__body, .ui-lanes-table')
  const room = box && roomOf(box)
  change()
  await nextTick()
  room?.()
  const tempo = tempoOf(root)
  if (!tempo) return
  const rows = rowsIn(root)
  for (const animation of rows.flatMap((row) => row.getAnimations())) if (animation.id === 'fold') animation.cancel()
  // Read all, then write all: one layout, however many rows.
  const slides = rows.map((row) => ({ row, by: (stood.get(row) ?? NaN) - row.getBoundingClientRect().top })).filter(({ by }) => Math.abs(by) > 1)
  for (const { row, by } of slides) row.animate({ translate: [`0 ${by}px`, '0 0'] }, { ...tempo, id: 'fold' })
  // What comes waits until its place is free, and so do the ties from bar to bar, which are drawn where the bars will be.
  const wait = slides.length > 0 ? 0.4 * tempo.duration : 0
  const came = [...rows.filter((row) => !stood.has(row)), ...linesIn(root).filter((line) => !lines.has(line) && stood.has(line.parentElement!))]
  for (const element of [...came, ...root.querySelectorAll('.ui-lanes__links')]) element.animate({ opacity: [0, 1] }, { ...tempo, duration: tempo.duration - wait, delay: wait, fill: 'backwards', id: 'fold' })
}
