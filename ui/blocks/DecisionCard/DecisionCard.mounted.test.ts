// DecisionCard mounted: what goes out with an answer, what stays when it is refused, and where the focus goes.
import { expect, test } from 'bun:test'
import { h, nextTick, reactive, ref, type Component } from 'vue'
import { mount, settle } from '../../../scripts/test/mount'
import { unread } from '../../steady'
import DecisionCard from './DecisionCard.vue'
import type { Decision, DecisionStatus } from './decision'

/** As long as a person needs to read what changed. */
const read = () => new Promise((resolve) => setTimeout(resolve, unread + 100))
const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const button = (root: Element, name: string): HTMLButtonElement => {
  const found = [...root.querySelectorAll('button')].find((each) => text(each) === name)
  if (!found) throw new Error(`no button "${name}" in: ${text(root)}`)
  return found
}
async function setup(props: Record<string, unknown> = {}) {
  const sent: Decision[] = []
  const view = mount(DecisionCard as Component, () => ({ title: 'Order the battery by express?', values: [{ label: 'Amount', value: '1,840.00 EUR' }], decide: async (decision: Decision) => { sent.push(decision) }, action: 'decideRequest', ...props }))
  await settle() // Vue drops a click in the millisecond its listener was attached
  return { ...view, sent }
}

test('approved once, however often it is pressed, and the focus goes to the line that says so', async () => {
  const { root, sent } = await setup({ ifApproved: 'It leaves tonight.' })
  const approve = button(root, 'Approve')
  expect(document.getElementById(approve.getAttribute('aria-describedby')!)?.textContent).toBe('It leaves tonight.')
  expect(root.querySelector('[role="group"]')?.getAttribute('aria-labelledby')).toBe(root.querySelector('.ui-decision-card__title')!.id)
  approve.focus()
  approve.click()
  approve.click()
  await settle()
  expect(sent).toEqual([{ approved: true }])
  expect(root.querySelectorAll('button')).toHaveLength(0)
  expect(text(document.activeElement)).toStartWith('Approved, ')
  expect(text(root.querySelector('[role="status"]'))).toStartWith('Approved, ')
  expect(text(root)).toContain('1,840.00 EUR')
})

test('a page has keys for it: they do what the Buttons do, and nothing once it is answered', async () => {
  const card = ref<{ approve(): void; decline(): void } | null>(null)
  const sent: Decision[] = []
  const status = ref<DecisionStatus>('open')
  const view = mount(() => h(DecisionCard as Component, { ref: card, title: 'Order it?', bare: true, stays: true, status: status.value, decide: async (decision: Decision) => { sent.push(decision) } }))
  await settle()
  card.value!.decline()
  await settle()
  expect(document.activeElement).toBe(view.root.querySelector('textarea'))
  // The question is why: a second key does not answer it.
  card.value!.approve()
  await settle()
  expect(sent).toEqual([])
  await read()
  button(view.root, 'Back').click()
  await read()
  card.value!.approve()
  await settle()
  card.value!.approve()
  await settle()
  expect(sent).toEqual([{ approved: true }])
})

test('a reason that is often given stands under what was written, and goes alone when it is pressed again', async () => {
  const { root } = await setup({ reasons: ['Too expensive', 'Too late'] })
  button(root, 'Decline').click()
  await read()
  const field = root.querySelector('textarea')!
  field.value = 'The boards are 2 cm too short.\nAsk them again. '
  field.dispatchEvent(new Event('input', { bubbles: true }))
  for (const often of ['Too expensive', 'Too late']) { button(root, often).click(); await nextTick() }
  expect(field.value).toBe('The boards are 2 cm too short.\nAsk them again.\nToo expensive\nToo late')
  expect([...root.querySelectorAll('[aria-pressed="true"]')].map(text)).toEqual(['Too expensive', 'Too late'])
  button(root, 'Too expensive').click()
  await nextTick()
  expect(field.value).toBe('The boards are 2 cm too short.\nAsk them again.\nToo late')
})

