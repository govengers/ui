import { afterEach, expect, test } from 'bun:test'
import { effectScope } from 'vue'
import { until } from '../../../scripts/test/mount'
import { useNow } from '../../../ui/now'
import { createClock, installClock } from '../fake/clock'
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

test('what counts from now hears of the jump at once, not at the next full minute', async () => {
  const { story, clock } = stage('<button data-action="pay">Pay</button>', [{ target: { action: 'pay' }, say: 'Pay', clock: '2027-01-14T17:30' }])
  const back = installClock(clock)
  const scope = effectScope()
  try {
    const time = scope.run(() => useNow())!
    expect(time.value.getHours()).toBe(9)
    await story.start()
    expect(time.value.getHours()).toBe(17)
  } finally {
    scope.stop()
    back()
  }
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

test('what has no button is over when it is there, by hand or by the keys of Go; a step may be left out', async () => {
  const { story } = stage('<button id="card">Card</button>', [
    { target: { selector: '#card' }, say: 'Move it', until: { selector: '#card[data-at="1"]' }, keys: ['ArrowRight'] },
    { target: { selector: '#card' }, say: 'On a phone', when: () => false },
    { target: { selector: '#card' }, say: 'And on', until: { selector: '#card[data-at="2"]' }, keys: ['ArrowRight'] },
  ])
  const card = document.querySelector<HTMLElement>('#card')!
  const move = (): void => { card.dataset['at'] = String(Number(card.dataset['at'] ?? 0) + 1) }
  card.addEventListener('keydown', move)
  await story.start()
  expect(story.current.value).toMatchObject({ text: 'Move it', total: 2 })
  move()
  await new Promise((resolve) => setTimeout(resolve, 120))
  expect(story.current.value).toMatchObject({ text: 'And on', number: 2 })
  await story.go()
  await new Promise((resolve) => setTimeout(resolve, 120))
  expect([card.dataset['at'], story.done.value]).toEqual(['2', true])
})

test('which steps are told is asked once, when it begins: another page does not begin it again', async () => {
  let wide = false
  const goal = 'See it', steps: Story['steps'] = [{ target: { selector: '#card' }, say: 'In the menu', when: () => !wide }, { target: { selector: '#card' }, say: 'On the bar', when: () => wide }]
  const { story } = stage('<button id="card">Card</button>', steps)
  await story.start()
  wide = true
  expect(planOf({ goal, steps }, story.steps).steps).toMatchObject([{ say: 'In the menu' }])
  await story.start()
  expect(planOf({ goal, steps }, story.steps).steps).toMatchObject([{ say: 'On the bar' }])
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

test('a target that comes later than one waits for it is found all the same', async () => {
  const { story } = stage('', [{ target: { action: 'pay' }, say: 'Pay it' }, { target: { page: 'paid' }, say: 'Mara pays', wait: true }, { target: { action: 'pay' }, say: 'Done', look: true }])
  await story.start()
  expect(story.lost.value).toBe(true)
  document.body.innerHTML = '<button data-action="pay">Pay</button>'
  await until(() => !story.lost.value)
  expect(story.current.value).toMatchObject({ text: 'Pay it', number: 1 })
  // Something that comes by itself: the story goes on behind it.
  await story.next()
  expect([story.lost.value, story.current.value!.number]).toEqual([true, 2])
  document.body.insertAdjacentHTML('beforeend', '<main data-page="paid"></main>')
  await until(() => story.current.value?.number === 3)
  expect(story.lost.value).toBe(false)
})

test('the plan for the Tour block has the same steps', () => {
  expect(planOf({ goal: 'See it', steps: [{ target: { action: 'pay' }, say: 'Pay it', path: '/orders' }, { target: { field: 'q' }, say: 'Type', value: 'x' }, { target: { page: 'home' }, say: 'Look', look: true }, { target: { page: 'home' }, say: 'Undo', from: { page: 'home' }, clear: { action: 'pay' }, keys: ['Mod+z'], until: { action: 'pay' } }, { target: { page: 'paid' }, say: 'Mara pays', wait: true }] })).toEqual({
    goal: 'See it',
    steps: [
      { kind: 'navigate', path: '/orders' }, { kind: 'click', target: { action: 'pay' }, say: 'Pay it' },
      { kind: 'fill', target: { field: 'q' }, value: 'x', say: 'Type' }, { kind: 'spotlight', target: { page: 'home' }, say: 'Look' },
      { kind: 'keys', target: { page: 'home' }, keys: ['Mod+z'], until: { action: 'pay' }, from: { page: 'home' }, clear: { action: 'pay' }, say: 'Undo' },
      { kind: 'wait', target: { page: 'paid' }, say: 'Mara pays' },
    ],
  })
})
