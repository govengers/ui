// Tour mounted: what moves it on, what it says when the target is not there, that it goes to other
// pages, comes back after its page went away, and does not start over when the page renders again.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { h, ref, type Component } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { answers, key, mount, settle, wait } from '../../../scripts/test/mount'
import type { DrivePlan, DriveStep, DriveTarget } from '../../agent/types'
import Tour from './Tour.vue'
import { outlineOf, tourSeen } from './tour'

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

test('the last press opens another page: the card goes with its target, and does not look for a next step', async () => {
  const { heard, by, end } = stage('<button id="a" type="button">A</button>', [press('a')])
  await wait(40)
  const own = by('a')
  const answer = answers(own)
  own.click()
  own.id = 'gone'
  await wait(640)
  // On a loaded machine it is later than that, and the card says that the page still answers.
  expect([undefined, 'One moment, the page has not answered yet.']).toContain(words())
  expect(heard).toEqual(['step 0'])
  answer()
  await wait(100)
  expect(heard).toEqual(['step 0', 'done'])
  end()
})

test('what a press took away is not looked for while the tour is still on the page it leaves', async () => {
  const { heard, by, page, router, end } = stage('<button id="a" type="button">A</button>', [press('a'), { kind: 'navigate', path: '/later' }, press('b')])
  await wait(40)
  by('a').addEventListener('click', () => by('a').remove())
  by('a').click()
  await wait(1100)
  expect([words(), heard, router().currentRoute.value.path]).toEqual([undefined, ['step 0'], '/'])
  page.insertAdjacentHTML('beforeend', '<button id="b" type="button">B</button>')
  await wait(700)
  expect([words(), router().currentRoute.value.path]).toEqual(['press b', '/later'])
  end()
})

test('a message that is sent leaves its field empty: the tour goes past its button, whoever pressed what', async () => {
  for (const by of ['Enter', 'the button']) {
    const { heard, by: one, end } = stage('<form><textarea id="m"></textarea><button id="s">Send</button></form><p id="r">Sent</p>', [type('m', 'x'), press('s'), look('r')])
    one('m').form!.addEventListener('submit', event => event.preventDefault())
    await wait(40)
    one('m').value = 'Hello'
    one('m').dispatchEvent(new Event('input', { bubbles: true }))
    // The page takes it a moment later, as a server that answers.
    setTimeout(() => { one('m').value = '' }, 60)
    if (by === 'the button') { one('m').dispatchEvent(new Event('change', { bubbles: true })); one('s').click() }
    await wait(700)
    expect([by, words(), heard]).toEqual([by, 'look r', ['step 0', 'step 2']])
    end()
  }
})

/** A search over the page: Enter in its field opens the first result, as a press on it does. */
function search() {
  const steps: DriveStep[] = [press('find'), type('q', 'rev D'), { kind: 'click', target: at('hit'), until: { selector: '#plan' }, say: 'open the first' }]
  const all = stage('<button id="find" type="button">Find</button>', steps)
  const pick = () => { all.page.querySelector('#box')!.remove(); setTimeout(() => all.page.insertAdjacentHTML('beforeend', '<p id="plan">The plan</p>'), 120) }
  all.by('find').addEventListener('click', () => {
    all.page.insertAdjacentHTML('beforeend', '<div id="box"><input id="q"><button id="hit" type="button">The first</button></div>')
    all.by('hit').addEventListener('click', pick)
    all.by('q').addEventListener('keydown', (event) => { if (event.key === 'Enter') pick() })
  })
  const write = (value: string) => { all.by('q').value = value; all.by('q').dispatchEvent(new Event('input', { bubbles: true })) }
  return { ...all, write }
}

test('exactly what was asked for goes on by itself: nobody leaves the field of a search before they see what it found', async () => {
  const { heard, by, write, end } = search()
  await wait(40)
  by('find').click()
  await wait(460)
  write('rev')
  await wait(500)
  expect(words()).toBe('type q')
  write('Rev D')
  await wait(500)
  expect([words(), heard]).toEqual(['open the first', ['step 0', 'step 1', 'step 2']])
  end()
})

test.each([0, 700])('the result opened with Enter is the last press done: the tour ends and does not ask for the search again (%d ms after the last letter)', async (pause) => {
  const { heard, by, write, end } = search()
  await wait(40)
  by('find').click()
  await wait(460)
  write('rev D')
  await wait(pause)
  key(by('q'), 'Enter')
  await wait(1600)
  expect([heard.filter((each) => each === 'step 0').length, heard.at(-1)]).toEqual([1, 'done'])
  end()
})

test('the search closed without a choice is asked for again', async () => {
  const { heard, by, page, end } = search()
  await wait(40)
  by('find').click()
  await wait(460)
  page.querySelector('#box')!.remove()
  await wait(1400)
  expect([words(), heard]).toEqual(['press find', ['step 0', 'step 1', 'step 0']])
  end()
})

