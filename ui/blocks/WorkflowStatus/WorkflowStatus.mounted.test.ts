// WorkflowStatus mounted (D69): a second press never runs the next transition, what is asked before
// one goes out with it, and the focus follows the record. Each press waits a task after the render
// before it: Vue ignores an event in the same millisecond as the listener it reaches.
import { expect, spyOn, test } from 'bun:test'
import { defineComponent, h, ref, shallowRef, type Component } from 'vue'
import { ApiError } from '../../../demo/src/api/runtime'
import { calls } from '../../../demo/src/fake/api'
import { mount, settle } from '../../../scripts/test/mount'
import { unread } from '../../steady'
import { toasts } from '../../Toast/toast'
import { provideUndo, type Undo } from '../../undo'
import WorkflowStatus from './WorkflowStatus.vue'
import type { WorkflowEntry, WorkflowState, WorkflowTransition } from './workflow'

const states: WorkflowState[] = [
  { key: 'draft', label: 'Draft' }, { key: 'open', label: 'Open' }, { key: 'paid', label: 'Paid' },
  { key: 'cancelled', label: 'Cancelled', tone: 'danger', exit: true },
]
const move = (to: string, label: string, more: Partial<WorkflowTransition> = {}): WorkflowTransition => ({ to, label, call: calls.updateCustomer, params: { id: 'cus-001' }, body: { status: to }, ...more })
const next: Record<string, WorkflowTransition[]> = {
  draft: [move('open', 'Submit')],
  open: [move('paid', 'Mark as paid'), move('cancelled', 'Cancel order', { danger: true, confirm: 'The customer gets a mail.', keep: 'Keep the order', reason: { label: 'Why?', required: true }, body: (reason?: string) => ({ status: 'cancelled', reason }) })],
  paid: [], cancelled: [],
}
const read = () => new Promise((resolve) => setTimeout(resolve, unread + 100))
const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()

/** The server takes every call and pushes the new state, unless `push` is off. */
async function setup(options: { from?: string; push?: boolean; props?: Record<string, unknown> } = {}) {
  const current = ref(options.from ?? 'draft')
  const history = ref<WorkflowEntry[]>([])
  const undo = shallowRef<Undo>()
  const view = mount(defineComponent(() => {
    undo.value = provideUndo()
    return () => h(WorkflowStatus as Component, { states, current: current.value, transitions: next[current.value], history: history.value, ...options.props })
  }))
  const call = spyOn(view.pair.value.connection, 'call').mockImplementation((async (_target: unknown, _parameters: unknown, body: { status: string }) => {
    if (options.push !== false) current.value = body.status
    return {}
  }) as never)
  await settle()
  const button = (to: string, place = '.ui-workflow-status__actions'): HTMLButtonElement => view.root.querySelector<HTMLButtonElement>(`${place} [data-transition="${to}"]`)!
  const track = (): string[] => [...view.root.querySelectorAll('.ui-steps__step')].map((step) => `${text(step.querySelector('.ui-steps__name')).split(',')[0]} ${(step as HTMLElement).dataset['state']}`)
  return { root: view.root, current, history, undo, call, button, track, sent: () => call.mock.calls.map(([, , body]) => body as unknown) }
}

test('a second press on the same spot runs nothing; one that was meant does', async () => {
  const { root, button, sent, track } = await setup()
  button('open').focus()
  button('open').click()
  button('open').click()
  await settle()
  expect(track()).toEqual(['Draft done', 'Open current', 'Paid upcoming'])
  expect(text(document.activeElement)).toBe('Open') // the pressed Button is gone
  expect(text(root.querySelector('[role="status"]'))).toBe('Status: Open')
  button('paid').click()
  await settle()
  expect(sent()).toEqual([{ status: 'open' }])
  await read()
  button('paid').click()
  await settle()
  expect(sent()).toEqual([{ status: 'open' }, { status: 'paid' }])
})

test('accepted but not moved yet: the Button waits for the push and sends nothing twice', async () => {
  const { button, sent, current } = await setup({ push: false })
  button('open').click()
  await settle()
  expect(button('open').getAttribute('aria-busy')).toBe('true')
  button('open').click()
  await settle()
  expect(sent()).toHaveLength(1)
  current.value = 'open'
  await settle()
  expect(button('paid').getAttribute('aria-busy')).not.toBe('true')
})

