// The story of a sample as the page runs it: the Tour block leads through it, and its end is the story's.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, nextTick } from 'vue'
import { mount, type Mounted } from '../../../scripts/test/mount'
import { toasts } from '../../../ui/Toast/toast'
import type { StoryRun } from './story'
import { createStory } from './story'
import StoryRunner from './StoryRunner.vue'

let view: Mounted | undefined
afterEach(() => { view?.unmount(); view = undefined; document.body.replaceChildren() })

test('run by the Tour block, its last step ends the story as done; closed before that, it is not', async () => {
  document.body.append(Object.assign(document.createElement('main'), { innerHTML: '<button data-action="pay">Pay</button>' }))
  const story = { goal: 'Pay', steps: [{ target: { action: 'pay' }, say: 'Pay it' }] }
  const run: StoryRun = createStory(story, { router: { currentRoute: { value: { fullPath: '/' } }, push: async () => undefined } as never, clock: { now: Date.now, set: () => undefined } })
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
})
