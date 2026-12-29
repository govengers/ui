// The January of Ines: she looks through what may go, keeps one or two, has the rest destroyed, and what
// remains is a record. Nothing of it can be undone, so it is asked for in full.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { all, button, key, openView, press, said, submit, text, wide, write } from '../acting'
import { textOf } from '../papers'
import { openArchive } from '../testing'
import { historyOf } from '../world/history'

let narrow: () => void
beforeEach(() => { narrow = wide() })
afterEach(() => narrow())

const rows = (root: ParentNode): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('.ui-table__row')]
const row = (root: ParentNode, title: string): HTMLElement => rows(root).find((each) => text(each).includes(title))!
const tabs = (root: ParentNode): string[] => [...root.querySelectorAll('.ui-tabs a')].map(text)
const record = (root: ParentNode): string => text(root.querySelector('.ui-detail-beside:not(.ui-detail-beside-leave-active) h2'))
const dialog = (): HTMLElement => [...document.querySelectorAll<HTMLElement>('dialog[open]')].at(-1)!
/** The clock of the application runs by itself; six seconds and a bit are enough for all of them. */
async function until(there: () => boolean): Promise<void> {
  for (let turn = 0; turn < 140 && !there(); turn += 1) {
    await new Promise((resolve) => setTimeout(resolve, 60))
    await settle(4)
  }
  expect(there()).toBe(true)
}

test('53 to decide, the kinds with the fewest first; what is on hold is not among them', async () => {
  const { root } = await openView('/retention')
  expect(tabs(root)).toEqual(['To decide 53', 'On hold 2', 'Rules', 'Records 1'])
  expect(text(root.querySelector('.ui-page-header'))).toContain('55 documents had to be kept until 31 Dec 2026. 2 of them are on hold and stay.')
  expect(rows(root)).toHaveLength(53)
  expect(text(rows(root)[0])).toContain('Annual accounts 2015')
  expect(row(root, 'Water damage Ostertor')).toBeUndefined()
  expect(text(root.querySelector('.ui-action-bar button'))).toBe('Destroy 53…')
})

test('put on hold beside its page: the next one follows, and Undo brings it back', async () => {
  const { root, engine } = await openView('/retention?item=DOC-0201')
  expect(record(root)).toBe('Delivery of 4 May 2020: goods too warm')
  await key('h')
  await submit('dialog[open] form')
  expect(dialog().querySelector('[aria-invalid="true"]')).toBeTruthy()
  await write('reason', 'Claim of the customer, still open', dialog())
  await submit('dialog[open] form')
  expect(said()).toContain('Delivery of 4 May 2020: goods too warm is on hold')
  expect(record(root)).toBe('Your letter on the delivery of 7 May 2020')
  expect(tabs(root).slice(0, 2)).toEqual(['To decide 52', 'On hold 3'])
  expect(engine.context.shown('documents', 'DOC-0201').hold).toMatchObject({ reason: 'Claim of the customer, still open', by: 'ines' })
  await press(button('Undo'))
  expect(tabs(root).slice(0, 2)).toEqual(['To decide 53', 'On hold 2'])
})

test('read large, one after the other: a key goes on, and so does a decision', async () => {
  const { root } = await openView('/retention?item=DOC-0201')
  await press(root.querySelector<HTMLElement>('.kept button'))
  const large = dialog()
  const head = (): string => text(large.querySelector('.steps h2'))
  expect(head()).toBe('Delivery of 4 May 2020: goods too warm')
  expect(text(large.querySelector('.steps'))).toContain('2 of 53')
  await key('j')
  expect(head()).toBe('Your letter on the delivery of 7 May 2020')
  expect(record(root)).toBe(head())
  await key('h')
  await write('reason', 'Claim of the customer, still open')
  await submit('dialog[open] form')
  expect(head()).toBe('Your new contact, September 2020')
  expect(text(large.querySelector('.steps'))).toContain('3 of 52')
  expect(tabs(root).slice(0, 2)).toEqual(['To decide 52', 'On hold 3'])
})

test('two are kept longer, to the end of a year; the ticks go with them', async () => {
  const { root } = await openView('/retention')
  for (const title of ['Way across the yard', 'Alarm of 12 August']) await press(row(root, title).querySelector<HTMLElement>('input'))
  expect(root.querySelector('.ui-action-bar')).toBeNull()
  expect(button('Destroy 2…', root)).toBeUndefined()
  await press(root.querySelector<HTMLElement>('[data-action="extendRetention"]'))
  await write('reason', 'The audit has asked for them', dialog())
  await submit('dialog[open] form')
  expect(said()).toContain('2 documents are kept until 31 Dec 2027')
  expect(tabs(root)[0]).toBe('To decide 51')
  expect(text(root.querySelector('.ui-action-bar button'))).toBe('Destroy 51…')
})