test('accepted, and nothing is heard of it: the others are free again, this one is not sent twice', async () => {
  const { root, button, sent, current } = await setup({ push: false, props: { transitions: [move('open', 'Submit'), move('paid', 'Mark as paid')] } })
  button('open').click()
  await new Promise((resolve) => setTimeout(resolve, 3100))
  expect(text(root.querySelector('.ui-workflow-status__waits'))).toBe('Done, the new status is on its way')
  button('open').click()
  await settle()
  expect([sent().length, button('open').disabled, button('paid').disabled]).toEqual([1, true, false])
  current.value = 'open'
  await settle()
  expect(root.querySelector('.ui-workflow-status__waits')).toBeNull()
})

test('accepted but not moved yet, and the page builds its list anew: nothing goes out twice', async () => {
  const list = shallowRef([move('open', 'Submit')])
  const view = mount(WorkflowStatus as Component, () => ({ states, current: 'draft', transitions: list.value }))
  const call = spyOn(view.pair.value.connection, 'call').mockImplementation((async () => ({})) as never)
  await settle()
  const submit = view.root.querySelector<HTMLButtonElement>('[data-transition="open"]')!
  submit.click()
  await settle()
  list.value = [move('open', 'Submit')]
  await read()
  submit.click()
  await settle()
  expect(call).toHaveBeenCalledTimes(1)
})

test('what cannot be taken back asks also when the page has written no question', async () => {
  const { root, button, sent } = await setup({ props: { transitions: [move('cancelled', 'Cancel order', { danger: true })] } })
  expect(button('cancelled').dataset['action']).toBeUndefined()
  button('cancelled').click()
  await settle()
  expect(sent()).toEqual([])
  expect(text(root.querySelector('dialog .ui-dialog__title'))).toBe('Cancel order?')
  button('cancelled', 'dialog').click()
  await settle()
  expect(sent()).toHaveLength(1)
})

test('what could be taken back, but by nobody here, asks as well', async () => {
  const view = mount(WorkflowStatus as Component, () => ({ states, current: 'draft', transitions: [move('cancelled', 'Cancel order', { danger: true, undo: () => undefined })] }))
  const call = spyOn(view.pair.value.connection, 'call').mockImplementation((async () => ({})) as never)
  await settle()
  view.root.querySelector<HTMLButtonElement>('[data-transition="cancelled"]')!.click()
  await settle()
  expect(view.root.querySelector('dialog')?.hasAttribute('open')).toBe(true)
  expect(call).not.toHaveBeenCalled()
})

test('a few spaces are no reason', async () => {
  const { root, button, sent } = await setup({ from: 'open' })
  button('cancelled').click()
  await settle()
  const field = root.querySelector('dialog textarea') as HTMLTextAreaElement
  field.value = '   '
  field.dispatchEvent(new Event('input', { bubbles: true }))
  button('cancelled', 'dialog').click()
  await settle()
  expect(sent()).toEqual([])
  expect(text(root.querySelector('dialog'))).toContain('Fill this in.')
})

test('the question is about the record as it is now, and goes when nobody can do it any more', async () => {
  const pay = (total: string): WorkflowTransition => move('paid', 'Mark as paid', { confirm: `${total} is booked today.`, body: { status: 'paid', total } })
  const list = shallowRef([pay('740.00')])
  const view = mount(WorkflowStatus as Component, () => ({ states, current: 'open', transitions: list.value }))
  const sent: unknown[] = []
  spyOn(view.pair.value.connection, 'call').mockImplementation((async (_target: unknown, _parameters: unknown, body: unknown) => { sent.push(body) }) as never)
  await settle()
  const [dialog, press] = [() => view.root.querySelector('dialog')!, () => view.root.querySelector<HTMLButtonElement>('dialog [data-transition="paid"]')!.click()]
  view.root.querySelector<HTMLButtonElement>('[data-transition="paid"]')!.click()
  await settle()
  list.value = [pay('812.40')]
  await settle()
  expect(text(dialog())).toContain('812.40 is booked today.')
  press() // meant for the old amount
  await settle()
  expect(sent).toEqual([])
  list.value = [{ to: 'paid', label: 'Mark as paid', who: 'Accounting' }]
  await settle()
  expect(dialog().hasAttribute('open')).toBe(false)
  list.value = [pay('812.40')]
  await read()
  view.root.querySelector<HTMLButtonElement>('[data-transition="paid"]')!.click()
  await settle()
  press()
  await settle()
  expect(sent).toEqual([{ status: 'paid', total: '812.40' }])
})

