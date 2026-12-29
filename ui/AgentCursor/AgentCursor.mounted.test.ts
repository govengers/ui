// AgentCursor mounted (D69, D108): what the pause rule reads from a real element, over the clicks a
// plan makes. The engine's own logic is in cursor.test.ts.
import { expect, test } from 'bun:test'
import { nextTick, ref, shallowRef, type Component } from 'vue'
import { answers, key, mount, settle, wait as pass } from '../../scripts/test/mount'
import type { DrivePlan, DriveStep, DriveTarget } from '../agent/types'
import AgentCursor from './AgentCursor.vue'

/** Runs one step against `html`; says what was clicked, whether the cursor waits for the person, and the error. */
async function run(html: string, step: DriveStep) {
  const page = document.createElement('div')
  page.innerHTML = html
  document.body.append(page)
  const clicked: string[] = []
  page.addEventListener('click', event => {
    event.preventDefault() // jsdom does not implement a form's submit
    clicked.push((event.target as Element).id)
  })
  const errors: string[] = []
  let go = false
  const view = mount(AgentCursor as Component, () => ({ plan: { goal: 'x', steps: [step] }, speed: 1000, onAsks: (waiting: boolean) => { go = waiting }, onError: (message: string) => errors.push(message) }))
  await pass(40) // two waits of under 1 ms at this speed, and the page's answer
  await settle()
  const waits = go
  view.unmount()
  page.remove()
  return { clicked, go: waits, errors }
}

const click = (target: DriveTarget): DriveStep => ({ kind: 'click', target })

test.each([
  ['a selector on a mutating action', '<button id="x" type="button" data-action="deleteCustomer">Delete</button>', { selector: '#x' }],
  ['a selector inside the action', '<button type="button" data-action="deleteCustomer"><span id="x">Delete</span></button>', { selector: '#x' }],
  ['a field that is a submit', '<form><button id="x" name="save">Save</button></form>', { field: 'save' }],
  ['a submit outside its form', '<form id="f"></form><button id="x" form="f">Save</button>', { selector: '#x' }],
  ['an image submit', '<form><input id="x" type="image" alt="Save"></form>', { selector: '#x' }],
  ['the label of a submit', '<form><label id="x" for="s">Save</label><input id="s" type="submit"></form>', { selector: '#x' }],
] as [string, string, DriveTarget][])('waits for the user on %s', async (_, html, target) => {
  expect(await run(html, click(target))).toEqual({ clicked: [], go: true, errors: [] })
})

test('clicks a control that neither names an action nor submits', async () => {
  expect(await run('<form><button id="x" type="button">Tab</button></form>', click({ selector: '#x' }))).toEqual({ clicked: ['x'], go: false, errors: [] })
  expect(await run('<button id="x">No form</button>', click({ selector: '#x' }))).toEqual({ clicked: ['x'], go: false, errors: [] })
})

test('refuses a click and a fill inside data-agent-ui', async () => {
  const dock = '<div data-agent-ui><textarea id="t" name="message"></textarea><button id="x" type="button" data-action="decide">Approve</button></div>'
  const refused = { clicked: [], go: false, errors: ['The assistant does not press its own buttons.'] }
  expect(await run(dock, click({ action: 'decide' }))).toEqual(refused)
  expect(await run(dock, { kind: 'fill', target: { field: 'message' }, value: 'yes' })).toEqual(refused)
})