test('declining asks why; a reason that is often given fills the field, Back returns to where one was', async () => {
  const { root, sent } = await setup({ reasons: ['Too expensive'], declineLabel: 'Not by express' })
  button(root, 'Not by express').focus()
  button(root, 'Not by express').click()
  await settle()
  expect(document.activeElement).toBe(root.querySelector('textarea'))
  expect(sent).toEqual([])
  await read()
  button(root, 'Back').click()
  await settle()
  expect(text(document.activeElement)).toBe('Not by express')
  await read()
  button(root, 'Not by express').click()
  await read()
  button(root, 'Too expensive').click()
  await nextTick()
  expect(root.querySelector('textarea')?.value).toBe('Too expensive')
  root.querySelector('form')!.requestSubmit()
  await settle()
  expect(sent).toEqual([{ approved: false, reason: 'Too expensive' }])
  expect(text(root.querySelector('.ui-decision-card__outcome'))).toContain('Too expensive')
})

test('the press that opened the question cannot also answer it', async () => {
  const { root, sent } = await setup()
  button(root, 'Decline').click()
  await settle()
  button(root, 'Decline').click()
  await settle()
  expect(sent).toEqual([])
  expect(root.querySelector('textarea')).not.toBeNull()
})

test('a reason that has to be given is asked for at its field; a refusal of the server keeps what was written', async () => {
  let refused = true
  const { root } = await setup({ reason: 'required', decide: async () => { if (refused) throw Object.assign(new Error('The offer changed.'), { status: 409 }) } })
  button(root, 'Decline').click()
  await read()
  button(root, 'Decline').click()
  await settle()
  const field = root.querySelector('textarea')!
  expect(field.getAttribute('aria-invalid')).toBe('true')
  expect(document.activeElement).toBe(field)
  field.value = 'Halvorsen is late.'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
  button(root, 'Decline').click()
  await settle()
  expect(text(root.querySelector('[role="alert"]'))).toContain('The offer changed.')
  expect(root.querySelector('textarea')?.value).toBe('Halvorsen is late.')
  refused = false
  button(root, 'Decline').click()
  await settle()
  expect(text(root.querySelector('.ui-decision-card__result'))).toStartWith('Declined, ')
})

test('while an answer is on its way its field keeps the focus and what is written; what is refused is said there alone', async () => {
  let answer!: (error: Error) => void
  const { root } = await setup({ reason: 'required', decide: () => new Promise<void>((_, reject) => { answer = reject }) })
  button(root, 'Decline').click()
  await read()
  const field = root.querySelector('textarea')!
  field.value = 'Too expensive'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
  field.focus()
  button(root, 'Decline').click()
  await settle()
  expect([field.disabled, field.value, document.activeElement === field, button(root, 'Decline').getAttribute('aria-busy')]).toEqual([false, 'Too expensive', true, 'true'])
  answer(Object.assign(new Error('Why does it have to wait?'), { status: 422, fields: { reason: 'Say until when.' } }))
  await settle()
  expect([document.activeElement === field, text(root.querySelector('.ui-field__error')), root.querySelector('.ui-decision-card__error')]).toEqual([true, 'Say until when.', null])
})

test('several answers: nothing is sent before one is chosen', async () => {
  const { root, sent } = await setup({ choices: [{ key: 'noon', label: 'Close at 12:00' }, { key: 'closed', label: 'Stay closed' }] })
  button(root, 'Send answer').click()
  await settle()
  expect(sent).toEqual([])
  expect(text(root)).toContain('Choose one of these.')
  root.querySelector<HTMLInputElement>('input[value="noon"]')!.click()
  await nextTick()
  button(root, 'Send answer').click()
  await settle()
  expect(sent).toEqual([{ approved: true, choice: 'noon' }])
  // The answers stay, the chosen one is marked, and the time of the answer is not taken for a part of it.
  expect([...root.querySelectorAll('li')].map((each) => [text(each), each.getAttribute('aria-current')])).toEqual([['Close at 12:00', 'true'], ['Stay closed', null]])
  expect(text(root.querySelector('.ui-decision-card__result'))).toStartWith('Close at 12:00. Answered, ')
})

