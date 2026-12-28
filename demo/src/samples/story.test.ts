import { afterEach, expect, test } from 'bun:test'
import { createClock } from '../fake/clock'
import type { Story } from './sample'
import { createStory, planOf } from './story'

const start = Date.parse('2027-01-14T09:40')
afterEach(() => document.body.replaceChildren())

function stage(html: string, steps: Story['steps']) {
  document.body.innerHTML = html
  const went: string[] = []
  const currentRoute = { value: { fullPath: '/' } }
  const router = { currentRoute, push: async (to: string) => { went.push(to); currentRoute.value = { fullPath: to } } }
  const clock = createClock(() => start)
  return { went, clock, story: createStory({ goal: 'See it', steps }, { router: router as never, clock, patience: 120 }) }
}

test('a step goes to its page, sets the clock forward only, and says its sentence of the moment', async () => {
  let open = 3
  const { story, went, clock } = stage('<button data-action="pay">Pay</button>', [
    { target: { action: 'pay' }, say: () => `${open} are open`, path: '/orders', clock: '2027-01-14T17:30' },
    { target: { action: 'pay' }, say: 'Again', path: '/orders', clock: '2027-01-14T12:00', look: true },
  ])
  await story.start()
  expect(story.current.value).toMatchObject({ text: '3 are open', number: 1, total: 2 })
  open = 2
  expect(new Date(clock.now()).getHours()).toBe(17)
  await story.next()
  expect(went).toEqual(['/orders'])
  expect(new Date(clock.now()).getHours()).toBe(17)
  await story.go()
  expect([story.running.value, story.done.value]).toEqual([false, true])
})

test('Go does what the step asks for: a press, or a value in a field', async () => {
  const { story } = stage('<button data-action="pay">Pay</button><input name="reason">', [
    { target: { field: 'reason' }, say: 'Say why', value: 'Closed for the winter' },
    { target: { action: 'pay' }, say: 'Pay it' },
  ])
  const heard: string[] = []
  document.querySelector('input')!.addEventListener('change', (event) => heard.push((event.target as HTMLInputElement).value))
  document.querySelector('button')!.addEventListener('click', () => heard.push('pressed'))
  await story.start()
  await story.go()
  await story.next()
  await story.go()
  expect(heard).toEqual(['Closed for the winter', 'pressed'])
})

test('a step whose target never comes says so and can be passed; stopping ends it for good', async () => {
  const { story } = stage('', [{ target: { action: 'gone' }, say: 'Press it' }, { target: { action: 'gone' }, say: 'And this' }])
  await story.start()
  expect(story.lost.value).toBe(true)
  const next = story.next()
  story.stop()
  await next
  expect(story.current.value).toBeUndefined()
  expect(story.done.value).toBe(false)
})

test('the plan for the Tour block has the same steps', () => {
  expect(planOf({ goal: 'See it', steps: [{ target: { action: 'pay' }, say: 'Pay it', path: '/orders' }, { target: { field: 'q' }, say: 'Type', value: 'x' }, { target: { page: 'home' }, say: 'Look', look: true }] })).toEqual({
    goal: 'See it',
    steps: [
      { kind: 'navigate', path: '/orders' }, { kind: 'click', target: { action: 'pay' }, say: 'Pay it' },
      { kind: 'fill', target: { field: 'q' }, value: 'x', say: 'Type' }, { kind: 'spotlight', target: { page: 'home' }, say: 'Look' },
    ],
  })
})