test('another record in the same state takes its place: the question about the last one goes, with its reason', async () => {
  const cancel = (id: string): WorkflowTransition => move('cancelled', 'Cancel order', { danger: true, params: { id }, reason: { label: 'Why?', required: true } })
  const list = shallowRef([cancel('cus-001')])
  const view = mount(WorkflowStatus as Component, () => ({ states, current: 'open', transitions: list.value }))
  const call = spyOn(view.pair.value.connection, 'call').mockImplementation((async () => ({})) as never)
  await settle()
  view.root.querySelector<HTMLButtonElement>('[data-transition="cancelled"]')!.click()
  await settle()
  const field = view.root.querySelector('textarea')!
  field.value = 'Ordered twice.'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  list.value = [cancel('cus-002')]
  await settle()
  expect(view.root.querySelector('dialog')?.hasAttribute('open')).toBe(false)
  await read()
  view.root.querySelector<HTMLButtonElement>('[data-transition="cancelled"]')!.click()
  await settle()
  expect(view.root.querySelector('textarea')?.value).toBe('')
  expect(call).not.toHaveBeenCalled()
})

test('accepted, and another Button becomes possible meanwhile: the accepted one still waits', async () => {
  const pay = (why?: string): WorkflowTransition => move('paid', 'Mark as paid', { why })
  const list = shallowRef([move('open', 'Submit'), pay('It has no number yet.')])
  const view = mount(WorkflowStatus as Component, () => ({ states, current: 'draft', transitions: list.value }))
  const call = spyOn(view.pair.value.connection, 'call').mockImplementation((async () => ({})) as never)
  await settle()
  const submit = () => view.root.querySelector<HTMLButtonElement>('[data-transition="open"]')!
  submit().click()
  await settle()
  list.value = [move('open', 'Submit'), pay()]
  await settle()
  await read()
  submit().click()
  await settle()
  expect([call.mock.calls.length, submit().getAttribute('aria-busy')]).toEqual([1, 'true'])
})

test('the keys that send a reason wait as well when the question has changed', async () => {
  const cancel = (confirm: string): WorkflowTransition => move('cancelled', 'Cancel order', { danger: true, confirm, reason: { label: 'Why?' } })
  const list = shallowRef([cancel('The customer gets an email.')])
  const view = mount(WorkflowStatus as Component, () => ({ states, current: 'open', transitions: list.value }))
  const call = spyOn(view.pair.value.connection, 'call').mockImplementation((async () => ({})) as never)
  await settle()
  view.root.querySelector<HTMLButtonElement>('[data-transition="cancelled"]')!.click()
  await read()
  list.value = [cancel('740.00 EUR are paid back.')]
  await settle()
  const keys = (): boolean => view.root.querySelector('textarea')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }))
  keys()
  await settle()
  expect(call).not.toHaveBeenCalled()
  await read()
  keys()
  await settle()
  expect(call).toHaveBeenCalledTimes(1)
})

test('changed while the call was on its way and refused: the question is about what is so now', async () => {
  const pay = (total: string): WorkflowTransition => move('paid', 'Mark as paid', { confirm: `${total} is booked today.`, body: { status: 'paid', total } })
  const list = shallowRef([pay('740.00')])
  const view = mount(WorkflowStatus as Component, () => ({ states, current: 'open', transitions: list.value }))
  const sent: unknown[] = []
  let refuse!: () => void
  spyOn(view.pair.value.connection, 'call').mockImplementation(((_target: unknown, _parameters: unknown, body: unknown) => {
    sent.push(body)
    return new Promise((_resolve, reject) => { refuse = () => reject(new ApiError(409, { code: 'conflict', message: 'The total has changed.' })) })
  }) as never)
  await settle()
  const press = async (place: string): Promise<void> => {
    view.root.querySelector<HTMLButtonElement>(`${place} [data-transition="paid"]`)!.click()
    await settle()
  }
  await press('.ui-workflow-status__actions')
  await press('dialog')
  list.value = [pay('812.40')]
  await settle()
  refuse()
  await settle()
  expect(text(view.root.querySelector('dialog'))).toContain('812.40 is booked today.')
  await press('dialog') // meant for the old amount
  expect(sent).toHaveLength(1)
  await read()
  await press('dialog')
  expect(sent.at(-1)).toEqual({ status: 'paid', total: '812.40' })
})