test('an answer that is no longer offered is not sent', async () => {
  const choices = ref([{ key: 'noon', label: 'At 12:00' }, { key: 'closed', label: 'All day' }])
  const sent: Decision[] = []
  const { root } = mount(DecisionCard as Component, () => ({ title: 'When do we close?', choices: choices.value, decide: async (decision: Decision) => { sent.push(decision) } }))
  await settle()
  root.querySelector<HTMLInputElement>('input[value="noon"]')!.click()
  await nextTick()
  choices.value = choices.value.slice(1)
  await read()
  button(root, 'Send answer').click()
  await settle()
  expect(sent).toEqual([])
  expect(text(root)).toContain('Choose one of these.')
})

test('an answer that was taken out of the same list is not sent either', async () => {
  const choices = reactive([{ key: 'noon', label: 'At noon' }, { key: 'closed', label: 'All day' }])
  const sent: Decision[] = []
  const { root } = mount(DecisionCard as Component, () => ({ title: 'When do we close?', choices, decide: async (decision: Decision) => { sent.push(decision) } }))
  await settle()
  root.querySelector<HTMLInputElement>('input[value="noon"]')!.click()
  await nextTick()
  choices.splice(0, 1)
  await read()
  button(root, 'Send answer').click()
  await settle()
  expect(sent).toEqual([])
  expect(text(root)).toContain('Choose one of these.')
})

test('what cannot be undone asks once more, at another place; with a way back one press is enough', async () => {
  const { root, sent } = await setup({ danger: true, approveLabel: 'Delete 214 customers', declineLabel: 'Keep customers', reason: 'none', ifApproved: 'They are deleted at once.' })
  expect(button(root, 'Delete 214 customers').dataset['action']).toBeUndefined()
  expect(button(root, 'Keep customers').dataset['action']).toBe('decideRequest')
  button(root, 'Delete 214 customers').click()
  await settle()
  expect(text(document.activeElement)).toBe('Back')
  expect([...root.querySelectorAll('button')].map(text)).toEqual(['Back', 'Delete 214 customers'])
  button(root, 'Delete 214 customers').click() // pressed twice
  await settle()
  expect(sent).toEqual([])
  await read()
  button(root, 'Back').click()
  await settle()
  expect(text(document.activeElement)).toBe('Delete 214 customers')
  await read()
  button(root, 'Delete 214 customers').click()
  await read()
  expect(button(root, 'Delete 214 customers').dataset['action']).toBe('decideRequest')
  button(root, 'Delete 214 customers').click()
  await settle()
  expect(sent).toEqual([{ approved: true }])

  const undoable = await setup({ danger: true, takeBack: async () => undefined, takeBackAction: 'withdrawDecision' })
  button(undoable.root, 'Approve').click()
  await settle()
  expect(undoable.sent).toEqual([{ approved: true }])
  expect(button(undoable.root, 'Take back').dataset['action']).toBe('withdrawDecision')
})

test('what it is about changed between the two presses: both are asked for again', async () => {
  const count = ref(214)
  const sent: Decision[] = []
  const { root } = mount(DecisionCard as Component, () => ({ title: 'Delete the selected customers?', values: [{ label: 'Customers', value: String(count.value) }], danger: true, approveLabel: `Delete ${count.value} customers`, decide: async (decision: Decision) => { sent.push(decision) } }))
  await settle()
  button(root, 'Delete 214 customers').click()
  await read()
  count.value = 215
  await settle()
  expect([...root.querySelectorAll('button')].map(text)).toEqual(['Delete 215 customers', 'Decline'])
  expect(text(document.activeElement)).toBe('Delete 215 customers')
  await read()
  button(root, 'Delete 215 customers').click()
  await read()
  expect(sent).toEqual([])
  button(root, 'Delete 215 customers').click()
  await settle()
  expect(sent).toEqual([{ approved: true }])
})