/** A cursor over `html` that runs what `plan` holds. */
function stage(html: string, first: DrivePlan, more: Record<string, unknown> = {}) {
  const page = document.createElement('div')
  page.innerHTML = html
  document.body.append(page)
  const plan = shallowRef<DrivePlan | null>(first)
  const told: string[] = []
  const asked: boolean[] = []
  const cursor = ref<{ stop(): void; resume(): void }>()
  const view = mount(AgentCursor as Component, () => ({
    ref: cursor, plan: plan.value, speed: 1000, onDone: () => told.push('done'), onStopped: (at: number) => told.push(`stopped ${at}`), onError: (message: string) => told.push(message), onAsks: (waiting: boolean) => asked.push(waiting), ...more,
  }))
  const bubble = () => document.querySelector('.ui-spotlight__bubble')
  const press = (label: string) => [...bubble()?.querySelectorAll('button') ?? []].find(button => (button.textContent || button.getAttribute('aria-label') || '').trim() === label)!.click()
  const wait = async (ms = 60) => { await pass(ms); await settle() }
  return { page, plan, told, asked, view, cursor, bubble, press, wait }
}
const pay: DrivePlan = { goal: 'x', steps: [{ kind: 'click', target: { action: 'pay' }, say: 'Pay 1,840.00 EUR to Lindqvist Boats?' }] }
const buttons = '<button data-action="pay">Pay now</button><button data-action="hold">Hold back</button>'

test('it asks at the button itself, which is the answer: one press, never a second one by the cursor', async () => {
  const { page, told, bubble, wait } = stage(buttons, pay)
  let paid = 0
  page.addEventListener('click', () => { paid += 1 })
  await wait()
  expect(bubble()?.textContent).toContain('Pay 1,840.00 EUR to Lindqvist Boats?')
  expect(bubble()?.textContent).toContain('Press Pay now if that is right.')
  expect([paid, document.activeElement === page.querySelector('button')]).toEqual([0, true])
  expect([...bubble()!.querySelectorAll('button')].map(button => button.textContent?.trim())).toEqual(['Take over'])
  page.querySelector('button')!.click()
  await wait()
  expect([paid, told]).toEqual([1, ['done']])
  expect(bubble()?.textContent).toContain('Done')
})

test('another plan while one waits: the question of the first is gone, its button does nothing', async () => {
  const { page, plan, told, bubble, wait } = stage(buttons, pay)
  const pressed: string[] = []
  page.addEventListener('click', event => pressed.push((event.target as HTMLElement).textContent!))
  await wait()
  plan.value = { goal: 'y', steps: [{ kind: 'click', target: { action: 'hold' }, say: 'Hold it back?' }] }
  await wait()
  expect(bubble()?.textContent).toContain('Hold it back?')
  page.querySelector<HTMLElement>('[data-action="hold"]')!.click()
  await wait()
  expect([pressed, told]).toEqual([['Hold back'], ['done']])
})

test('Escape stops the plan and nothing else; Continue takes it up where it stopped', async () => {
  const { page, told, bubble, press, wait } = stage(buttons, pay)
  let heard = 0
  page.addEventListener('keydown', () => { heard += 1 })
  await wait()
  const escape = key(page.querySelector('button')!, 'Escape')
  expect([escape.defaultPrevented, heard]).toEqual([true, 0])
  await wait()
  expect(told).toEqual(['stopped 0'])
  expect(bubble()?.textContent).toContain('Stopped at step 1 of 1')
  press('Continue')
  await wait()
  expect(bubble()?.textContent).toContain('Pay 1,840.00 EUR')
})

test('Continue tells the page first: what covers it while nothing runs, the dock of a phone, is gone before the button is looked for', async () => {
  const goes: string[] = []
  const { page, told, press, bubble, wait } = stage(buttons, { goal: 'x', steps: [{ kind: 'navigate', path: '/bills' }, ...pay.steps] }, {
    onNavigate: (path: string) => goes.push(path),
    onStep: () => void nextTick(() => page.removeAttribute('inert')),
  })
  await wait()
  key(page.querySelector('button')!, 'Escape')
  await wait()
  page.setAttribute('inert', '')
  press('Continue')
  await wait()
  expect([told, goes]).toEqual([['stopped 1'], ['/bills']])
  expect(bubble()?.textContent).toContain('Pay 1,840.00 EUR')
})

