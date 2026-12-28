// Tour mounted: what moves it on, what it says when the target is not there, that it goes to other
// pages, comes back after its page went away, and does not start over when the page renders again.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { h, ref, type Component } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { key, mount, settle } from '../../../scripts/test/mount'
import type { DrivePlan, DriveStep, DriveTarget } from '../../agent/types'
import Tour from './Tour.vue'
import { outlineOf, tourSeen } from './tour'

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const { showPopover } = HTMLElement.prototype
beforeEach(() => { HTMLElement.prototype.showPopover = function () { this.removeAttribute('popover') } })
afterEach(() => { HTMLElement.prototype.showPopover = showPopover })

const at = (id: string): DriveTarget => ({ selector: `#${id}` })
const press = (id: string, say = `press ${id}`): DriveStep => ({ kind: 'click', target: at(id), say })
const look = (id: string, say = `look ${id}`): DriveStep => ({ kind: 'spotlight', target: at(id), say })
const type = (id: string, value: string): DriveStep => ({ kind: 'fill', target: at(id), value, say: `type ${id}` })

function stage(html: string, steps: DriveStep[], more: Record<string, unknown> = {}) {
  const page = document.createElement('div')
  page.innerHTML = html
  document.body.append(page)
  const heard: string[] = []
  const plan = ref<DrivePlan | null>({ goal: 'x', steps })
  let router: Router | undefined
  const Page = { inheritAttrs: false, setup(_: unknown, { attrs }: { attrs: Record<string, unknown> }) { router = useRouter(); return () => h(Tour as Component, attrs) } }
  const view = mount(Page as Component, () => ({ plan: plan.value, onStep: (index: number) => heard.push(`step ${index}`), onDone: () => heard.push('done'), onClose: (index: number) => heard.push(`close ${index}`), ...more }))
  return { heard, plan, page, router: () => router!, by: (id: string) => page.querySelector<HTMLInputElement>(`#${id}`)!, end: () => { view.unmount(); page.remove() } }
}
const words = () => document.querySelector('.ui-spotlight__text')?.textContent
const button = (name: string) => [...document.querySelectorAll<HTMLElement>('.ui-spotlight__bubble button')].find(each => (each.getAttribute('aria-label') ?? each.textContent)?.trim() === name)
const buttons = () => [...document.querySelectorAll<HTMLElement>('.ui-spotlight__foot button')].map(each => each.textContent?.trim())

test('a press on the target goes on, and so does a value in the field; the last one ends it', async () => {
  const { heard, by, end } = stage('<button id="a" type="button">A</button><input id="b">', [press('a'), type('b', 'x')])
  await wait(40)
  expect(words()).toBe('press a')
  expect(buttons()).toEqual(['Skip'])
  by('a').click()
  await wait(460)
  expect(words()).toBe('type b')
  expect(buttons()).toEqual(['Back', 'Skip'])
  by('b').value = 'something else'
  by('b').dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
  expect(buttons()).toEqual(['Back', 'Done'])
  by('b').dispatchEvent(new Event('change', { bubbles: true }))
  await wait(460)
  expect(heard).toEqual(['step 0', 'step 1', 'done'])
  end()
})

test('a form that sends the person back keeps the tour at its button and says why', async () => {
  const { heard, by, end } = stage('<form><input id="n" name="Name" required><button id="s">Save</button></form>', [press('s'), look('n')])
  await wait(40)
  by('n').form!.addEventListener('submit', event => event.preventDefault())
  by('s').click()
  await wait(460)
  expect(heard).toEqual(['step 0'])
  expect(words()).toStartWith('Name: ')
  by('n').value = 'Ada'
  by('s').click()
  await wait(460)
  expect(heard).toEqual(['step 0', 'step 1'])
  end()
})

test('they found another way: the next target is there now', async () => {
  const { heard, page, end } = stage('<button id="open" type="button">Open</button>', [press('open'), look('panel')])
  await wait(40)
  page.insertAdjacentHTML('beforeend', '<div id="panel">Panel</div>')
  await wait(700)
  expect(heard).toEqual(['step 0', 'step 1'])
  end()
})