test('the answer that was chosen goes while one is asked once more: back to the others, and it is said', async () => {
  const choices = ref([{ key: 'now', label: 'Delete now' }, { key: 'week', label: 'Delete in a week' }])
  const { root } = mount(DecisionCard as Component, () => ({ title: 'When are they deleted?', choices: choices.value, danger: true, decide: async () => undefined }))
  await settle()
  root.querySelector<HTMLInputElement>('input[value="now"]')!.click()
  await nextTick()
  button(root, 'Send answer').click()
  await read()
  choices.value = choices.value.slice(1)
  await settle()
  expect(text(root)).toContain('This answer is no longer offered. Choose another one.')
  expect(document.activeElement).toBe(root.querySelector('input[value="week"]'))
})

test('the keys that send a reason wait for a changed amount, too', async () => {
  const amount = ref('740.00 EUR')
  const sent: Decision[] = []
  const { root } = mount(DecisionCard as Component, () => ({ title: 'Pay it?', values: [{ label: 'Amount', value: amount.value }], decide: async (decision: Decision) => { sent.push(decision) } }))
  await settle()
  button(root, 'Decline').click()
  await read()
  amount.value = '812.40 EUR'
  await settle()
  const keys = (): boolean => root.querySelector('textarea')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }))
  keys()
  await settle()
  expect(sent).toEqual([])
  await read()
  keys()
  await settle()
  expect(sent).toEqual([{ approved: false }])
})

test('the page says that it was answered, not which answer it was: the one that was sent stays', async () => {
  const status = ref<DecisionStatus>('open')
  const { root } = mount(DecisionCard as Component, () => ({ title: 'When do we close?', choices: [{ key: 'noon', label: 'At noon' }, { key: 'closed', label: 'All day' }], status: status.value, decide: async () => undefined }))
  await settle()
  root.querySelector<HTMLInputElement>('input[value="noon"]')!.click()
  await nextTick()
  button(root, 'Send answer').click()
  await settle()
  status.value = 'approved'
  await settle()
  expect(text(root.querySelector('.ui-decision-card__result'))).toStartWith('At noon. Answered, ')
  status.value = 'open'
  await settle()
  expect(root.querySelector('.ui-decision-card__result')).toBeNull()
})

test('both answers can be an act of their own, and what did not work is said with it', async () => {
  const words = { approveLabel: 'Order for 1,842.60 EUR', approvedAs: 'Ordered by express', declineLabel: 'Order without express', declinedAs: 'Ordered without express', reason: 'none' }
  const slow = await setup(words)
  button(slow.root, 'Order without express').click()
  await settle()
  expect(text(slow.root.querySelector('.ui-decision-card__result'))).toMatch(/^Ordered without express\. Answered, /)
  const error = ref<string>()
  const view = mount(DecisionCard as Component, () => ({ title: 'Order it by express?', ...words, decide: async () => undefined, error: error.value }))
  await settle()
  button(view.root, 'Order for 1,842.60 EUR').click()
  await settle()
  error.value = 'Halvorsen Energy is out of stock.'
  await settle()
  expect(text(view.root.querySelector('[role="status"]'))).toMatch(/^Ordered by express\. Answered, .*\. Halvorsen Energy is out of stock\.$/)
})

test('an answer that arrives when another question stands there does not mark that one', async () => {
  const title = ref('Order the battery?')
  let arrive!: () => void
  const { root } = mount(DecisionCard as Component, () => ({ title: title.value, decide: () => new Promise<void>((resolve) => { arrive = resolve }) }))
  await settle()
  button(root, 'Approve').click()
  await settle()
  title.value = 'Hire the crane?'
  await settle()
  arrive()
  await settle()
  expect(root.querySelector<HTMLElement>('.ui-decision-card')!.dataset['state']).toBe('open')
  expect(button(root, 'Approve').disabled).toBe(false)
})

