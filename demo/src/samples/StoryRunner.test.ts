// The story of a sample as the page runs it: the Tour block leads through it, and its end is the story's.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, nextTick } from 'vue'
import { mount, settle, wait, type Mounted } from '../../../scripts/test/mount'
import RealTour from '../../../ui/blocks/Tour/Tour.vue'
import { toast, toasts } from '../../../ui/Toast/toast'
import type { StoryRun } from './story'
import { createStory } from './story'
import StoryRunner from './StoryRunner.vue'

let view: Mounted | undefined
afterEach(() => { view?.unmount(); view = undefined; document.body.replaceChildren() })

test('run by the Tour block, its last step ends the story as done; closed before that, it is not', async () => {
  document.body.append(Object.assign(document.createElement('main'), { innerHTML: '<button data-action="pay">Pay</button>' }))
  const story = { goal: 'Pay', steps: [{ target: { action: 'pay' }, say: 'Pay it' }] }
  const run: StoryRun = createStory(story, { router: { currentRoute: { value: { fullPath: '/' } }, push: async () => undefined } as never, clock: { now: Date.now, set: () => undefined }, tour: true })
  let tour!: (name: 'done' | 'close') => void
  const Tour = defineComponent({ props: ['plan', 'acts'], emits: ['done', 'close'], setup: (_, { emit }) => { tour = emit; return () => h('p', 'Tour') } })
  view = mount(StoryRunner, () => ({ run, story, tour: Tour }))
  const before = toasts.length

  await run.start()
  await nextTick()
  tour('close')
  await nextTick()
  expect([run.running.value, run.done.value, toasts.length - before]).toEqual([false, false, 0])

  await run.start()
  await nextTick()
  tour('done')
  await nextTick()
  expect([run.running.value, run.done.value, toasts.length - before]).toEqual([false, true, 1])

  // The application still says something of its own, with its way back: that stands alone.
  await run.start()
  await nextTick()
  tour('done')
  await nextTick()
  expect([run.done.value, toasts.length - before]).toEqual([true, 1])
})

test('the Tour of the page itself leads through it: every step is said, a press on its target goes on, the last one ends the story', async () => {
  const { showPopover } = HTMLElement.prototype
  HTMLElement.prototype.showPopover = function () { this.removeAttribute('popover') }
  try {
    document.body.append(Object.assign(document.createElement('main'), { innerHTML: '<button data-action="open">Open</button><button data-action="pay">Pay</button>' }))
    const story = { goal: 'Pay', steps: [{ target: { action: 'open' }, say: 'Open it' }, { target: { action: 'pay' }, say: 'Pay it' }] }
    const run: StoryRun = createStory(story, { router: { currentRoute: { value: { fullPath: '/' } }, push: async () => undefined } as never, clock: { now: Date.now, set: () => undefined }, tour: true })
    view = mount(StoryRunner, () => ({ run, story, tour: RealTour }))
    await run.start()
    const said: (string | undefined)[] = []
    for (const action of ['open', 'pay']) {
      await wait(460)
      said.push(document.querySelector('.ui-spotlight__text')?.textContent ?? undefined)
      document.querySelector<HTMLElement>(`[data-action="${action}"]`)!.click()
    }
    await wait(460)
    await settle()
    expect([said, run.done.value, run.running.value]).toEqual([['Open it', 'Pay it'], true, false])
  } finally {
    HTMLElement.prototype.showPopover = showPopover
  }
})

test('a step that is over when something is there leaves its page once, when the Tour does: the story does not go ahead of it', async () => {
  const went: string[] = []
  const at = { value: { fullPath: '/' } }
  const router = { currentRoute: at, push: async (path: string) => { went.push(path); at.value = { fullPath: path } } }
  document.body.append(Object.assign(document.createElement('main'), { innerHTML: '<p id="card">Radio</p>' }))
  const story = { goal: 'Move it', steps: [
    { target: { selector: '#card' }, say: 'Move it', keys: ['ArrowRight'], until: { selector: '#card[data-moved]' } },
    { path: '/next', target: { selector: '#card' }, say: 'And on', look: true },
  ] }
  const run: StoryRun = createStory(story, { router: router as never, clock: { now: Date.now, set: () => undefined }, tour: true })
  view = mount(StoryRunner, () => ({ run, story, tour: defineComponent({ props: ['plan', 'acts'], setup: () => () => h('p', 'Tour') }) }))
  await run.start()
  document.querySelector<HTMLElement>('#card')!.dataset['moved'] = ''
  await wait(200)
  expect([went, run.current.value?.number]).toEqual([[], 1])
})

test('what the application said of the step before the last is put away when the next begins, a failure is not', async () => {
  document.body.append(Object.assign(document.createElement('main'), { innerHTML: '<button data-action="pay">Pay</button>' }))
  const pay = { target: { action: 'pay' }, say: 'Pay it' }
  const story = { goal: 'Pay', steps: [pay, pay, { ...pay, wait: true }, pay, pay] }
  const run: StoryRun = createStory(story, { router: { currentRoute: { value: { fullPath: '/' } }, push: async () => undefined } as never, clock: { now: Date.now, set: () => undefined }, tour: true })
  let begins!: (name: 'step', index: number) => void
  const Tour = defineComponent({ props: ['plan', 'acts'], emits: ['step'], setup: (_, { emit }) => { begins = emit; return () => h('p', 'Tour') } })
  view = mount(StoryRunner, () => ({ run, story, tour: Tour }))
  await run.start()
  await nextTick()
  toasts.splice(0)
  const undo = { label: 'Undo', run: () => undefined }
  const said = (): string[] => toasts.map(({ message }) => message)
  begins('step', 0)
  await wait(2)
  toast({ message: 'Sent back', action: undo })
  toast({ message: 'Not saved', variant: 'danger' })
  await wait(2)
  // The answer to the press that led here stands with this step.
  begins('step', 1)
  expect(said()).toEqual(['Sent back', 'Not saved'])
  await wait(2)
  toast({ message: 'Approved', action: undo })
  await wait(2)
  // Waiting is no step of theirs: what it waited for is not taken away again at once.
  begins('step', 2)
  await wait(2)
  begins('step', 3)
  expect(said()).toEqual(['Not saved', 'Approved'])
  await wait(2)
  begins('step', 4)
  expect(said()).toEqual(['Not saved'])
  toasts.splice(0)
})