test('a target that goes away can be left out, and Back leads to what can be shown', async () => {
  const { by, heard, end } = stage('<button id="a" type="button">A</button><button id="b" type="button">B</button><p id="c">C</p>', [look('a'), press('b'), look('c')])
  await wait(40)
  button('Next')!.click()
  await wait(40)
  by('b').remove()
  await wait(480)
  expect(words()).toBe('This is not on the page yet.')
  expect(buttons()).toEqual(['Back', 'Skip'])
  button('Back')!.click()
  await wait(40)
  expect(words()).toBe('look a')
  expect(heard).toEqual(['step 0', 'step 1', 'step 0'])
  end()
})

test('it goes to the page a stop stands on, and waits without a button until something is there', async () => {
  const { page, end } = stage('<p id="a">A</p>', [look('a'), { kind: 'navigate', path: '/orders' }, { kind: 'wait', target: at('b'), say: 'The answer is on its way.' }, look('b')])
  await wait(40)
  button('Next')!.click()
  await wait(500)
  expect(words()).toBe('The answer is on its way.')
  expect(buttons()).toEqual(['Back'])
  page.insertAdjacentHTML('beforeend', '<p id="b">B</p>')
  await wait(120)
  expect(words()).toBe('look b')
  end()
})

test('the arrows are Next and Back, Escape leaves', async () => {
  const { heard, end } = stage('<p id="a">A</p><p id="b">B</p>', [look('a'), look('b')])
  await wait(40)
  const bubble = document.querySelector('.ui-spotlight__bubble')!
  key(bubble, 'ArrowRight')
  await wait(40)
  key(bubble, 'ArrowLeft')
  await wait(40)
  key(bubble, 'Escape')
  expect(heard).toEqual(['step 0', 'step 1', 'step 0', 'close 0'])
  end()
})

test('other words do not start it over, another plan does', async () => {
  const { heard, plan, end } = stage('<p id="a">A</p><p id="b">B</p>', [look('a'), look('b')])
  await wait(40)
  button('Next')!.click()
  await wait(40)
  plan.value = { goal: 'x', steps: [look('a', 'sieh a'), look('b', 'sieh b')] }
  await wait(40)
  expect(words()).toBe('sieh b')
  expect(heard).toEqual(['step 0', 'step 1'])
  plan.value = { goal: 'x', steps: [look('b')] }
  await wait(40)
  expect(heard).toEqual(['step 0', 'step 1', 'step 0'])
  end()
})

test('remembered: it goes on where it was, and once left it is known', async () => {
  const steps = [look('a'), look('b')]
  const first = stage('<p id="a">A</p><p id="b">B</p>', steps, { remember: 'orders' })
  await wait(40)
  button('Next')!.click()
  await wait(40)
  first.end()
  const second = stage('<p id="a">A</p><p id="b">B</p>', steps, { remember: 'orders' })
  await wait(40)
  expect(words()).toBe('look b')
  expect(tourSeen('orders')).toBe(false)
  button('Leave the tour')!.click()
  await settle()
  expect(second.heard).toEqual(['step 1', 'close 1'])
  expect(tourSeen('orders')).toBe(true)
  second.end()
})

test('where a press leads is left alone, and Back opens the page of before', async () => {
  const { by, router, end } = stage('<button id="a" type="button">A</button><p id="b">B</p>', [{ kind: 'navigate', path: '/orders' }, press('a'), look('b')])
  by('a').addEventListener('click', () => { void router().push('/orders/12') })
  await wait(40)
  expect(router().currentRoute.value.fullPath).toBe('/orders')
  by('a').click()
  await wait(460)
  expect(words()).toBe('look b')
  expect(router().currentRoute.value.fullPath).toBe('/orders/12')
  button('Back')!.click()
  await wait(40)
  expect(router().currentRoute.value.fullPath).toBe('/orders')
  end()
})