test('a few spaces are no reason', async () => {
  const { root, sent } = await setup({ reason: 'required' })
  button(root, 'Decline').click()
  await read()
  const field = root.querySelector('textarea')!
  field.value = '   '
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
  button(root, 'Decline').click()
  await settle()
  expect(sent).toEqual([])
  expect(text(root)).toContain('Fill this in.')
  expect(document.activeElement).toBe(field)
})

test('a press just after the amount has changed was meant for the old one', async () => {
  const amount = ref('1,842.60 EUR')
  const sent: Decision[] = []
  const { root } = mount(DecisionCard as Component, () => ({ title: 'Order it?', values: [{ label: 'Amount', value: amount.value }], decide: async (decision: Decision) => { sent.push(decision) } }))
  await settle()
  amount.value = '2,104.10 EUR'
  await settle()
  button(root, 'Approve').click()
  await settle()
  expect(sent).toEqual([])
  await read()
  button(root, 'Approve').click()
  await settle()
  expect(sent).toHaveLength(1)
})

test('answered long ago the details are folded; taken back they are open and it can be answered again', async () => {
  const status = ref<DecisionStatus>('approved')
  const view = mount(DecisionCard as Component, () => ({ title: 'Pay invoice RE-2291', values: [{ label: 'Amount', value: '418.60 EUR' }], status: status.value, answer: status.value === 'open' ? undefined : { by: 'Ruth Zellmer' }, decide: async () => {}, takeBack: async () => { status.value = 'open' } }))
  await settle()
  expect(text(view.root.querySelector('.ui-decision-card__result'))).toBe('Approved by Ruth Zellmer')
  expect(view.root.querySelector('details')?.open).toBe(false)
  button(view.root, 'Take back').focus()
  button(view.root, 'Take back').click()
  await settle()
  expect(view.root.querySelector('details')).toBeNull()
  expect(text(view.root)).toContain('418.60 EUR')
  expect(text(document.activeElement)).toBe('Approve')
})

test('a page that keeps the reason has it again when the card comes back, and the one of the next question stays', async () => {
  const [title, why, there] = [ref('Hire the crane?'), ref('Too dear, I ask'), ref(true)]
  const { root } = mount(DecisionCard as Component, () => ({ key: String(there.value), title: title.value, why: why.value, 'onUpdate:why': (text: string) => { why.value = text }, decide: async () => {} }))
  await settle()
  button(root, 'Decline').click()
  await settle()
  const field = (): HTMLTextAreaElement => root.querySelector('textarea')!
  expect(field().value).toBe('Too dear, I ask')
  field().value = 'Too dear, I ask the harbour'
  field().dispatchEvent(new Event('input', { bubbles: true }))
  there.value = false
  await settle()
  await read()
  button(root, 'Decline').click()
  await settle()
  expect(field().value).toBe('Too dear, I ask the harbour')
  title.value = 'Order the battery?'
  why.value = 'We have one'
  await settle()
  await read()
  button(root, 'Decline').click()
  await settle()
  expect(field().value).toBe('We have one')
})

test('who only looks sees who it waits for, and an answer from elsewhere takes no focus', async () => {
  const status = ref<DecisionStatus>('open')
  const view = mount(DecisionCard as Component, () => ({ title: 'Order the battery?', waitsFor: 'Ruth Zellmer', status: status.value }))
  expect(view.root.querySelectorAll('button')).toHaveLength(0)
  expect(text(view.root)).toContain('Waiting for Ruth Zellmer')
  const outside = document.body.appendChild(document.createElement('input'))
  outside.focus()
  status.value = 'approved'
  await settle()
  expect(document.activeElement).toBe(outside)
  outside.remove()
})