test('a hold is released with a reason, and the document is to be decided again', async () => {
  const { root, engine } = await openView('/retention?tab=hold')
  expect(text(row(root, 'first report'))).toContain('Insurance claim water damage Ostertor 2020, still open')
  await press(row(root, 'first report').querySelector<HTMLElement>('[data-action="releaseHold"]'))
  expect(text(dialog())).toContain('Its time is over')
  await write('reason', 'Settled', dialog())
  await submit('dialog[open] form')
  expect(tabs(root).slice(0, 2)).toEqual(['To decide 54', 'On hold 1'])
  // Who put it on hold, and why, is still told once nothing holds it any more.
  const [released] = engine.context.rows('documents').filter(({ title, hold }) => title.includes('first report') && hold === null)
  const told = historyOf(engine.context, released!).map(({ what, by, said }) => [what, by, said])
  expect(told).toContainEqual(['released', 'Ines Kollmar', 'Settled'])
  expect(told).toContainEqual(['held', 'Marta Wieczorek', 'Insurance claim water damage Ostertor 2020, still open'])
})

test('destroying wants the number, cannot be undone, and leaves a record that opens', async () => {
  const { root, engine, router } = await openView('/retention')
  await press(root.querySelector<HTMLElement>('.ui-action-bar button'))
  expect(text(dialog())).toContain('This cannot be undone.')
  expect(text(dialog())).toContain('1 set of annual accounts, 16 letters and 36 vouchers')
  expect([...dialog().querySelectorAll('.which li')].map(text)).toHaveLength(53)
  expect(text(dialog().querySelector('.which li'))).toBe('Annual accounts 2015DOC-0001, Dr. Hartig, 14 Jun 2016')
  expect(text(dialog())).toContain('Shred the paper, too: Annual accounts 2015 in binder A, tab 1')
  expect((document.activeElement as HTMLElement).getAttribute('name')).toBe('confirm')
  await write('confirm', '35', dialog())
  await submit('dialog[open] form')
  expect(engine.context.tables.destructions).toHaveLength(0)
  await write('confirm', '53', dialog())
  await submit('dialog[open] form')
  expect(text(root.querySelector('.running'))).toContain('Destroying 53 documents')
  await until(() => root.querySelector('.after') !== null)
  expect(text(root.querySelector('.after'))).toContain('53 files are destroyed')
  // The paper is still in its binder: that is said where one reads it, not only on the small page.
  expect(text(root.querySelector('.after .shred'))).toBe('Still to be shredded: Annual accounts 2015 in binder A, tab 1')
  expect(text(root)).toContain('Nothing to decide until 31 Dec 2027')
  expect(tabs(root)).toEqual(['To decide 0', 'On hold 2', 'Rules', 'Records 2'])
  expect(button('Undo')).toBeUndefined()
  await press(button('Open the record', root))
  expect(router.currentRoute.value.name).toBe('document')
  expect(text(root.querySelector('h1'))).toBe('Record of destruction 2027-01')
  expect(text(root.querySelector('.ui-breadcrumb'))).toContain('Destruction records')
  expect(root.querySelectorAll('.record td:first-child').length).toBeGreaterThanOrEqual(53)
  // Nothing is left to say under the title: no place is held for it on the next visit.
  engine.show('slow')
  void router.push('/retention')
  await until(() => root.querySelector('[data-page="retention"]') !== null)
  expect(root.querySelector('.ui-page-header__subtitle')).toBeNull()
}, 15_000)
test('while it is read a sentence as long as the one that comes holds its lines, and the advice stands over the list', async () => {
  const { root } = await openView('/retention', { show: 'loading' })
  expect(text(root.querySelector('.ui-page-header__subtitle [aria-hidden="true"]'))).toBe('50 documents had to be kept until 31 Dec 2026. 2 of them are on hold and stay.')
  expect(text(root.querySelector('.advice'))).toContain('Tick what has to stay')
})

