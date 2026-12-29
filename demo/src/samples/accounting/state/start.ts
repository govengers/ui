// How the books are opened: at once, or in the state the visitor wants to see. And what the outside
// world does: the bank and the tax office need a moment, colleagues answer when they have time.
import { ref, watch } from 'vue'
import { emptyRows, startRows } from '../rules/opening'
import type { Note } from '../rules/types'
import { wait } from '../../../fake/clock'
import type { SampleContext } from '../../sample'
import { hear } from '../commands/questions'
import { Refused, reset } from './books'
import { asked } from './derived'
import { filing } from './filing'
import { forgetSeen } from './seen'

/** `loading`: draw the shape of what will come. `failed`: the rows are those of the last visit, with a Banner that says so. */
export const reading = ref<'loading' | 'ready' | 'failed'>('ready')

let context: Pick<SampleContext, 'show' | 'clock'> | undefined
/** After a failed read the line is back by the next try, whoever makes it. */
let tried = false

/** Once, by the shell, before any view asks. */
export function openBooks(sample: Pick<SampleContext, 'show' | 'clock'>): void {
  context = sample
  const { show } = sample
  reset(show.value === 'empty' ? emptyRows() : startRows())
  forgetSeen()
  filing.value = undefined
  tried = false
  reading.value = show.value === 'loading' || show.value === 'slow' ? 'loading' : show.value === 'error' ? 'failed' : 'ready'
  if (show.value === 'slow') void wait(2500).then(() => { reading.value = 'ready' })
}

/** Settles as soon as the books are there. */
export function booksRead(): Promise<void> {
  return new Promise((resolve) => {
    const stop = watch(reading, (now) => {
      if (now === 'loading') return
      stop()
      resolve()
    })
  })
}

/** The bank or the tax office: it takes its time, and it can fail to answer. */
export async function outside(who: 'bankSilent' | 'officeSilent'): Promise<void> {
  await wait(context?.show.value === 'slow' ? 2500 : 900)
  const silent = context?.show.value === 'offline' || (reading.value === 'failed' && !tried)
  tried = true
  if (silent) throw new Refused(who)
  if (reading.value === 'failed') reading.value = 'ready'
}

/** Another try after a failed read: this time the bank answers. */
export async function readAgain(): Promise<void> {
  await wait(900)
  reading.value = 'ready'
}

/** Colleagues need 1.8 seconds to say what they know. `heard` tells the visitor. */
export function listen(heard: (question: Note) => void): () => void {
  const planned = new Map<string, () => void>()
  const stop = watch(asked, (questions) => {
    for (const [id, cancel] of planned) if (!questions.some((question) => question.id === id)) { cancel(); planned.delete(id) }
    for (const question of questions) {
      if (planned.has(question.id)) continue
      planned.set(question.id, context!.clock.after(1800, () => {
        planned.delete(question.id)
        hear(question)
        heard(question)
      }))
    }
  }, { immediate: true })
  return () => {
    stop()
    for (const cancel of planned.values()) cancel()
  }
}