test('a way out asks first and says why it was done; it then ends the track', async () => {
  const { root, history, button, sent, track } = await setup({ from: 'open' })
  history.value = [{ state: 'draft', at: '2026-12-14T09:00:00Z', by: 'Ruth Zellmer' }, { state: 'open', at: '2026-12-16T09:00:00Z' }]
  await settle()
  expect(root.querySelector('.ui-steps__text')?.textContent).toContain('Ruth Zellmer')
  expect(button('cancelled').dataset['variant']).toBe('danger-quiet')
  expect(button('cancelled').dataset['action']).toBeUndefined() // opening the question changes nothing
  button('cancelled').click()
  await settle()
  const dialog = root.querySelector('dialog')!
  expect(text(dialog.querySelector('.ui-dialog__title'))).toBe('Cancel order?')
  expect(text(dialog)).toContain('Keep the order')
  const act = button('cancelled', 'dialog')
  expect(act.dataset['action']).toBe('updateCustomer')
  act.click()
  await settle()
  expect(sent()).toEqual([])
  const field = dialog.querySelector('textarea')!
  expect(document.activeElement).toBe(field)
  field.value = 'Ordered twice.'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
  act.click()
  await settle()
  expect(sent()).toEqual([{ status: 'cancelled', reason: 'Ordered twice.' }])
  expect(dialog.hasAttribute('open')).toBe(false)
  act.click() // while it leaves
  await settle()
  expect(sent()).toHaveLength(1)
  expect(track()).toEqual(['Draft done', 'Open done', 'Cancelled current'])
})

test('a refusal stands under the Buttons, or in the question, and everything can be tried again', async () => {
  const { root, button, call } = await setup({ from: 'open' })
  call.mockRejectedValue(new ApiError(409, { code: 'conflict', message: 'The order is already paid.' }) as never)
  button('paid').click()
  await settle()
  expect(text(root.querySelector('.ui-workflow-status__error'))).toBe('The order is already paid.')
  expect(button('paid').getAttribute('aria-busy')).not.toBe('true')
  button('cancelled').click()
  await settle()
  const field = root.querySelector('dialog textarea') as HTMLTextAreaElement
  field.value = 'Ordered twice.'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  button('cancelled', 'dialog').click()
  await settle()
  expect(root.querySelector('dialog')?.hasAttribute('open')).toBe(true)
  expect(text(root.querySelector('dialog [role="alert"]'))).toContain('The order is already paid.')
  expect(field.value).toBe('Ordered twice.')
})

test('what nobody here can do says who does it, or what is missing', async () => {
  const { root, button, sent } = await setup({ props: { transitions: [{ to: 'open', label: 'Approve', who: 'Accounting' }, move('paid', 'Mark as paid', { why: 'It has no number yet.' })] } })
  expect(button('open').disabled).toBe(true)
  expect(document.getElementById(button('open').getAttribute('aria-describedby')!)?.textContent).toBe('Waiting for Accounting')
  expect(text(root)).toContain('It has no number yet.')
  expect(root.querySelector('.ui-workflow-status__actions [data-variant="primary"]')).toBeNull()
  button('paid').click()
  await settle()
  expect(sent()).toEqual([])
})

test('what can be taken back is offered to be', async () => {
  let back = 0
  const { undo, button, sent } = await setup({ props: { transitions: [move('open', 'Submit', { done: 'SO-1 is submitted', undo: () => { back += 1 } })] } })
  button('open').click()
  await settle()
  expect(sent()).toHaveLength(1)
  expect(undo.value?.undoable.value).toBe('SO-1 is submitted')
  await undo.value?.undo()
  expect(back).toBe(1)
})

test('taken back with what the call answered: the token of the server, a new one after it was done again', async () => {
  const tokens: string[] = []
  const { undo, button, call, current } = await setup({ props: { transitions: [move('open', 'Submit', { undo: ({ undo: token }) => { tokens.push(token); current.value = 'draft' } })] } })
  let sent = 0
  call.mockImplementation((async () => { current.value = 'open'; return { undo: `undo-${++sent}` } }) as never)
  button('open').click()
  await settle()
  for (const act of ['undo', 'redo', 'undo'] as const) { await undo.value?.[act](); await settle() }
  expect(tokens).toEqual(['undo-1', 'undo-2'])
})

