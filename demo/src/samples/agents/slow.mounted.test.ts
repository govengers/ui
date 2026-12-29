// What a person does while a slow server still answers, and while there is no connection: nothing they typed or
// pressed is lost, and nothing is said to have happened that has not.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { Ref } from 'vue'
import { settle } from '../../../../scripts/test/mount'
import type { Showing } from '../sample'
import { openSample } from '../testing'
import type { State } from './model'
import { setupOf } from './rules/tests'
import { get } from './rules/tables'
import { useStore } from './store'

const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const later = async (milliseconds: number): Promise<void> => { await new Promise((resolve) => setTimeout(resolve, milliseconds)); await settle(8) }
const open = (path: string, show: Showing = 'normal') => openSample('agents', path, { show })
const state = (): State => useStore().state.value
const instructions = (): string => setupOf(get(state(), 'agents', 'refunds')).instructions
const field = (root: ParentNode): HTMLTextAreaElement => root.querySelector<HTMLTextAreaElement>('textarea[name="instructions"]')!
async function type(root: ParentNode, words: string): Promise<void> {
  const area = field(root)
  area.focus()
  area.value += words
  area.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(4)
}

const narrow = globalThis.matchMedia
beforeAll(() => { globalThis.matchMedia = ((query: string) => ({ ...narrow(query), matches: query.includes('min-width'), addEventListener: () => undefined, removeEventListener: () => undefined })) as typeof matchMedia })
afterAll(() => { globalThis.matchMedia = narrow })

test('two budgets typed one after the other are both set, though the server is slow', async () => {
  const { root } = await open('/costs', 'slow')
  await later(2600)
  for (const [id, euros] of [['site', '120'], ['night', '80']]) {
    const input = root.querySelector<HTMLInputElement>(`[name="budget.${id}"]`)!
    input.focus()
    input.value = euros!
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    input.blur()
    await settle(4)
  }
  await later(3300)
  expect(['site', 'night'].map((id) => get(state(), 'agents', id).budget)).toEqual([12000, 8000])
  expect([...root.querySelectorAll<HTMLInputElement>('[name="budget.site"], [name="budget.night"]')].map(({ value }) => value)).toEqual(['120.00', '80.00'])
}, 15_000)

describe('ticks on the Desk that are still on their way', () => {
  const find = (root: ParentNode, selector: string): HTMLElement => root.querySelector<HTMLElement>(selector)!
  const turning = (root: ParentNode): (string | undefined)[] => [...root.querySelectorAll<HTMLElement>('[data-booking]')].filter((row) => row.querySelector('.paid')).map((row) => row.dataset['booking'])
  async function leave(root: ParentNode, ...bookings: string[]): Promise<void> {
    for (const booking of bookings) { find(root, `[name="pay-${booking}"]`).click(); await settle(4) }
  }
  const kept = (): string[] => { const { body } = get(state(), 'requests', 'A-322'); return body.kind === 'payments' ? body.lines.filter(({ choice }) => choice === 'pay').map(({ id }) => id) : [] }

  test('each of them turns until it is answered', async () => {
    const { root } = await open('/?item=A-322', 'slow')
    await later(2600)
    await leave(root, '58201', '58203')
    expect(turning(root)).toEqual(['58201', '58203'])
    await later(1700)
    expect(turning(root)).toEqual(['58203'])
    await later(1500)
    expect([turning(root), kept().length]).toEqual([[], 11])
  }, 15_000)

  test('a yes that is pressed meanwhile comes after them, and is none to another list than it stood on', async () => {
    const { root, context } = await open('/?item=A-322')
    find(root, '#line-58213').click()
    await settle(8)
    ;(context.show as Ref<Showing>).value = 'slow'
    await leave(root, '58201')
    const yes = (): HTMLElement => find(root, '.ui-pane-foot button')
    expect(text(yes())).toBe('Pay 13 refunds, €702.60')
    yes().click()
    await settle(4)
    expect(yes().dataset['state']).toBe('loading')
    await later(3300)
    expect(get(state(), 'requests', 'A-322').state).toBe('pending')
    expect(text(find(root, '.ui-pane-foot [role="alert"]'))).toStartWith('Other bookings are ticked now')
    expect(text(yes())).toBe('Pay 12 refunds, €626.50')
    yes().click()
    await later(1700)
    expect(get(state(), 'requests', 'A-322').state).toBe('approved')
  }, 15_000)
})