test.each(['button', 'arrow'])('taken up on another page it does not pull the person away, it offers the way: by %s', async (way) => {
  sessionStorage.setItem('ui.tour.way', JSON.stringify({ outline: outlineOf({ goal: 'x', steps: [look('late')] }), index: 0, path: '/orders' }))
  const { router, end } = stage('', [look('late')], { remember: 'way' })
  await wait(460)
  expect(words()).toBe('This is on another page.')
  expect(router().currentRoute.value.fullPath).toBe('/')
  if (way === 'button') button('Take me there')!.click()
  else key(document.querySelector('.ui-spotlight__bubble')!, 'ArrowRight')
  await wait(40)
  expect(router().currentRoute.value.fullPath).toBe('/orders')
  end()
})

test('for a demonstration the button does the step; a closing word offers the start again', async () => {
  const { heard, by, end } = stage('<input id="b"><button id="a" type="button">A</button>', [type('b', 'x'), press('a')], { acts: true, closing: 'That was it.' })
  let presses = 0
  by('a').addEventListener('click', () => { presses += 1 })
  await wait(40)
  button('Do it for me')!.click()
  await wait(560)
  expect(by('b').value).toBe('x')
  button('Do it for me')!.click()
  await wait(560)
  expect(presses).toBe(1)
  expect(words()).toBe('That was it.')
  button('From the start')!.click()
  await wait(40)
  expect(words()).toBe('type b')
  expect(heard).toEqual(['step 0', 'step 1', 'step 0'])
  end()
})

/** A button that opens a form with two fields, as a dialog would: closed it is off the page. */
function shop(steps: DriveStep[]) {
  const all = stage('<p id="list">List</p><button id="open" type="button">New</button>', steps)
  const form = () => all.page.querySelector('form')
  all.by('open').addEventListener('click', () => {
    all.page.insertAdjacentHTML('beforeend', '<form><input id="name" name="name"><input id="city" name="city"><button id="save">Save</button><button id="cancel" type="button">Cancel</button></form>')
    form()!.addEventListener('submit', event => { event.preventDefault(); form()!.remove(); all.page.insertAdjacentHTML('beforeend', '<p id="row">There it is</p>') })
    all.by('cancel').addEventListener('click', () => form()!.remove())
  })
  const write = (id: string, value: string) => { all.by(id).focus(); all.by(id).value = value; all.by(id).dispatchEvent(new Event('input', { bubbles: true })) }
  return { ...all, form, write }
}
const whole = [press('open'), type('name', 'x'), type('city', 'y'), press('save'), look('row')]

test('Enter in a field goes on to the next one and does not send the half of the form', async () => {
  const { heard, by, write, form, end } = shop(whole)
  await wait(40)
  by('open').click()
  await wait(460)
  write('name', 'Hartwig')
  expect(key(by('name'), 'Enter').defaultPrevented).toBe(true)
  await wait(60)
  expect([heard.at(-1), words()]).toEqual(['step 2', 'type city'])
  expect(form()).not.toBeNull()
  write('city', 'Fulda')
  key(by('city'), 'Enter')
  await wait(60)
  // The last one leads to the button, where Enter presses it.
  expect([heard.at(-1), document.activeElement === by('save')]).toEqual(['step 3', true])
  end()
})

test('they send the form by themselves: the tour is behind it, not at a field that has gone', async () => {
  const { heard, by, form, end } = shop(whole)
  await wait(40)
  by('open').click()
  await wait(460)
  form()!.requestSubmit()
  await wait(560)
  expect([heard.at(-1), words()]).toEqual(['step 4', 'look row'])
  end()
})

test('they close what a press had opened: the tour goes back to that press', async () => {
  const { heard, by, end } = shop(whole)
  await wait(40)
  by('open').click()
  await wait(460)
  by('cancel').click()
  await wait(560)
  expect([heard.at(-1), words()]).toEqual(['step 0', 'press open'])
  end()
})

test('they go ahead of the tour to another page: it follows', async () => {
  const { heard, page, router, end } = stage('<p id="a">A</p>', [look('a'), press('go'), look('b')])
  await wait(40)
  page.innerHTML = '<p id="b">B</p>'
  void router().push('/orders')
  await wait(560)
  expect([heard.at(-1), words()]).toEqual(['step 2', 'look b'])
  end()
})