test('something without a button is done by hand or by keys, and is done when it is there', async () => {
  const move = (n: number): DriveStep => ({ kind: 'keys', target: at('card'), keys: ['Space', 'ArrowRight', 'Space'], until: { selector: `ul[data-at="${n}"] #card` }, say: `move ${n}` })
  const { heard, by, page, end } = stage('<ul data-at="0"><li id="card" tabindex="0">Card</li></ul>', [move(1), move(2)], { acts: true })
  const list = page.querySelector('ul')!
  by('card').addEventListener('keydown', ({ key: pressed }) => { if (pressed === 'ArrowRight') list.dataset['at'] = String(Number(list.dataset['at']) + 1) })
  await wait(40)
  expect([words(), buttons()]).toEqual(['move 1', ['Do it for me']])
  // A press on it is not what was asked for, and in the hand it is not there yet.
  by('card').click()
  list.dataset['at'] = '1'
  by('card').dataset['lifted'] = 'pointer'
  await wait(700)
  expect(heard).toEqual(['step 0'])
  delete by('card').dataset['lifted']
  await wait(700)
  // What was moved is there: going back to it would only come forward again.
  expect([words(), buttons()]).toEqual(['move 2', ['Do it for me']])
  button('Do it for me')!.click()
  await wait(1700)
  expect([list.dataset['at'], heard]).toEqual(['2', ['step 0', 'step 1', 'done']])
  end()
})

test('what the keys could not do can still be done by hand', async () => {
  const { heard, page, end } = stage('<ul data-at="0"><li id="card" tabindex="0">Card</li></ul>', [{ kind: 'keys', target: at('card'), keys: ['Space'], until: { selector: 'ul[data-at="1"] #card' }, say: 'move' }], { acts: true })
  await wait(40)
  button('Do it for me')!.click()
  await wait(4200)
  // What to do is still said.
  expect([heard, words()]).toEqual([['step 0'], 'The keys did not get it there. move'])
  page.querySelector('ul')!.dataset['at'] = '1'
  await wait(700)
  expect(heard).toEqual(['step 0', 'done'])
  end()
}, 10_000)

test('put in the wrong place by hand, it is brought back and then where it belongs', async () => {
  const { heard, by, page, end } = stage('<ul data-at="3"><li id="card" tabindex="0">Card</li></ul>', [{ kind: 'keys', target: at('card'), from: { selector: 'ul[data-at="0"] #card' }, keys: ['ArrowRight'], until: { selector: 'ul[data-at="1"] #card' }, say: 'move' }], { acts: true })
  const list = page.querySelector('ul')!
  by('card').addEventListener('keydown', ({ key: pressed }) => { if (pressed === 'ArrowRight') list.dataset['at'] = String(Number(list.dataset['at']) + 1) })
  const takeBack = (event: KeyboardEvent): void => { if (event.key === 'z') { event.preventDefault(); list.dataset['at'] = '0' } }
  document.addEventListener('keydown', takeBack)
  await wait(40)
  button('Do it for me')!.click()
  await wait(1100)
  document.removeEventListener('keydown', takeBack)
  expect([list.dataset['at'], heard]).toEqual(['1', ['step 0', 'done']])
  end()
})