/** Types an amount into the budget of an agent and leaves the field. */
async function budget(root: ParentNode, id: string, euros: string): Promise<void> {
  const input = root.querySelector<HTMLInputElement>(`[name="budget.${id}"]`)!
  input.focus()
  input.value = euros
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.blur()
  await settle(4)
}
test('a budget that goes back to what it was, while the first change is still on its way, goes back', async () => {
  const { root } = await open('/costs', 'slow')
  await later(2600)
  await budget(root, 'site', '120')
  await later(500)
  await budget(root, 'site', '160')
  await later(1300)
  // The answer to the first one takes nothing out of the field.
  expect(root.querySelector<HTMLInputElement>('[name="budget.site"]')!.value).toBe('160.00')
  await later(1700)
  expect(get(state(), 'agents', 'site').budget).toBe(16000)
  expect(root.querySelector<HTMLInputElement>('[name="budget.site"]')!.value).toBe('160.00')
}, 15_000)

test('a right that was refused is asked for once more as it was, not as it stands', async () => {
  const { root, context } = await open('/agents/invoices', 'refuse')
  const row = () => root.querySelector<HTMLElement>('[data-tool="match"]')!
  row().querySelector<HTMLElement>('[name="match.mode"][value="never"]')!.click()
  await settle(8)
  ;(context.show as Ref<Showing>).value = 'normal'
  await settle(4)
  ;[...row().querySelectorAll<HTMLElement>('button')].find((button) => text(button) === 'Retry')!.click()
  await settle(8)
  expect(setupOf(get(state(), 'agents', 'invoices')).tools.find(({ id }) => id === 'match')!.mode).toBe('never')
})

test('Save sets the limit that stands in its field', async () => {
  const { root } = await open('/agents/site?tab=limits')
  const field = root.querySelector<HTMLInputElement>('[name="perRun"]')!
  field.value = '8'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(4)
  field.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true }))
  await settle(8)
  expect(get(state(), 'agents', 'site').perRun).toBe(800)
})

test('an amount that is typed while the one before is saved stays in its field', async () => {
  const { root } = await open('/costs', 'slow')
  await later(2600)
  await budget(root, 'site', '120')
  const field = () => root.querySelector<HTMLInputElement>('[name="budget.site"]')!
  field().focus()
  field().value = '130'
  field().dispatchEvent(new Event('input', { bubbles: true }))
  await later(1700)
  expect([get(state(), 'agents', 'site').budget, field().value]).toEqual([12000, '130'])
}, 15_000)

test('a budget that was refused stays in the field and can be sent again', async () => {
  const { root, context } = await open('/costs', 'refuse')
  await budget(root, 'site', '120')
  const cell = root.querySelector('[name="budget.site"]')!.closest('td')!
  const again = () => [...cell.querySelectorAll('button')].find((button) => text(button) === 'Retry')
  expect([get(state(), 'agents', 'site').budget, root.querySelector<HTMLInputElement>('[name="budget.site"]')!.value, again() !== undefined]).toEqual([16000, '120.00', true])
  expect([text(cell.querySelector('[role="alert"]')), text(root.querySelector('.refused'))]).toEqual(['Not saved.', 'Site mechanic: The server did not take it. Nothing was changed, try again in a moment.'])
  ;(context.show as Ref<Showing>).value = 'normal'
  await settle(4)
  again()!.click()
  await settle(8)
  expect([get(state(), 'agents', 'site').budget, again()]).toEqual([12000, undefined])
  expect(root.querySelector('.ui-table [role="alert"]')).toBeNull()
})