test('a press on another control stops the plan, and nobody is told before the page has had it', async () => {
  // A test cannot make a trusted event: the listener is handed one.
  const listen = window.addEventListener
  const down: ((event: unknown) => void)[] = []
  window.addEventListener = ((type: string, heard: never, options: never) => { if (type === 'pointerdown') down.push(heard); listen.call(window, type, heard, options) }) as typeof listen
  const { page, told, bubble, wait } = stage(buttons, pay)
  await wait()
  window.addEventListener = listen
  const other = page.querySelector<HTMLElement>('[data-action="hold"]')!
  const before: string[][] = []
  other.addEventListener('click', () => before.push([...told]))
  for (const heard of down) heard({ type: 'pointerdown', isTrusted: true, pointerType: 'mouse', target: other })
  await wait()
  expect([told, bubble()?.textContent]).toEqual([[], expect.stringContaining('Take over')])
  other.click()
  await wait()
  expect([before, told]).toEqual([[[]], ['stopped 0']])
})

test('the person presses the button itself: the same answer counts, and a refused one is not done', async () => {
  const { page, told, asked, wait } = stage(buttons, pay)
  const button = page.querySelector('button')!
  const answer = answers(button)
  await wait()
  expect(asked).toEqual([true])
  button.click()
  await wait()
  expect([told, asked]).toEqual([[], [true, false]])
  answer('The bank did not take it.')
  await wait(300)
  expect(told).toEqual(['Pay now: The bank did not take it.'])
})

test('a pause, and a row that no key could press, bring their answer along', async () => {
  const row = '<ul><li data-action="open">Order 2612-0148</li></ul>'
  const steps: [DrivePlan['steps'][number], string][] = [[{ kind: 'pause', target: { action: 'open' }, say: 'Look at it.' }, 'Continue'], [{ kind: 'click', target: { action: 'open' } }, 'Order 2612-0148']]
  for (const [step, label] of steps) {
    const { page, told, press, wait, view } = stage(row, { goal: 'x', steps: [step] })
    let clicks = 0
    page.addEventListener('click', () => { clicks += 1 })
    await wait()
    press(label)
    await wait()
    expect([told, clicks]).toEqual([['done'], step.kind === 'click' ? 1 : 0])
    view.unmount()
    page.remove()
  }
})

test('another record under the ring while it asks: the question ends, and the yes to the old one is none to the new one', async () => {
  const { page, told, asked, wait } = stage('<div data-key="1"><button data-action="pay">Pay now</button></div>', pay)
  await wait()
  page.querySelector('[data-key]')!.setAttribute('data-key', '2')
  await wait(200)
  expect([told, asked]).toEqual([['The page changed while this waited for you. Look at it again first.'], [true, false]])
})

test('the same button drawn anew while it asks is asked about still', async () => {
  const { page, told, wait } = stage(buttons, pay)
  await wait()
  page.innerHTML = buttons
  await wait(200)
  page.querySelector('button')!.click()
  await wait()
  expect(told).toEqual(['done'])
})

test('another record under the button in the moment of the press: nothing reaches the page', async () => {
  const { page, told, wait } = stage('<div data-key="1"><button data-action="pay">Pay now</button></div>', pay)
  let paid = 0
  page.querySelector('button')!.addEventListener('click', () => { paid += 1 })
  await wait()
  page.querySelector('[data-key]')!.setAttribute('data-key', '2')
  page.querySelector('button')!.click()
  await wait()
  expect([paid, told]).toEqual([0, ['The page changed while this waited for you. Look at it again first.']])
})

test('a plan that names the words in a button hears its press by key, too', async () => {
  const { page, told, wait } = stage('<button data-action="pay"><span>Pay now</span></button>', { goal: 'x', steps: [{ kind: 'click', target: { selector: 'span' }, say: 'Pay?' }] })
  await wait()
  page.querySelector('button')!.click()
  await wait()
  expect(told).toEqual(['done'])
})