test('once the record has gone on, the step before is no longer offered to be taken back', async () => {
  const { undo, button, current } = await setup({ props: { transitions: [move('open', 'Submit', { done: 'SO-1 is submitted', undo: () => { current.value = 'draft' } })] } })
  button('open').click()
  await settle()
  await undo.value?.undo()
  await settle()
  expect(undo.value?.redoable.value).toBe('SO-1 is submitted')
  await undo.value?.redo()
  await settle()
  expect([current.value, undo.value?.undoable.value]).toEqual(['open', 'SO-1 is submitted'])
  current.value = 'paid'
  await settle()
  expect(undo.value?.undoable.value).toBeUndefined()
})

test('taken back, the focus is on the state it has again, not on the Button that stands there now', async () => {
  const back = { run: (): void => undefined }
  const { undo, button, current } = await setup({ props: { transitions: [move('open', 'Submit', { done: 'SO-1 is submitted', undo: () => back.run() }), move('cancelled', 'Cancel order', { danger: true })] } })
  back.run = () => { current.value = 'draft' }
  button('open').click()
  await settle()
  button('cancelled').focus() // where a toast gives it back to
  await undo.value?.undo()
  await settle()
  expect(text(document.activeElement)).toBe('Draft')
})

test('sent back it says so and by whom, and what was said has a name', async () => {
  const { root, history } = await setup({ props: { transitions: [] } })
  history.value = [{ state: 'draft', at: '2026-12-14T09:00:00Z', by: 'Bo Li' }, { state: 'open', at: '2026-12-15T09:00:00Z' }, { state: 'draft', at: '2026-12-16T09:00:00Z', by: 'Ruth Zellmer', text: 'The number is missing.' }]
  await settle()
  expect(text(root.querySelector('.ui-workflow-status__said'))).toBe('Sent back by Ruth Zellmer: The number is missing.')
  expect(text(root.querySelector('[aria-current="step"] .ui-steps__text'))).not.toContain('Ruth Zellmer')
  history.value = history.value.slice(0, 1)
  await settle()
  expect(root.querySelector('.ui-workflow-status__said')).toBeNull()
})

test('compact is where it stands and nothing to press', async () => {
  const { root } = await setup({ from: 'open', props: { compact: true, label: 'SO-1' } })
  expect(root.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('SO-1: Open, 2 of 3')
  expect(root.querySelector('button, dialog')).toBeNull()
})

test('gone past the state it was brought to before that was heard of: nothing to take back any more', async () => {
  const { undo, button, current } = await setup({ push: false, props: { transitions: [move('open', 'Submit', { done: 'SO-1 is submitted', undo: () => undefined })] } })
  button('open').click()
  await settle()
  expect(undo.value?.undoable.value).toBe('SO-1 is submitted')
  current.value = 'paid'
  await settle()
  expect(undo.value?.undoable.value).toBeUndefined()
})

test('taken back while the next question is open: the question goes, and no Button runs meanwhile', async () => {
  let arrive!: () => void
  const offered: Record<string, WorkflowTransition[]> = {
    draft: [move('open', 'Submit', { done: 'SO-1 is submitted', undo: () => new Promise<void>((resolve) => { arrive = resolve }) })],
    open: [move('paid', 'Mark as paid', { confirm: 'It is booked today.' })],
  }
  const current = ref('draft')
  const view = mount(defineComponent(() => {
    provideUndo()
    return () => h(WorkflowStatus as Component, { states, current: current.value, transitions: offered[current.value] })
  }))
  spyOn(view.pair.value.connection, 'call').mockImplementation((async (_target: unknown, _parameters: unknown, body: { status: string }) => { current.value = body.status; return {} }) as never)
  await settle()
  const button = (to: string) => view.root.querySelector<HTMLButtonElement>(`.ui-workflow-status__actions [data-transition="${to}"]`)!
  button('open').click()
  await read()
  button('paid').click()
  await settle()
  const dialog = view.root.querySelector('dialog')!
  expect(dialog.hasAttribute('open')).toBe(true)
  // The toast stands over the question; the keys and the button of the page mean only what was done in it.
  toasts.find(({ message }) => message === 'SO-1 is submitted')!.action!.run()
  await settle()
  expect([dialog.hasAttribute('open'), button('paid').disabled]).toEqual([false, true])
  current.value = 'draft'
  arrive()
  await settle()
  expect(button('open').disabled).toBe(false)
})