test('the bar says what the red Button is about, and while it runs the record is written beside it, line by line', async () => {
  const { root, engine } = await openView('/retention')
  expect(text(root.querySelector('.ui-action-bar'))).toContain('1 set of annual accounts, 16 letters and 36 vouchers')
  expect(text(root.querySelector('.advice'))).toBe('Tick what has to stay. The rest is destroyed together.')
  await press(root.querySelector<HTMLElement>('.ui-action-bar button'))
  await write('confirm', '53', dialog())
  await submit('dialog[open] form')
  const lines = (): string[] => [...root.querySelectorAll('.running .record tbody td:first-child')].map(text)
  await until(() => lines().length >= 4)
  expect(lines()).toHaveLength(engine.context.tables.destructions[0]!.done)
  expect(text(root.querySelector('.running .record h2'))).toBe('Record of destruction 2027-01')
  // The first page is full with 26: it goes on with the next one, which nobody has signed yet.
  await until(() => text(root.querySelector('.running .record')).startsWith('Record of destruction 2027-01, continued'))
  expect(lines()).toHaveLength(engine.context.tables.destructions[0]!.done - 26)
  expect(root.querySelector('.running .closing')).toBeNull()
  await until(() => root.querySelector('.after') !== null)
  expect(root.querySelectorAll('.after .record tbody tr')).toHaveLength(26)
}, 15_000)

test('stopped, what is gone has its record and the rest is still there to decide', async () => {
  const { root, engine } = await openView('/retention')
  await press(root.querySelector<HTMLElement>('.ui-action-bar button'))
  await write('confirm', '53', dialog())
  await submit('dialog[open] form')
  await until(() => (engine.context.tables.destructions[0]?.done ?? 0) >= 4)
  await press(button('Stop', root))
  const { done } = engine.context.tables.destructions[0]!
  // A record of a run that was stopped is not that of a smaller list.
  const [record] = engine.context.rows('documents').filter(({ title }) => title === 'Record of destruction 2027-01')
  expect(textOf(record!.paper!).map((block) => block.text)).toContain(`Documents ${done} of 53. Stopped by hand, the other ${53 - done} are untouched.`)
  expect(text(root.querySelector('.after .words h2'))).toBe(`Stopped: ${done} are destroyed, ${53 - done} are still here`)
  expect(rows(root)).toHaveLength(53 - done)
  // The binder of the first run is still full after the second one.
  expect(text(root.querySelector('.after .shred'))).toBe('Still to be shredded: Annual accounts 2015 in binder A, tab 1')
  await press(root.querySelector<HTMLElement>('.ui-action-bar button'))
  await write('confirm', String(53 - done), dialog())
  await submit('dialog[open] form')
  await until(() => root.querySelector('.after') !== null)
  expect(text(root.querySelector('.after .shred'))).toBe('Still to be shredded: Annual accounts 2015 in binder A, tab 1')
}, 20_000)

test('what is ticked to stay is still ticked after a look elsewhere', async () => {
  const { root, go } = await openView('/retention')
  const box = (): HTMLInputElement => root.querySelector<HTMLInputElement>('tbody tr[data-key] input[type="checkbox"]')!
  await press(box())
  await go('/library')
  await go('/retention')
  expect(box().checked).toBe(true)
  // As long as something is ticked it is not to be destroyed with the rest by one press.
  expect(root.querySelector('.ui-action-bar [data-action="destroyDocuments"]')).toBeNull()
})

test('a record of destruction stays what it is, and nothing else becomes one', async () => {
  const { engine, send } = openArchive()
  const { id } = engine.context.tables.documents.find(({ type }) => type === 'record')!
  const reason = async (document: string, body: object): Promise<string | undefined> => (await send('updateDocument', document, body)).refused?.['reason']
  expect(await reason(id, { type: 'instruction' })).toBe('proof')
  expect(await reason(id, { date: '2020-01-01' })).toBe('proof')
  expect(await reason(id, { title: 'Something else' })).toBe('proof')
  expect(await reason(id, { tags: ['2026'] })).toBeUndefined()
  expect(await reason('DOC-0201', { type: 'record' })).toBe('proof')
  // What would be refused is not offered.
  const { root } = await openView(`/documents/${id}`)
  expect(root.querySelector('.ui-page-header [data-action="uploadVersion"]')).toBeNull()
  expect(all('.details [name="type"], .details [name="date"]')).toHaveLength(0)
})

test('rules that could not be read say so and count nothing', async () => {
  const { root } = await openView('/retention?tab=rules', { show: 'error' })
  expect(rows(root)).toHaveLength(0)
  expect(button('Retry', root)).toBeTruthy()
})

test('the rules say what is kept how long and when the next ones come up', async () => {
  const { root } = await openView('/retention?tab=rules')
  expect(text(rows(root)[0])).toBe('VouchersInvoices, bank statementsFrom the end of its year424 filed now8 yearsEnd of the year on the document42448 after 31 Dec 2027')
  expect(text(root)).toContain('Set by Velbrink Cold Storage GmbH, not legal advice.')
})