test('a field filled in and then changed by the person: the question no longer says what was written for the old value', async () => {
  const more: DrivePlan = { goal: 'x', steps: [{ kind: 'fill', target: { field: 'city' }, value: 'Fulda' }, { kind: 'pause', target: { field: 'city' }, say: 'Right?' }, { kind: 'click', target: { action: 'save' }, say: 'This adds Hartwig from Fulda.' }] }
  for (const own of ['Fulda', 'Kassel']) {
    const { page, bubble, press, wait, view } = stage(field, more)
    await wait()
    page.querySelector('input')!.value = own
    press('Continue')
    await wait()
    expect(bubble()?.textContent).toContain(own === 'Fulda' ? 'This adds Hartwig from Fulda. Press Save' : 'What was filled in has been changed since. Press Save')
    view.unmount()
    page.remove()
  }
})

test('the last step shows what has come of it: nothing is left to take over', async () => {
  const { bubble, wait } = stage(buttons, { goal: 'x', steps: [{ kind: 'spotlight', target: { action: 'pay' }, say: 'There it is.' }] }, { speed: 3 })
  await wait(200)
  expect(bubble()?.textContent).toContain('There it is.')
  expect(bubble()!.querySelectorAll('button')).toHaveLength(0)
})

test('what was refused at a button that has gone since still stands there in words', async () => {
  const { page, bubble, wait } = stage(buttons, pay)
  page.querySelector('button')!.addEventListener('click', () => { page.innerHTML = '<p role="alert">The bank did not take it.</p>' })
  await wait()
  page.querySelector('button')!.click()
  await wait(700)
  expect(bubble()?.textContent).toContain('The bank did not take it.')
})

test('taken over while the server answers: Continue waits for that answer and presses nothing twice', async () => {
  for (const refuses of [false, true]) {
    const { page, told, press, wait, cursor, view, bubble } = stage(buttons, pay)
    const button = page.querySelector('button')!
    const answer = answers(button)
    let paid = 0
    button.addEventListener('click', () => { paid += 1 })
    await wait()
    button.click()
    await wait()
    cursor.value!.stop()
    await wait()
    expect(told).toEqual(['stopped 0'])
    press('Continue')
    await wait()
    expect(bubble()?.textContent).toContain('the page has not answered yet')
    if (refuses) {
      cursor.value!.stop()
      expect(told).toEqual(['stopped 0', 'stopped 0'])
      await wait()
      press('Continue')
      await wait()
    }
    answer(refuses ? 'The bank did not take it.' : '')
    await wait(300)
    expect([paid, told]).toEqual([1, refuses ? ['stopped 0', 'stopped 0'] : ['stopped 0', 'done']])
    if (refuses) expect(bubble()?.textContent).toContain('Press Pay now if that is right.')
    view.unmount()
    page.remove()
  }
})

const field = '<label>City <input name="city"></label><button data-action="save">Save</button>'
const city: DrivePlan = { goal: 'x', steps: [{ kind: 'fill', target: { field: 'city' }, value: 'Fulda an der Fulda, Hessen, Germany', say: 'The city' }, { kind: 'click', target: { action: 'save' }, say: 'Save it?' }] }

test('Continue leaves what the person has written meanwhile, and takes up what they have not touched', async () => {
  for (const own of ['Kassel', '', undefined]) {
    const { page, told, bubble, press, wait, cursor, view } = stage(field, city, { speed: 2 })
    const input = page.querySelector('input')!
    await wait(200)
    cursor.value!.stop()
    await wait()
    expect(told).toEqual(['stopped 0'])
    expect(input.value.length).toBeLessThan(35)
    if (own !== undefined) input.value = own
    press('Continue')
    await wait(own === undefined ? 1200 : 200)
    expect(input.value).toBe(own ?? 'Fulda an der Fulda, Hessen, Germany')
    // The sentence of the plan was about the value it knew.
    if (own !== undefined) expect(bubble()?.textContent).toContain('What was filled in has been changed since. Press Save if that is right.')
    view.unmount()
    page.remove()
  }
})

