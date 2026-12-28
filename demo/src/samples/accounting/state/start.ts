// How the books are opened: at once, or in the state the visitor wants to see. And what the outside
// world does: the bank and the tax office need a moment, colleagues answer when they have time.
import { ref, watch } from 'vue'
import { emptyRows, startRows, answers } from '../rules/opening'
import type { Line, Person } from '../rules/types'
import { wait } from '../../../fake/clock'
import type { SampleContext } from '../../sample'
import { hearAboutLine } from '../commands/bank'
import { books, Refused, reset } from './books'
import { notesOn, waiting } from './derived'
import { filing } from './filing'
import { forgetSeen } from './seen'

/** `loading`: draw the shape of what will come. `failed`: the rows are those of the last visit, with a Banner that says so. */
export const reading = ref<'loading' | 'ready' | 'failed'>('ready')

let context: Pick<SampleContext, 'show' | 'clock'> | undefined

/** Once, by the shell, before any view asks. */
export function openBooks(sample: Pick<SampleContext, 'show' | 'clock'>): void {
  context = sample
  const { show } = sample
  reset(show.value === 'empty' ? emptyRows() : startRows())
  forgetSeen()
  filing.value = undefined
  reading.value = show.value === 'loading' || show.value === 'slow' ? 'loading' : show.value === 'error' ? 'failed' : 'ready'
  if (show.value === 'slow') void wait(2500).then(() => { reading.value = 'ready' })
}

/** The bank or the tax office: it takes its time, and it can fail to answer. */
export async function outside(who: 'bankSilent' | 'officeSilent'): Promise<void> {
  await wait(context?.show.value === 'slow' ? 2500 : 900)
  if (reading.value === 'failed' || context?.show.value === 'offline') throw new Refused(who)
}

/** Another try after a failed read: this time the bank answers. */
export async function readAgain(): Promise<void> {
  await wait(900)
  reading.value = 'ready'
}

/** Jonas knows who Marten Ahlers is; he needs 1.8 seconds to say so. `heard` tells the visitor. */
export function listen(heard: (line: Line, from: Person) => void): () => void {
  const planned = new Map<string, () => void>()
  const stop = watch(waiting, (lines) => {
    for (const [id, cancel] of planned) if (!lines.some((line) => line.id === id)) { cancel(); planned.delete(id) }
    for (const line of lines) {
      const answer = answers[line.id]
      if (answer === undefined || planned.has(line.id) || notesOn('lines', line.id).at(-1)?.to !== answer.from) continue
      planned.set(line.id, context!.clock.after(1800, () => {
        planned.delete(line.id)
        if (!books.lines[line.id]) return
        hearAboutLine(line.id)
        heard(line, answer.from)
      }))
    }
  }, { immediate: true })
  return () => {
    stop()
    for (const cancel of planned.values()) cancel()
  }
}