test('another decision in the same place starts anew: nothing written for the last one stands there', async () => {
  const title = ref('Hire the crane?')
  const sent: unknown[] = []
  const { root } = mount(DecisionCard as Component, () => ({ title: title.value, decide: async (decision: Decision) => { sent.push(decision) } }))
  await settle()
  button(root, 'Decline').click()
  await settle()
  const field = root.querySelector('textarea')!
  field.value = 'The one of the harbour is free.'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  title.value = 'Order the battery?'
  await settle()
  expect(root.querySelector('textarea')).toBeNull()
  await read()
  button(root, 'Decline').click()
  await read()
  expect(root.querySelector('textarea')?.value).toBe('')
  button(root, 'Decline').click()
  await settle()
  expect(sent).toEqual([{ approved: false }])
})

test('sent, the reason is no longer the page\'s to keep, and it goes under the name of its own call', async () => {
  const [shown, kept] = [ref('crane'), reactive<Record<string, string>>({})]
  const sent: Decision[] = []
  const { root } = mount(() => h(DecisionCard as Component, { key: shown.value, title: `Hire the ${shown.value}?`, action: 'approveHire', declineAction: 'returnHire', decide: async (decision: Decision) => { sent.push(decision) }, why: kept[shown.value] ?? '', 'onUpdate:why': (words: string) => { kept[shown.value] = words } }))
  await settle()
  button(root, 'Decline').click()
  await settle()
  const field = root.querySelector('textarea')!
  field.value = 'The one of the harbour is free.'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
  shown.value = 'lorry'
  await settle()
  expect(root.querySelector('textarea')).toBeNull()
  shown.value = 'crane'
  await settle()
  await read()
  button(root, 'Decline').click()
  await settle()
  expect(root.querySelector('textarea')?.value).toBe('The one of the harbour is free.')
  await read()
  expect(button(root, 'Decline').dataset['action']).toBe('returnHire')
  button(root, 'Decline').click()
  await settle()
  expect([sent, kept['crane']]).toEqual([[{ approved: false, reason: 'The one of the harbour is free.' }], ''])
})

test('once answered it says what follows, keeps who asked, and is no lower than it was', async () => {
  const { root } = await setup({ by: 'Tomasz Wrona', due: '2099-01-01', ifApproved: 'It leaves tonight.', ifDeclined: 'It comes on Monday.' })
  const card = root.querySelector<HTMLElement>('.ui-decision-card')!
  Object.defineProperty(card, 'offsetHeight', { value: 346 })
  button(root, 'Approve').click()
  await settle()
  expect(text(root.querySelector('.ui-decision-card__outcome'))).toContain('It leaves tonight.')
  expect(text(root)).not.toContain('It comes on Monday.')
  expect(text(root)).toContain('Asked by Tomasz Wrona')
  expect(root.querySelector('.ui-decision-card__due')).toBeNull()
  expect([card.style.minHeight, card.dataset['held']]).toEqual(['346px', 'true'])
  // Who goes on in the page moves everything anyway. Its frame stays the one around the answer.
  window.dispatchEvent(new Event('scroll'))
  await nextTick()
  expect([card.style.minHeight, card.dataset['held']]).toEqual(['', 'true'])
})

test('answered elsewhere, nothing is held free under it', async () => {
  const status = ref('open')
  const { root } = mount(DecisionCard as Component, () => ({ title: 'Hire a second crane?', decide: () => Promise.resolve(), status: status.value }))
  status.value = 'approved'
  await settle()
  const card = root.querySelector<HTMLElement>('.ui-decision-card')!
  expect([card.style.minHeight, card.dataset['held']]).toEqual(['', undefined])
})

test('answered before it was shown, it no longer says what would follow', async () => {
  const { root } = await setup({ status: 'approved', ifApproved: 'It leaves tonight.' })
  expect(text(root)).not.toContain('It leaves tonight.')
})