test('a plan that is taken away while it runs leaves nothing: no Continue, and no word of having stopped', async () => {
  const { page, plan, told, bubble, wait, cursor } = stage(buttons, pay)
  let paid = 0
  page.addEventListener('click', () => { paid += 1 })
  await wait()
  plan.value = null
  await wait()
  cursor.value!.resume()
  await wait()
  expect([bubble(), told, paid]).toEqual([null, [], 0])
})

test('whoever takes the plan away says how it ended: no card stays', async () => {
  const { plan, bubble, wait, cursor } = stage(buttons, pay, { onStopped: () => { plan.value = null } })
  await wait()
  cursor.value!.stop()
  await wait()
  expect(bubble()).toBeNull()
})

test('a value the field does not have ends the plan with a sentence at the field', async () => {
  const { page, told, bubble, wait } = stage('<label>Country <select name="country"><option>Germany</option></select></label>', { goal: 'x', steps: [{ kind: 'fill', target: { field: 'country' }, value: 'Switzerland' }] })
  await wait()
  expect(told).toEqual(['Country has no option Switzerland.'])
  expect(bubble()?.textContent).toContain('Country has no option Switzerland.')
  expect(page.querySelector('select')!.value).toBe('Germany')
})

test('a server that refuses: the plan is not done, and its own words stand there', async () => {
  const { page, told, bubble, wait } = stage(buttons, pay)
  const button = page.querySelector('button')!
  const answer = answers(button)
  await wait()
  button.click()
  await wait()
  expect(told).toEqual([]) // not yet
  answer('The bank did not take it.')
  await wait(300)
  expect(told).toEqual(['Pay now: The bank did not take it.'])
  expect(bubble()?.textContent).toContain('The bank did not take it.')
})

test('once it has stopped Escape is the page\'s again, and takes the line away', async () => {
  const { page, bubble, wait } = stage(buttons, pay)
  await wait()
  const button = page.querySelector('button')!
  key(button, 'Escape')
  await wait()
  expect(bubble()?.textContent).toContain('Stopped')
  let heard = 0
  page.addEventListener('keydown', () => { heard += 1 })
  expect(key(button, 'Escape').defaultPrevented).toBe(false)
  await wait()
  expect([heard, bubble()]).toEqual([1, null])
})

test('whatever throws ends the plan with a sentence', async () => {
  const error = console.error
  console.error = () => undefined
  const { told, bubble, wait } = stage(buttons, { goal: 'x', steps: [{ kind: 'click', target: { selector: ':nonsense(' } }] })
  await wait()
  console.error = error
  expect(told).toEqual(['This step did not work here.'])
  expect(bubble()?.querySelectorAll('button')).toHaveLength(2) // Retry and the X
})

test('a plan goes to another page by itself, and leaves it to a page that listens', async () => {
  const goes: DrivePlan = { goal: 'x', steps: [{ kind: 'navigate', path: '/orders' }] }
  const alone = stage('', goes)
  await alone.wait()
  expect([alone.told, alone.view.router.currentRoute.value.fullPath]).toEqual([['done'], '/orders'])
  alone.view.unmount()
  const asked: string[] = []
  const heard = stage('', goes, { onNavigate: (path: string) => asked.push(path) })
  await heard.wait()
  expect([asked, heard.view.router.currentRoute.value.fullPath]).toEqual([['/orders'], '/'])
})

test.each([
  ['Opening the form', 'Opening the form. Press Pay now'],
  ['Pay it now?', 'Pay it now? Press Pay now'],
  ['This pays "Lindqvist Boats"', 'This pays "Lindqvist Boats". Press Pay now'],
])('what it says and what it asks for are two sentences: %s', async (say, text) => {
  const { bubble, wait } = stage(buttons, { goal: 'x', steps: [{ kind: 'click', target: { action: 'pay' }, say }] })
  await wait()
  expect(bubble()?.textContent).toContain(text)
})
