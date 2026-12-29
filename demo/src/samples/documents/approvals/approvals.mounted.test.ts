// The approvals as Ines uses them: whoever has had something longest stands first, one opens beside the
// list, reminding, handing over and withdrawing are answered at once and taken back.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { button, key, openView, press, said, submit, text, wide, write } from '../acting'
import { routeSteps } from '../parts/route'
import { openArchive } from '../testing'

let narrow: () => void
beforeEach(() => { narrow = wide() })
afterEach(() => narrow())

const groups = (root: ParentNode): string[] => [...root.querySelectorAll('.ui-table__group .person')].map((each) => text(each).replace(/^([A-Z]{2} ?)+/, ''))
const titles = (root: ParentNode): string[] => [...root.querySelectorAll('.ui-table__row .title')].map(text)
const row = (root: ParentNode, title: string): HTMLElement => [...root.querySelectorAll<HTMLElement>('.ui-table__row')].find((each) => text(each).includes(title))!
const record = (root: ParentNode): HTMLElement => root.querySelector('.ui-detail-beside, .ui-detail-drawer__panel')!
const tab = (root: ParentNode, label: string): HTMLElement => [...root.querySelectorAll<HTMLElement>('.ui-tabs a, .ui-tabs button')].find((each) => text(each).startsWith(label))!

test('by person, the longest wait first; what is late is said once', async () => {
  const { root, go } = await openView('/approvals')
  expect(groups(root)).toEqual(['Henrik Aldag', 'Marta Wieczorek', 'You', 'Jonas Behrends'])
  expect(titles(root)[0]).toBe('Storage agreement 2027')
  expect(text(root.querySelector('.ui-page-header'))).toContain('Storage agreement 2027 is late, it waits for Henrik Aldag.')
  await go('/approvals?order=date')
  expect(titles(root).slice(0, 3)).toEqual(['Storage agreement 2027', 'Insurance renewal 2027', 'Invoice RE-27-0118'])
  await go('/approvals?tab=asked')
  expect(titles(root)).toEqual(['Storage agreement 2027', 'Insurance renewal 2027'])
})

test('whoever is late has the Button one sees first; reminded, it says so, and the record beside the list tells the delay once', async () => {
  const { root } = await openView('/approvals?item=route-DOC-1177')
  const remind = (): HTMLButtonElement[] => [...root.querySelectorAll<HTMLButtonElement>('[data-action="remindApprovers"]')]
  expect(remind().map(({ dataset }) => dataset['variant'])).toEqual(['primary', 'ghost', 'ghost'])
  expect(button('Ask for approval', root).dataset['variant']).not.toBe('primary')
  expect(text(record(root))).toContain('Asked 4 Jan, due yesterday')
  expect(record(root).querySelector('.ui-badge')).toBeNull()
  expect([...record(root).querySelectorAll('dt')].map(text)).toEqual(['From', 'Asked by'])
  await press(remind()[0])
  expect([text(remind()[0]), remind()[0]!.disabled, remind()[0]!.getAttribute('aria-label')]).toEqual(['Reminded', true, expect.stringMatching(/^Reminded today, 09:1\d/)])
  // More than one is said on the Button: a word to Marta is about all she has.
  expect(text(remind()[1])).toBe('Remind about 3')
  // What was pressed changes, and no Button elsewhere with it.
  expect(button('Ask for approval', root).dataset['variant']).not.toBe('primary')
})

test('one reminder a day, for one or for all that somebody has', async () => {
  const { root, engine } = await openView('/approvals?item=route-DOC-1177')
  expect(text(record(root))).toContain('Do we have 260 places')
  expect(button('Open as a page', record(root)).getAttribute('href')).toEndWith('/documents/DOC-1177?tab=approval')
  await press(button('Remind Henrik Aldag', record(root)))
  expect(said()).toContain('Henrik Aldag reminded of Storage agreement 2027')
  expect(text(record(root))).toContain('reminded now')
  expect(button('Remind Henrik Aldag', record(root))).toBeUndefined()
  await press(button('Undo'))
  expect(button('Remind Henrik Aldag', record(root))).toBeTruthy()
  await press(root.querySelectorAll<HTMLElement>('[data-action="remindApprovers"]')[1])
  expect(said()).toContain('Marta Wieczorek reminded of 3 documents')
  expect(engine.context.tables.routes.filter(({ remindedAt }) => remindedAt !== null && remindedAt.startsWith('2027-01-12'))).toHaveLength(3)
})