test('a task that did not get through stays in its dialog, and nobody is led to another run', async () => {
  const { root, router, context } = await open('/costs', 'slow')
  await later(2600)
  root.querySelector<HTMLElement>('button[aria-label^="New task"]')!.click()
  await settle(8)
  const dialog = document.querySelector<HTMLDialogElement>('dialog[open]')!
  const field = dialog.querySelector<HTMLTextAreaElement>('textarea')!
  field.value = 'List the unpaid bookings'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(4)
  const runs = state().runs.length
  dialog.querySelector<HTMLElement>('[data-action="startTask"]')!.click()
  await later(500)
  ;(context.show as Ref<Showing>).value = 'offline'
  await later(1300)
  expect([router.currentRoute.value.path, state().runs.length, dialog.open, field.value]).toEqual(['/costs', runs, true, 'List the unpaid bookings'])
  expect(text(dialog.querySelector('[role="alert"]'))).not.toBe('')
}, 15_000)

describe('instructions', () => {
  test('that are typed while the first letters are still being saved are saved after them', async () => {
    const { root } = await open('/agents/refunds?tab=text', 'slow')
    await later(2600)
    await type(root, '\n- Say thank you.')
    await later(600)
    await type(root, '\n- Say good bye.')
    await later(1200)
    expect(field(root).value).toEndWith('- Say thank you.\n- Say good bye.')
    await later(1600)
    expect(field(root).value).toEndWith('- Say thank you.\n- Say good bye.')
    expect(instructions()).toEndWith('- Say thank you.\n- Say good bye.')
  }, 15_000)

  test('that could not be saved go into the draft before it is tested or goes live', async () => {
    const { root, go, context } = await open('/agents/refunds')
    root.querySelector<HTMLElement>('[name="pay.mode"][value="alone"]')!.click()
    await settle(8)
    root.querySelector<HTMLElement>('.draft [data-action="runTest"]')!.click()
    await later(4300)
    expect(get(state(), 'agents', 'refunds').draft?.tested).toBe('TR-1')
    ;(context.show as Ref<Showing>).value = 'offline'
    await go('/agents/refunds?tab=text')
    await type(root, '\n- Say thank you.')
    await later(500)
    await go('/agents')
    ;(context.show as Ref<Showing>).value = 'normal'
    await settle(8)
    await go('/tests/refund-cases')
    ;[...root.querySelectorAll<HTMLElement>('button')].find((button) => text(button).startsWith('Publish version'))!.click()
    await settle(8)
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]')!
    const reason = dialog.querySelector<HTMLInputElement>('[name="reason"]')!
    reason.value = 'We know them'
    reason.dispatchEvent(new Event('input', { bubbles: true }))
    dialog.querySelector<HTMLElement>('[data-action="publishDraft"]')!.click()
    await settle(8)
    expect(instructions()).toEndWith('- Say thank you.')
    expect([get(state(), 'agents', 'refunds').live, get(state(), 'agents', 'refunds').draft?.tested]).toEqual([14, null])
    expect(text(dialog)).toContain('has not been tested as it is now')
  }, 15_000)

  test('that were typed without a connection stay, also while something else is looked at, and are saved when it is back', async () => {
    const { root, go, context } = await open('/agents/refunds?tab=text', 'offline')
    await type(root, '\n- Say thank you.')
    await later(500)
    expect(text(root.querySelector('.write [role="alert"], .write .ui-field__error'))).toContain('No connection since')
    await go('/agents/refunds?tab=limits')
    await go('/agents/refunds?tab=text')
    expect(field(root).value).toEndWith('- Say thank you.')
    expect(instructions()).not.toContain('Say thank you')
    ;(context.show as Ref<Showing>).value = 'normal'
    await settle(8)
    expect(instructions()).toEndWith('- Say thank you.')
    expect(text(root.querySelector('.write'))).not.toContain('No connection since')
  })
})