test('what was done stays in sight a while before the tour leaves the page it was done on', async () => {
  const { by, router, end } = stage('<button id="a" type="button">A</button><button id="b" type="button">B</button>', [press('a'), { kind: 'navigate', path: '/later' }, press('b')])
  await wait(40)
  by('a').click()
  await wait(700)
  expect([router().currentRoute.value.path, words()]).toEqual(['/', 'press a'])
  await wait(1000)
  expect([router().currentRoute.value.path, words()]).toEqual(['/later', 'press b'])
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

test('what a press changes is not told at the stop it leaves: the words stay until the next one', async () => {
  const { plan, by, end } = stage('<button id="a" type="button">A</button><button id="b" type="button">B</button>', [press('a', '3 are open'), press('b', '3 are left')])
  const told: (string | null | undefined)[] = []
  await wait(40)
  by('a').addEventListener('click', () => { plan.value = { goal: 'x', steps: [press('a', '0 are open'), press('b', '0 are left')] } })
  by('a').click()
  for (let at = 0; at < 6; at += 1) { await wait(50); told.push(words()) }
  expect(new Set(told)).toEqual(new Set(['3 are open']))
  await wait(260)
  expect(words()).toBe('0 are left')
  plan.value = { goal: 'x', steps: [press('a', '0 are open'), press('b', '5 are left')] }
  await wait(40)
  expect(words()).toBe('5 are left')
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

test('Back never leads to a press that took its button along: a request that was approved, also from another page', async () => {
  const { by, page, router, end } = stage('<button id="a" type="button">Approve</button><p id="b">B</p>', [{ kind: 'navigate', path: '/orders' }, press('a'), { kind: 'navigate', path: '/board' }, look('b')], { acts: true })
  by('a').addEventListener('click', () => { by('a').remove() })
  await wait(40)
  button('Do it for me')!.click()
  await wait(1700)
  expect([words(), buttons(), router().currentRoute.value.fullPath]).toEqual(['look b', ['Done'], '/board'])
  key(button('Done')!, 'ArrowLeft')
  await wait(40)
  expect([words(), page.querySelector('#a')]).toEqual(['look b', null])
  end()
})

test('nor where the page went on to the next record in the same moment; a row that is only out of sight is still there', async () => {
  const back = async (press_: (button: HTMLElement) => void): Promise<string[]> => {
    const { by, router, end } = stage('<button id="a" type="button">Approve</button><p id="b">B</p>', [{ kind: 'navigate', path: '/orders?id=1' }, press('a'), { kind: 'navigate', path: '/board' }, look('b')], { acts: true })
    by('a').addEventListener('click', () => { press_(by('a')); void router().push('/orders?id=2') })
    await wait(40)
    button('Do it for me')!.click()
    await wait(1700)
    const offered = buttons()
    end()
    return offered
  }
  expect(await back((button) => button.remove())).toEqual(['Done'])
  expect(await back((button) => { button.style.display = 'none' })).toEqual(['Back', 'Done'])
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
  const { heard, by, end } = stage('<button id="pay" type="button">Pay</button><p id="done">Done</p>', [press('pay'), look('done')])
  await wait(40)
  const answer = answers(by('pay'))
  by('pay').click()
  await wait(520)
  expect(heard).toEqual(['step 0'])
  answer('The bank did not take it.')
  await wait(300)
  expect([heard.length, words()]).toEqual([1, 'Pay: The bank did not take it.'])
  by('pay').click()
  await wait(40)
  answer()
  await wait(500)
  expect(heard).toEqual(['step 0', 'step 1'])
  end()
})

test('while the server thinks nothing can be passed over; its No still arrives', async () => {
  const { heard, by, end } = stage('<div id="room"><button id="s" type="button">Save</button></div>', [press('s'), look('s')])
  const answer = answers(by('s'))
  await wait(40)
  by('s').click()
  await wait(100)
  button('Skip')?.click()
  await wait(700)
  expect([words(), buttons()]).toEqual(['One moment, the page has not answered yet.', []])
  answer('The year is closed.')
  await wait(300)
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
  const { heard, by, end } = stage('<p id="a">A</p><button id="s" type="button">Save</button>', [look('a'), press('s')])
  const answer = answers(by('s'))
  await wait(40)
  button('Next')!.click()
  await wait(60)
  by('s').click()
  await wait(20)
  key(document.querySelector('.ui-spotlight__bubble')!, 'ArrowLeft')
  button('Back')?.click()
  await wait(100)
  answer('The year is closed.')
  await wait(500)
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

test('Skip leads past what only the skipped press would have opened; where nothing lies beyond there is no Skip', async () => {
  const { heard, by, end } = stage('<button id="open" type="button">Open</button><p id="list">List</p>', [press('open'), type('name', 'x'), look('list'), press('open', 'once more'), look('row')])
  await wait(40)
  expect(buttons()).toEqual(['Skip'])
  button('Skip')!.click()
  await wait(60)
  expect(words()).toBe('look list')
  button('Next')!.click()
  await wait(60)
  expect([words(), buttons()]).toEqual(['once more', ['Back']])
  expect(by('open')).toBeTruthy()
  expect(heard).toEqual(['step 0', 'step 2', 'step 3'])
  end()
})

test('a tour that begins at a field leaves the focus in it', async () => {
  const { by, end } = stage('<input id="a">', [type('a', 'x'), look('a')])
  await wait(80)
  expect(document.activeElement).toBe(by('a'))
  end()
})

test('while a press is on its way the buttons of the card say that they are off', async () => {
  const { by, end } = stage('<button id="s" type="button">Save</button><p id="a">A</p>', [press('s'), look('a')])
  await wait(40)
  by('s').click()
  await wait(20)
  expect(button('Skip')!.matches(':disabled, [aria-disabled="true"]')).toBe(true)
  end()
})

test('left while it chooses for the person: nothing is chosen any more', async () => {
  for (const leaves of [false, true]) {
    const { by, page, end } = stage('<div><button id="p" name="status" type="button" aria-haspopup="listbox" aria-expanded="false">Status: Open</button><div role="listbox"></div></div>', [type('p', 'Closed')], { acts: true })
    let chosen = 0
    by('p').addEventListener('click', () => {
      by('p').setAttribute('aria-expanded', 'true')
      setTimeout(() => {
        page.querySelector('[role="listbox"]')!.innerHTML = '<div role="option" data-value="closed">Closed</div>'
        page.querySelector('[role="option"]')!.addEventListener('click', () => { chosen += 1 })
      }, 30)
    })
    await wait(40)
    button('Do it for me')!.click()
    if (leaves) key(document.body, 'Escape')
    await wait(300)
    expect(chosen).toBe(leaves ? 0 : 1)
    end()
  }
})