test('a server that takes its time and then refuses: the tour waits, and stays', async () => {
  const { heard, by, page, end } = stage('<button id="pay" type="button">Pay</button><p id="done">Done</p>', [press('pay'), look('done')])
  await wait(40)
  let answer = 'The bank did not take it.'
  by('pay').addEventListener('click', () => {
    by('pay').setAttribute('aria-busy', 'true')
    setTimeout(() => { by('pay').removeAttribute('aria-busy'); if (answer) page.insertAdjacentHTML('beforeend', `<p role="alert">${answer}</p>`) }, 600)
  })
  by('pay').click()
  await wait(520)
  expect(heard).toEqual(['step 0'])
  await wait(320)
  expect([heard.length, words()]).toEqual([1, 'Pay: The bank did not take it.'])
  answer = ''
  by('pay').click()
  await wait(900)
  expect(heard).toEqual(['step 0', 'step 1'])
  end()
})

test('while the server thinks nothing can be passed over; its No still arrives', async () => {
  const { heard, by, end } = stage('<div id="room"><button id="s" type="button">Save</button></div>', [press('s'), look('s')])
  by('s').addEventListener('click', () => {
    by('s').setAttribute('aria-busy', 'true')
    setTimeout(() => {
      by('s').removeAttribute('aria-busy')
      by('room').insertAdjacentHTML('beforeend', '<p role="alert">The year is closed.</p>')
    }, 1100)
  })
  await wait(40)
  by('s').click()
  await wait(100)
  button('Skip')?.click()
  await wait(700)
  expect([words(), buttons()]).toEqual(['One moment, the page has not answered yet.', []])
  await wait(700)
  expect([words(), heard]).toEqual(['Save: The year is closed.', ['step 0']])
  end()
})

test('Do it for me does it once, and a tour that was left hears nothing of the answer', async () => {
  const { heard, by, end } = stage('<button id="s" type="button">Save</button>', [press('s')], { acts: true })
  let saved = 0
  by('s').addEventListener('click', () => {
    saved += 1
    by('s').setAttribute('aria-busy', 'true')
    setTimeout(() => by('s').removeAttribute('aria-busy'), 300)
  })
  await wait(40)
  const act = button('Do it for me')!
  act.click()
  act.click()
  await wait(50)
  act.click()
  expect(saved).toBe(1)
  key(document.body, 'Escape')
  await wait(900)
  expect(heard).toEqual(['step 0', 'close 0'])
  end()
})

test('a form that refuses leads back to the field it means, and on from there', async () => {
  const { page, heard, by, end } = stage('<form><input id="a" name="a" required><input id="b" name="b" required><button id="s">Save</button></form>', [type('a', 'x'), type('b', 'y'), press('s')])
  page.addEventListener('submit', event => event.preventDefault())
  await wait(40)
  // The page insists on this one: passing over it would only end in its complaint.
  expect(buttons()).toEqual([])
  by('a').value = 'x'
  by('a').dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
  button('Next')!.click()
  await wait(60)
  by('a').value = ''
  by('b').value = 'y'
  by('b').dispatchEvent(new Event('change', { bubbles: true }))
  await wait(460)
  expect(words()).toBe('press s')
  by('s').click()
  await wait(520)
  expect([words(), heard]).toEqual(['type a', ['step 0', 'step 1', 'step 2', 'step 0']])
  end()
})

test('a tick that is to be taken away counts once it is away; a switch too', async () => {
  const { heard, by, end } = stage('<input id="t" type="checkbox" checked><button id="w" type="button" role="switch" aria-checked="true">Mail</button>', [type('t', 'false'), type('w', 'false')])
  by('w').addEventListener('click', () => by('w').setAttribute('aria-checked', 'false'))
  await wait(40)
  expect(buttons()).toEqual(['Skip'])
  by('t').click()
  await wait(460)
  expect(heard).toEqual(['step 0', 'step 1'])
  by('w').click()
  await wait(460)
  expect(heard).toEqual(['step 0', 'step 1', 'done'])
  end()
})

