// AgentCursor mounted (D69, D108): what the pause rule reads from a real element, over the clicks a
// plan makes. The engine's own logic is in cursor.test.ts.
import { expect, test } from 'bun:test'
import { ref, shallowRef, type Component } from 'vue'
import { key, mount, settle } from '../../scripts/test/mount'
import type { DrivePlan, DriveStep, DriveTarget } from '../agent/types'
import AgentCursor from './AgentCursor.vue'

/** Runs one step against `html`; says what was clicked, whether the cursor waits for Go, and the error. */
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
  const view = mount(AgentCursor as Component, () => ({ plan: { goal: 'x', steps: [step] }, speed: 1000, onError: (message: string) => errors.push(message) }))
  await new Promise(resolve => setTimeout(resolve, 40)) // two waits of under 1 ms at this speed, and the page's answer
  await settle()
  // It waits when the bubble offers more than Take over.
  const go = document.querySelectorAll('.ui-spotlight__foot button').length === 2 && errors.length === 0
  view.unmount()
  page.remove()
  return { clicked, go, errors }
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
  const wait = async (ms = 60) => { await new Promise(resolve => setTimeout(resolve, ms)); await settle() }
  return { page, plan, told, asked, view, cursor, bubble, press, wait }
}
const pay: DrivePlan = { goal: 'x', steps: [{ kind: 'click', target: { action: 'pay' }, say: 'Pay 1,840.00 EUR to Lindqvist Boats?' }] }
const buttons = '<button data-action="pay">Pay now</button><button data-action="hold">Hold back</button>'

test('it asks with the name of the button itself, and presses it once the person agreed', async () => {
  const { page, told, bubble, press, wait } = stage(buttons, pay)
  let paid = 0
  page.addEventListener('click', () => { paid += 1 })
  await wait()
  expect(bubble()?.textContent).toContain('Pay 1,840.00 EUR to Lindqvist Boats?')
  expect(paid).toBe(0)
  press('Pay now')
  await wait()
  expect([paid, told]).toEqual([1, ['done']])
  expect(bubble()?.textContent).toContain('Done')
})

test('another plan while one waits: the question of the first is gone, its button does nothing', async () => {
  const { page, plan, bubble, press, wait } = stage(buttons, pay)
  const pressed: string[] = []
  page.addEventListener('click', event => pressed.push((event.target as HTMLElement).textContent!))
  await wait()
  plan.value = { goal: 'y', steps: [{ kind: 'click', target: { action: 'hold' }, say: 'Hold it back?' }] }
  await wait()
  expect(bubble()?.textContent).toContain('Hold it back?')
  press('Hold back')
  await wait()
  expect(pressed).toEqual(['Hold back'])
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

test('the person presses the button itself: the same answer counts, and a refused one is not done', async () => {
  const { page, told, asked, wait } = stage(buttons, pay)
  const button = page.querySelector('button')!
  button.addEventListener('click', () => {
    button.setAttribute('aria-busy', 'true')
    setTimeout(() => {
      button.removeAttribute('aria-busy')
      page.insertAdjacentHTML('beforeend', '<p role="alert">The bank did not take it.</p>')
    }, 100)
  })
  await wait()
  expect(asked).toEqual([true])
  button.click()
  await wait(30)
  expect([told, asked]).toEqual([[], [true, false]])
  await wait(300)
  expect(told).toEqual(['Pay now: The bank did not take it.'])
})

test('one filled button leads: beside a filled one the answer in the line is not filled', async () => {
  for (const [variant, own] of [['primary', 'secondary'], ['secondary', 'primary']]) {
    const { bubble, wait, view, page } = stage(`<button data-variant="${variant}" data-action="pay">Pay now</button>`, pay)
    await wait()
    expect(bubble()?.querySelector('[data-answer]')?.getAttribute('data-variant')).toBe(own)
    view.unmount()
    page.remove()
  }
})

const field = '<label>City <input name="city"></label><button data-action="save">Save</button>'
const city: DrivePlan = { goal: 'x', steps: [{ kind: 'fill', target: { field: 'city' }, value: 'Fulda an der Fulda, Hessen, Germany', say: 'The city' }, { kind: 'click', target: { action: 'save' }, say: 'Save it?' }] }

test('Continue leaves what the person has written meanwhile, and takes up what they have not touched', async () => {
  for (const own of ['Kassel', undefined]) {
    const { page, told, bubble, press, wait, cursor, view } = stage(field, city, { speed: 1 })
    const input = page.querySelector('input')!
    await wait(300)
    cursor.value!.stop()
    await wait()
    expect(told).toEqual(['stopped 0'])
    expect(input.value.length).toBeLessThan(35)
    if (own) input.value = own
    press('Continue')
    await wait(own ? 200 : 2200)
    expect(input.value).toBe(own ?? 'Fulda an der Fulda, Hessen, Germany')
    if (own) expect(bubble()?.textContent).toContain('Save it?')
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
  const { page, told, bubble, press, wait } = stage(buttons, pay)
  const button = page.querySelector('button')!
  button.addEventListener('click', () => {
    button.setAttribute('aria-busy', 'true')
    setTimeout(() => {
      button.removeAttribute('aria-busy')
      page.insertAdjacentHTML('beforeend', '<p role="alert">The bank did not take it.</p>')
    }, 150)
  })
  await wait()
  press('Pay now')
  await wait()
  expect(told).toEqual([]) // not yet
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