test('a step is handed over with a reason, and the row goes to whoever has it now', async () => {
  const { root } = await openView('/approvals?item=route-DOC-1177')
  await key('h')
  const dialog = [...document.querySelectorAll<HTMLElement>('dialog[open]')].at(-1)!
  expect(text(dialog)).toContain('It waits for Henrik Aldag.')
  await submit('dialog[open] form')
  expect(dialog.querySelectorAll('[aria-invalid="true"]')).toHaveLength(2)
  await write('to', 'leyla', dialog)
  await write('reason', 'On holiday until Monday', dialog)
  await submit('dialog[open] form')
  expect(said()).toMatch(/Storage agreement 2027 is with .+ now/)
  expect(groups(root)).not.toContain('Henrik Aldag')
  await press(button('Undo'))
  expect(groups(root)[0]).toBe('Henrik Aldag')
})

test('withdrawn is finished: it leaves the list and stands under Finished, until it is taken back', async () => {
  const { root, go } = await openView('/approvals')
  await press(row(root, 'Insurance renewal').querySelector<HTMLElement>('.ui-table__actions button'))
  await press([...row(root, 'Insurance renewal').querySelectorAll<HTMLElement>('[role="menuitem"]')].find((each) => text(each).startsWith('Withdraw')))
  expect(titles(root)).not.toContain('Insurance renewal 2027')
  expect(text(tab(root, 'Open'))).toBe('Open 8')
  await go('/approvals?tab=finished')
  expect(text(row(root, 'Insurance renewal'))).toContain('Withdrawn')
  // Nobody has it any more. The sentence over the tabs stays, so that they do not move with a press on one of them.
  expect(row(root, 'Insurance renewal').querySelector('.ui-approval-route')!.getAttribute('aria-label')).toStartWith('Withdrawn')
  expect(text(root.querySelector('.ui-page-header'))).toContain('Storage agreement 2027 is late')
  await press(button('Undo'))
  expect(titles(root)).not.toContain('Insurance renewal 2027')
})

test('somebody else decides while one looks on: the list is right without a reload', async () => {
  const { root, engine } = await openView('/approvals')
  const renewal = engine.context.tables.routes.find(({ id }) => id === 'route-DOC-1177')!
  engine.context.update('routes', renewal.id, { state: 'done', finishedAt: engine.context.now() })
  await key('Shift')
  expect(titles(root)).not.toContain('Storage agreement 2027')
  expect(text(root.querySelector('.ui-page-header'))).toContain('Nothing is late.')
})

test('two who have to agree are both named, one searches by who has it, and a reminder says how many it is about', async () => {
  const { root, go, engine } = await openView('/approvals?search=Aldag')
  // What Henrik has, and what he wrote.
  expect(titles(root)).toEqual(['Storage agreement 2027', 'Ammonia alarm Nordhafen'])
  const lease = engine.context.tables.routes.find(({ document, state }) => document === 'DOC-0988' && state === 'open')!
  engine.context.update('routes', lease.id, { steps: [{ people: ['henrik', 'ines'], rule: 'all', decisions: [] }] })
  await go('/approvals')
  expect(groups(root)).toContain('You and Henrik Aldag')
  await go('/approvals?order=date')
  expect(text(row(root, 'Ammonia alarm'))).toContain('You and Henrik Aldag')
  await go('/approvals')
  const marta = (): HTMLElement => root.querySelectorAll<HTMLElement>('[data-action="remindApprovers"]')[1]!
  expect(marta().getAttribute('aria-label')).toBe('Remind Marta Wieczorek of 3 documents')
  engine.context.update('routes', engine.context.tables.routes.find(({ document }) => engine.context.get('documents', document).title === 'Lighting hall 2')!.id, { remindedAt: engine.context.now() })
  await key('Shift')
  expect(marta().getAttribute('aria-label')).toBe('Remind Marta Wieczorek of 2 documents')
  expect(text(marta())).toBe('Remind about 2')
})

test('what came back to whoever asked is to be put right, and nobody reminds themselves', async () => {
  const { root, engine } = await openView('/approvals?item=route-DOC-1177')
  const asked = engine.context.tables.routes.find(({ id }) => id === 'route-DOC-1177')!
  engine.context.update('routes', asked.id, { state: 'sentBack', steps: [{ people: ['henrik'], rule: 'one', decisions: [{ by: 'henrik', at: engine.context.now(), answer: 'sentBack', comment: 'No room before March.' }] }] })
  await key('Shift')
  expect(text(record(root))).toContain('No room before March.')
  expect(text(root)).not.toMatch(/Remind (you|Ines)/)
  expect(button('See what has to change', record(root)).getAttribute('href')).toEndWith('/documents/DOC-1177?tab=approval')
})