test('Enter in an empty field in the middle of a form sends nothing and goes nowhere', async () => {
  const { heard, by, end } = stage('<form><input id="a"><input id="b"><button id="s">Save</button></form>', [type('a', 'x'), type('b', 'y')])
  await wait(40)
  by('a').focus()
  expect(key(by('a'), 'Enter').defaultPrevented).toBe(true)
  await wait(460)
  expect(heard).toEqual(['step 0'])
  end()
})

test('one stop alone is a hint: no count, and a button that says so', async () => {
  const { end } = stage('<input id="a">', [type('a', 'x')])
  await wait(40)
  expect([buttons(), document.querySelector('.ui-spotlight__count')]).toEqual([['Got it'], null])
  end()
})

test('taken up on another page where something like the target stands: it says so and does not go on there', async () => {
  sessionStorage.setItem('ui.tour.twin', JSON.stringify({ outline: outlineOf({ goal: 'x', steps: [press('save'), look('row')] }), index: 0, path: '/orders' }))
  const { heard, by, router, end } = stage('<button id="save" type="button">Save</button><p id="row">Row</p>', [press('save'), look('row')], { remember: 'twin' })
  await wait(60)
  expect([words(), buttons()]).toEqual(['This is on another page.', ['Take me there']])
  by('save').click()
  await wait(460)
  expect(heard).toEqual(['step 0'])
  await router().push('/orders')
  await wait(500)
  expect(words()).toBe('press save')
  end()
})

test('Do it for me: a button that is out of use is no step done, and the agent\'s own are not pressed', async () => {
  for (const [html, says] of [['<button id="s" type="button" aria-disabled="true">Save</button>', 'Save is not available right now.'], ['<div data-agent-ui><button id="s" type="button">Approve</button></div>', 'The assistant does not press its own buttons.']] as const) {
    const { heard, by, end } = stage(html, [press('s')], { acts: true })
    let presses = 0
    by('s').addEventListener('click', () => { presses += 1 })
    await wait(40)
    button('Do it for me')!.click()
    await wait(560)
    expect([words(), presses, heard]).toEqual([says, 0, ['step 0']])
    end()
  }
})

test('while the page answers there is no way back either, by the arrow neither: its No is still heard', async () => {
  const { heard, by, page, end } = stage('<p id="a">A</p><button id="s" type="button">Save</button>', [look('a'), press('s')])
  by('s').addEventListener('click', () => {
    by('s').setAttribute('aria-busy', 'true')
    setTimeout(() => { by('s').removeAttribute('aria-busy'); page.insertAdjacentHTML('beforeend', '<p role="alert">The year is closed.</p>') }, 300)
  })
  await wait(40)
  button('Next')!.click()
  await wait(60)
  by('s').click()
  await wait(20)
  key(document.querySelector('.ui-spotlight__bubble')!, 'ArrowLeft')
  button('Back')?.click()
  await wait(600)
  expect([words(), heard]).toEqual(['Save: The year is closed.', ['step 0', 'step 1']])
  end()
})

test('two waits for the same thing pass one after the other', async () => {
  const { heard, page, end } = stage('', [{ kind: 'wait', target: at('b'), say: 'It is on its way.' }, { kind: 'wait', target: at('b'), say: 'Almost.' }, look('b')])
  await wait(40)
  page.insertAdjacentHTML('beforeend', '<p id="b">B</p>')
  await wait(200)
  expect([heard.at(-1), words()]).toEqual(['step 2', 'look b'])
  end()
})

test('Back never leads past a form that was sent: what lies before it is done', async () => {
  const { by, write, end } = shop(whole)
  await wait(40)
  by('open').click()
  await wait(460)
  write('name', 'Hartwig')
  key(by('name'), 'Enter')
  await wait(60)
  write('city', 'Fulda')
  key(by('city'), 'Enter')
  await wait(60)
  by('save').click()
  await wait(560)
  expect([words(), buttons()]).toEqual(['look row', ['Done']])
  end()
})