test('of two who have it one hands over: the other keeps the time and the answer they had', async () => {
  const archive = openArchive()
  const route = () => archive.engine.context.shown('routes', archive.engine.context.tables.routes.find(({ document }) => document === 'DOC-0988')!.id)
  const since = '2027-01-08T06:55:00.000Z'
  archive.engine.context.update('routes', route().id, { since, steps: [{ people: ['ines', 'leyla'], rule: 'all', decisions: [] }] })
  await archive.send('handOverStep', 'DOC-0988', { to: 'marta', reason: 'Away' })
  expect(route().since).toBe(since)
  expect(routeSteps(route())[0]!.people.map(({ name, handedFrom }) => [name, handedFrom?.name])).toEqual([['Marta Wieczorek', 'Ines Kollmar'], ['Leyla Sandkamp', undefined]])
  await archive.send('handOverStep', 'DOC-1177', { from: 'henrik', to: 'leyla', reason: 'Away' })
  // Handed on once more, the first time is not forgotten.
  archive.wait(60_000)
  await archive.send('handOverStep', 'DOC-1177', { from: 'leyla', to: 'jonas', reason: 'She is ill' })
  const { id: storage } = archive.document('DOC-1177')
  expect(archive.read('document', { id: storage }).history.filter(({ what }) => what === 'handedOver').map(({ by, to, said: why }) => [by, to, why])).toEqual([['Leyla Sandkamp', 'Jonas Behrends', 'She is ill'], ['Henrik Aldag', 'Leyla Sandkamp', 'Away']])
  expect(archive.engine.context.shown('routes', 'route-DOC-1177').since > since).toBe(true)
})

test('under "I asked for" the head speaks of these, and a count of the year does not stand over another time', async () => {
  const { root, engine, go } = await openView('/approvals')
  engine.context.update('routes', engine.context.tables.routes.find(({ askedBy, state }) => askedBy !== 'ines' && state === 'open')!.id, { due: '2027-01-02', since: '2026-12-20T08:00:00.000Z' })
  await go('/approvals')
  expect(text(root.querySelector('.ui-page-header'))).toContain('2 are late.')
  await go('/approvals?tab=asked')
  expect(text(root.querySelector('.ui-page-header'))).toContain('Storage agreement 2027 is late')
  await go('/approvals?tab=finished&t=lastYear')
  expect(text(tab(root, 'Finished'))).toBe('Finished')
})

test('what was decided is read in the version it was decided about', async () => {
  const { root, engine } = await openView('/approvals?tab=finished')
  const contract = engine.context.tables.routes.find(({ state, document }) => state === 'done' && engine.context.get('documents', document).title === 'Service contract 2027')!
  const before = engine.context.tables.versions.find(({ document }) => document === contract.document)!
  engine.context.insert('versions', { ...before, id: `${contract.document}/2`, number: 2 })
  engine.context.update('documents', contract.document, { version: 2 })
  await key('Shift')
  await press(row(root, 'Service contract').querySelector<HTMLElement>('.ui-table__actions button'))
  await press([...row(root, 'Service contract').querySelectorAll<HTMLElement>('[role="menuitem"]')][0])
  expect(text([...document.querySelectorAll('dialog[open]')].at(-1))).toContain('Version 1 of 2, not the current one.')
})

test('asked for a day that is over or nobody, the server says no; one word reminds of all that is left', async () => {
  const archive = openArchive()
  expect((await archive.send('askForApproval', 'DOC-0412', { people: [], due: '2027-01-20' })).refused).toBeTruthy()
  // An invoice has its people and their order: whoever asks can add somebody, and not leave one out.
  const invoice = archive.engine.context.tables.documents.find(({ type, state, amount }) => type === 'invoice' && state === 'approved' && (amount ?? 0) > 1_000_000)!.id
  const ask = async (people: string[], more = {}): Promise<unknown> => (await archive.send('askForApproval', invoice, { people, due: '2027-01-20', ...more })).refused
  expect(await ask(['jonas', 'ines'])).toBeTruthy()
  expect(await ask(['ines', 'jonas', 'marta'])).toBeTruthy()
  expect(await ask(['jonas', 'ines', 'marta'], { all: true })).toBeTruthy()
  expect(await ask(['jonas', 'henrik', 'ines', 'marta'])).toBeFalsy()
  expect((await archive.send('remindApprovers', undefined, { documents: ['DOC-1177'] })).documents).toBe(1)
  expect((await archive.send('remindApprovers', undefined, { documents: ['DOC-1177'] })).refused).toMatchObject({ reason: 'reminded' })
})
