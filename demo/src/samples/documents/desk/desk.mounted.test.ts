// The desk as a person works it: nine wait, a decision takes one away and opens the next, Undo brings
// it back to where it was, and what stands beside the page points at the page.
import { afterAll, beforeAll, describe, expect, spyOn, test } from 'bun:test'
import { nextTick } from 'vue'
import { settle } from '../../../../../scripts/test/mount'
import { Refusal } from '../../../fake/query'
import { all, button, comes, key, marked, openView, press, pushed, said, sized, submit, text, wide, write, type Open } from '../acting'
import { reads } from '../world/reads'

const open = (path = '/desk', options: Parameters<typeof openView>[1] = {}): Promise<Open> => openView(path, options)
let unsized: () => void
beforeAll(() => { unsized = sized() })
afterAll(() => unsized())

const rows = (root: ParentNode): string[] => [...root.querySelectorAll('.ui-item__title')].map(text)
const current = (root: ParentNode): string => text(root.querySelector('.ui-item [aria-current] .ui-item__title'))
/** The next document is meant only after a moment: a second press was for the one before. */
const settled = (): Promise<unknown> => new Promise((resolve) => setTimeout(resolve, 420))

test('nine wait, the most urgent one lies open with what was found out about it', async () => {
  const { root } = await open()
  expect(rows(root)).toHaveLength(9)
  expect(current(root)).toBe('Invoice RE-27-0118')
  expect(text(root.querySelector('.ui-app-shell__nav a'))).toBe('Desk9')
  expect(text(root.querySelector('.ui-checklist'))).toContain('€288.00 more than the offer, net')
  expect(text(root.querySelector('.ui-checklist'))).toContain('Labour: 22 h billed, 19 h offered.')
  expect(marked(root)).toEqual(['line-4'])
  expect(text(root.querySelector('[data-pane="side"] [aria-current="step"]'))).toContain('Ines Kollmar')
})

describe('a decision', () => {
  test('takes the document away, opens the next one and says how many are left; Undo brings it back', async () => {
    const { root, engine } = await open()
    const before = rows(root)
    await press(root.querySelector<HTMLElement>('[data-action="approveDocument"]'))
    expect(rows(root)).toEqual(before.slice(1))
    expect(current(root)).toBe('Lease Ostertor cold hall')
    expect(text(document.activeElement)).toBe('Lease Ostertor cold hall, 8 left')
    expect(text(root.querySelector('.ui-app-shell__nav a'))).toBe('Desk8')
    expect(text(document.querySelector('.ui-toast'))).toContain('Invoice RE-27-0118 approved, Marta Wieczorek decides next')
    expect(engine.context.shown('documents', 'DOC-1187').waitingFor).toBe('Marta Wieczorek')
    await press(button('Undo'))
    expect(rows(root)).toEqual(before)
    expect(current(root)).toBe('Invoice RE-27-0118')
    expect(engine.context.shown('documents', 'DOC-1187').waitingFor).toBe('Ines Kollmar')
  })

  test('pressed twice decides one document, not two', async () => {
    const { root } = await open()
    // The second press comes at once, however long a slow machine takes to draw the next document.
    const clock = spyOn(performance, 'now').mockReturnValue(performance.now())
    await key('a')
    await key('a')
    clock.mockRestore()
    expect(rows(root)).toHaveLength(8)
    await settled()
    await key('a')
    expect(rows(root)).toHaveLength(7)
  })

  test('a double click decides one, too: its second half lies over the next document', async () => {
    const { root } = await open()
    const approve = (): HTMLElement => root.querySelector<HTMLElement>('[data-action="approveDocument"]')!
    await press(approve())
    await press(approve())
    expect(rows(root)).toHaveLength(8)
    await settled()
    await press(approve())
    expect(rows(root)).toHaveLength(7)
  })

  test('is one at a time: what is on its way to the trash is not filed as well', async () => {
    const { root, engine } = await open('/desk?doc=DOC-1192')
    await new Promise((resolve) => setTimeout(resolve, 2))
    root.querySelector<HTMLElement>('[data-action="trashDocuments"]')!.click()
    await nextTick()
    expect(root.querySelector<HTMLButtonElement>('[data-action="fileDocument"]')!.disabled).toBe(true)
    await key('f')
    await settle(12)
    expect(engine.context.shown('documents', 'DOC-1192')).toMatchObject({ state: 'incoming', folder: null })
    expect(engine.context.shown('documents', 'DOC-1192').trashedAt).not.toBeNull()
    const answer = await engine.fetch('/api/v1/calls/fileDocument?id=DOC-1192', { method: 'POST', body: JSON.stringify({ type: 'inspection', folder: 'nordhafen', partner: null, date: '2027-01-08' }) })
    expect(answer.ok).toBe(false)
    expect(engine.context.shown('documents', 'DOC-1192').folder).toBeNull()
  })

  test('answered late, it leaves the one on the screen that the person has gone on to', async () => {
    const { root } = await open()
    await new Promise((resolve) => setTimeout(resolve, 2))
    root.querySelector<HTMLElement>('[data-action="approveDocument"]')!.click()
    await press(root.querySelector<HTMLElement>('[data-row="DOC-1192"] .ui-item__press'))
    await settle(12)
    expect(rows(root)).toHaveLength(8)
    expect(current(root)).toBe('Receiver B2, inspection January 2027')
  })

  test('a document can be filed from its first moment: its folder comes with it', async () => {
    const { root, engine } = await open()
    root.querySelector<HTMLElement>('[data-row="DOC-1192"] .ui-item__press')!.click()
    while (root.querySelector('#desk-file') === null) await new Promise((resolve) => setTimeout(resolve))
    root.querySelector<HTMLFormElement>('#desk-file')!.requestSubmit()
    await settle(8)
    expect(engine.context.shown('documents', 'DOC-1192').state).toBe('filed')
  })

  test('sent back has the finding as its reason, and none without a reason', async () => {
    const { engine } = await open()
    await key('r')
    const reason = document.querySelector<HTMLTextAreaElement>('[name="reason"]')!
    expect(reason.value).toBe('Offer overhaul compressor 2 says 19 h for Labour, the invoice 22 h. Please clear up the €288.00.')
    await write('reason', '')
    await submit('dialog form')
    expect(engine.context.shown('documents', 'DOC-1187').state).toBe('inApproval')
    await write('reason', 'The offer says 19 h.')
    await submit('dialog form')
    expect(engine.context.shown('documents', 'DOC-1187')).toMatchObject({ state: 'sentBack', waitingFor: 'Jonas Behrends' })
  })

  test('that waits no longer when a link leads to it is not quietly another one', async () => {
    const { root, router } = await open('/desk')
    await press(root.querySelector<HTMLElement>('[data-action="approveDocument"]'))
    await router.push('/library')
    await settle(4)
    await router.push('/desk?doc=DOC-1187')
    await settle(12)
    expect(text(root.querySelector('[data-pane="main"]'))).toContain('This document is not waiting for you')
    expect(button('Approve', root)).toBeUndefined()
    await key('a')
    expect(rows(root)).toHaveLength(8)
    expect(button('Open the document', root)!.getAttribute('href')).toEndWith('/documents/DOC-1187')
    await press(button('Next document', root.querySelector('[data-pane="main"]')!))
    expect(current(root)).toBe('Lease Ostertor cold hall')
    expect(router.currentRoute.value.query['doc']).toBe('DOC-0412')
  })

  test('comes back to the list when it waits again', async () => {
    const { root, engine } = await open()
    const { id, steps } = engine.context.tables.routes.find((route) => route.document === 'DOC-1187' && route.state === 'open')!
    await press(root.querySelector<HTMLElement>('[data-action="approveDocument"]'))
    expect(rows(root)).toHaveLength(8)
    engine.context.update('routes', id, { steps })
    await pushed(engine)
    expect(rows(root)).toHaveLength(9)
  })

  test('that somebody else has taken away meanwhile stays on the screen and says so', async () => {
    const { root, engine } = await open('/desk?doc=DOC-0988')
    engine.context.update('routes', engine.context.tables.routes.find((route) => route.document === 'DOC-0988' && route.state === 'open')!.id, { state: 'withdrawn' })
    await pushed(engine)
    expect(rows(root)).toHaveLength(8)
    expect(text(root.querySelector('[data-pane="side"]'))).toContain('This no longer waits for you.')
    await press(button('Next document', root.querySelector('[data-pane="side"]')!))
    expect(current(root)).toBe('Forklift lease January 2027')
  })

  test('that lies on top by itself does not change under the hand either', async () => {
    const { root, engine } = await open()
    engine.context.update('routes', engine.context.tables.routes.find((route) => route.document === 'DOC-1187' && route.state === 'open')!.id, { state: 'withdrawn' })
    await pushed(engine)
    expect(rows(root)).toHaveLength(8)
    expect(text(root.querySelector('[data-pane="main"] h2'))).toStartWith('Invoice RE-27-0118')
    await key('a')
    expect(rows(root)).toHaveLength(8)
    expect(text(root.querySelector('[data-pane="side"]'))).toContain('This no longer waits for you.')
    await press(button('Next document', root.querySelector('[data-pane="side"]')!))
    expect(current(root)).toBe('Lease Ostertor cold hall')
    expect(text(root.querySelector('[data-pane="side"]'))).not.toContain('This no longer waits for you.')
  })

  test('refused after the person has gone on is said where they are, and leads back', async () => {
    const { root, engine } = await open('/desk?doc=DOC-0412')
    const { id, version } = engine.context.tables.routes.find(({ document: of, state }) => of === 'DOC-0412' && state === 'open')!
    engine.context.update('routes', id, { version: version + 1 })
    await new Promise((resolve) => setTimeout(resolve, 2))
    root.querySelector<HTMLElement>('[data-action="approveDocument"]')!.click()
    root.querySelector<HTMLElement>('[data-row="DOC-1192"] .ui-item__press')!.click()
    await settle(20)
    expect(text(document.querySelector('.ui-toast'))).toContain('Nothing was saved for Lease Ostertor cold hall')
    expect(text(document.querySelector('.ui-toast'))).toContain('has a version 5 by now')
    await press(button('Show', document.querySelector('.ui-toast')!))
    expect(current(root)).toBe('Lease Ostertor cold hall')
  })
})

test('refused after a look at another document, it is said where the first one is open once more', async () => {
  const { root, engine } = await open('/desk?doc=DOC-0412')
  const { id, version } = engine.context.tables.routes.find(({ document: of, state }) => of === 'DOC-0412' && state === 'open')!
  engine.context.update('routes', id, { version: version + 1 })
  await new Promise((resolve) => setTimeout(resolve, 2))
  const go = async (to: string): Promise<void> => { root.querySelector<HTMLElement>(`[data-row="${to}"] .ui-item__press`)!.click(); await settle(1) }
  root.querySelector<HTMLElement>('[data-action="approveDocument"]')!.click()
  await go('DOC-1192')
  await go('DOC-0412')
  await settle(20)
  expect(current(root)).toBe('Lease Ostertor cold hall')
  expect(`${text(document.querySelector('.ui-toast'))} ${text(root.querySelector('[data-pane="side"]'))}`).toContain('has a version 5 by now')
})

test('a step is handed over in the version one had before one', async () => {
  const { root, engine } = await open('/desk?doc=DOC-0412')
  await press(button('Hand over', root))
  await write('reason', 'I am away.', document.querySelector('dialog[open]')!)
  await comes(engine)
  const dialog = document.querySelector<HTMLElement>('dialog[open]')!
  await write('to', 'jonas', dialog)
  await submit('dialog[open] form')
  expect(text(dialog)).toContain('has a version 5 by now')
  expect(dialog.querySelector('textarea')!.value).toBe('I am away.')
  expect(engine.context.shown('documents', 'DOC-0412').waitingFor).toContain('Ines Kollmar')
})

test('on a phone the refusal stands on the panel that was answered in, not behind it', async () => {
  const restore = wide(390)
  const { root, engine } = await open('/desk?doc=DOC-0412')
  await press(root.querySelector<HTMLElement>('.finding'))
  const { id, version } = engine.context.tables.routes.find(({ document: of, state }) => of === 'DOC-0412' && state === 'open')!
  engine.context.update('routes', id, { version: version + 1 })
  await press(button('Approve', document.querySelector('dialog[open]')!))
  restore()
  expect(text(document.querySelector('dialog[open]'))).toContain('Lease Ostertor cold hall has a version 5 by now. Look at it before you answer.')
})

test('on a phone a press on what is marked opens the panel at what was found there', async () => {
  const restore = wide(390)
  const { root } = await open('/desk?doc=DOC-1187')
  root.querySelector('.ui-page-sheet')!.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 400, clientY: 500 }))
  await settle(8)
  restore()
  expect(document.querySelector('dialog[open]')?.contains(document.activeElement)).toBe(true)
  expect(document.activeElement!.hasAttribute('data-mark-of')).toBe(true)
})

describe('the post', () => {
  test('a field shows its place on the page, the doubtful one says why; filed it is in the folder', async () => {
    const { root, engine } = await open('/desk?doc=DOC-1192')
    expect(text(root.querySelector('.unsure'))).toContain('Read as 8 Jan 2029, the scan is faint. Please check.')
    // Reading it again is the work, so it stands first, with its line of the page.
    expect(all('#desk-file input', root)[0]!.getAttribute('name')).toBe('nextInspection')
    expect(all('#desk-file .strip', root)).toHaveLength(1)
    root.querySelector('[name="object"]')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    await settle(2)
    expect(marked(root, '[data-lit]')).toEqual(['object'])
    await submit('#desk-file')
    expect(engine.context.shown('documents', 'DOC-1192')).toMatchObject({ state: 'filed', path: 'Sites\u00a0/ Nordhafen' })
    expect(text(document.querySelector('.ui-toast'))).toContain('Filed in Sites / Nordhafen')
    expect(document.querySelector('.ui-toast a')!.getAttribute('href')).toEndWith('/library/nordhafen?item=DOC-1192')
    expect(rows(root)).toHaveLength(8)
  })

  test('the doubtful value stays where it is while it is corrected', async () => {
    const { root } = await open('/desk?doc=DOC-1192')
    await write('nextInspection', '1/8/2028')
    root.querySelector('[name="nextInspection"]')!.dispatchEvent(new FocusEvent('blur'))
    await settle(4)
    expect(root.querySelector('#desk-file .unsure')).toBeNull()
    expect(all('#desk-file input', root)[0]!.getAttribute('name')).toBe('nextInspection')
    expect(all('#desk-file .strip', root)).toHaveLength(1)
  })

  test('the next inspection lies after the last one', async () => {
    const { root, engine } = await open('/desk?doc=DOC-1192')
    await write('nextInspection', '1/8/2019')
    await submit('#desk-file')
    expect(engine.context.shown('documents', 'DOC-1192').state).toBe('incoming')
    expect(text(root.querySelector('#desk-file [name="nextInspection"]')!.closest('.ui-field'))).toContain('2027')
  })

  test('without the folders one can approve all the same, and filing says what is missing and tries again', async () => {
    const folders = reads.folders
    ;(reads as { folders: unknown }).folders = () => { throw new Refusal('internal') }
    const { root } = await open()
    expect(button('Approve', root.querySelector('[data-pane="side"]')!)).toBeDefined()
    await press(root.querySelector<HTMLElement>('[data-row="DOC-1192"] .ui-item__press'))
    expect(text(root.querySelector('#desk-file'))).toContain('The folders could not be loaded.')
    ;(reads as { folders: unknown }).folders = folders
    await press(button('Retry', root.querySelector('#desk-file')!))
    expect(text(root.querySelector('#desk-file'))).not.toContain('The folders could not be loaded.')
    expect(root.querySelector<HTMLInputElement>('#desk-file [name="folder"]')!.value).toBe('Sites\u00a0/ Nordhafen')
  })

  test('what was filled in is still there after a look at another document', async () => {
    const { root } = await open('/desk?doc=DOC-1191')
    await write('title', 'Letter of the port authority')
    await key('k')
    expect(current(root)).not.toBe('Letter of the port authority')
    await key('j')
    expect(root.querySelector<HTMLInputElement>('#desk-file [name="title"]')!.value).toBe('Letter of the port authority')
  })

  test('what the document itself says by now stands in the form, but for what was written there', async () => {
    const { root, engine } = await open('/desk?doc=DOC-1191')
    await write('type', 'letter')
    engine.context.update('documents', 'DOC-1191', { title: 'Letter of the port authority' })
    await pushed(engine)
    const title = (): string => root.querySelector<HTMLInputElement>('#desk-file [name="title"]')!.value
    expect(title()).toBe('Letter of the port authority')
    await write('title', 'My own name')
    engine.context.update('documents', 'DOC-1191', { title: 'A third one' })
    await pushed(engine)
    expect(title()).toBe('My own name')
  })

  test('a day that is none is no answer: the question about what was read is still there', async () => {
    const { root } = await open('/desk?doc=DOC-1192')
    await write('nextInspection', '31/02/2029')
    root.querySelector('[name="nextInspection"]')!.dispatchEvent(new FocusEvent('blur'))
    await settle(4)
    expect(text(root.querySelector('#desk-file .unsure'))).toContain('Not a date')
    await press(root.querySelector<HTMLElement>('[data-row="DOC-1191"] .ui-item__press'))
    await press(root.querySelector<HTMLElement>('[data-row="DOC-1192"] .ui-item__press'))
    expect(text(root.querySelector('#desk-file .unsure'))).toContain('Read as 8 Jan 2029')
    expect(root.querySelector<HTMLInputElement>('#desk-file [name="nextInspection"]')!.value).toContain('2029')
  })

  test('its tags are read, too, and filed as they stand', async () => {
    const { root, engine } = await open('/desk?doc=DOC-1192')
    const field = root.querySelector<HTMLInputElement>('#desk-file [name="tags"]')!
    expect(text(field.closest('.ui-field'))).toContain('Ammonia')
    await write('tags', 'Audit 2026')
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await settle(4)
    await submit('#desk-file')
    expect(engine.context.shown('documents', 'DOC-1192').tags).toEqual(['Ammonia', 'Audit 2026'])
  })

  test('an invoice says who will approve it, by its amount', async () => {
    const { root } = await open('/desk?doc=DOC-1189')
    expect(text(root.querySelector('#desk-file'))).toContain('After filing it goes to Jonas Behrends, you and Marta Wieczorek for approval.')
    await write('amount', '935.34')
    expect(text(root.querySelector('#desk-file'))).toContain('After filing it goes to Jonas Behrends and you for approval.')
  })

  test('the first letter of a year goes to Letters, as the year has no folder yet', async () => {
    const { root } = await open('/desk?doc=DOC-1191')
    expect(text(root.querySelector('#desk-file'))).toContain('The photo could not be read.')
    await write('type', 'letter')
    await write('date', '1/11/2027')
    document.querySelector('[name="date"]')!.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    document.querySelector('[name="date"]')!.dispatchEvent(new FocusEvent('blur'))
    await settle(4)
    expect(document.querySelector<HTMLInputElement>('[name="folder"]')!.value).toBe('Letters')
  })

  test('the second scan of a paper is thrown away with one press', async () => {
    const { root, engine } = await open('/desk?doc=DOC-1193')
    expect(text(root.querySelector('[data-pane="side"] h2'))).toBe('The same content is here already')
    await press(button('Discard scan'))
    expect(engine.context.tables.documents.find(({ id }) => id === 'DOC-1193')?.trashedAt).not.toBeNull()
    expect(rows(root)).toHaveLength(8)
  })
})

test('a check and its line belong together: pointed at it lights, at rest it does not, and a press on the line leads back', async () => {
  const { root } = await open()
  const line = root.querySelector<HTMLElement>('.asked .ui-checklist .place')!
  const move = (by: number): boolean => line.dispatchEvent(Object.defineProperties(new MouseEvent('pointermove', { bubbles: true }), { movementX: { value: by }, movementY: { value: 0 } }))
  move(0)
  await settle(2)
  expect(marked(root, '[data-lit]')).toEqual([])
  move(3)
  await settle(2)
  expect(marked(root, '[data-lit]')).toEqual(['line-4'])
  line.dispatchEvent(new MouseEvent('pointerleave'))
  await settle(2)
  expect(marked(root, '[data-lit]')).toEqual([])
  await press(line)
  expect(marked(root, '[data-lit]')).toEqual(['line-4'])
})

test('what else can be done stands beside the name of the decision, not behind a menu of one', async () => {
  const { root, engine } = await open()
  const head = (): Element => root.querySelector('[data-pane="side"] .ui-pane-head')!
  expect(head().querySelector('[aria-haspopup="menu"]')).toBeNull()
  await press(button('Hand over', head()))
  expect(text(document.querySelector('dialog[open]'))).toContain('Hand over')
  document.querySelector<HTMLDialogElement>('dialog[open]')!.close()
  root.querySelector<HTMLElement>('[data-row="DOC-1191"] .ui-item__press')!.click()
  while (button('Move to trash', head()) === undefined) await new Promise((resolve) => setTimeout(resolve))
  await press(button('Move to trash', head()))
  expect(engine.context.tables.documents.find(({ id }) => id === 'DOC-1191')!.trashedAt).not.toBeNull()
  await press(button('Undo'))
  expect(engine.context.tables.documents.find(({ id }) => id === 'DOC-1191')!.trashedAt).toBeNull()
})

test('the offer beside its invoice: enlarged or moved in one, the other goes along', async () => {
  await open()
  await press(button('See the offer'))
  const sides = all('dialog[open] .other')
  expect(sides).toHaveLength(2)
  const size = (): (string | null)[] => sides.map((side) => side.querySelector('[aria-label^="Zoom: "]')!.getAttribute('aria-label'))
  const before = size()[0]
  await press(button('Zoom in', sides[0]))
  expect(size()[0]).not.toBe(before)
  expect(size()[1]).toBe(size()[0]!)
  const [one, two] = sides.map((side) => side.querySelector<HTMLElement>('[role="region"]')!)
  const scroll = (pages: HTMLElement, top: number): void => { pages.scrollTop = top; pages.dispatchEvent(new Event('scroll')) }
  one!.dispatchEvent(new WheelEvent('wheel', { bubbles: true }))
  scroll(one!, 120)
  expect(two!.scrollTop).toBe(120)
  // The shorter one ends sooner; that does not hold the other back.
  scroll(two!, 90)
  expect(one!.scrollTop).toBe(120)
})

test('the last answer can be taken back over the page, not over the reasons for the next one', async () => {
  const narrow = wide()
  const { go } = await open()
  const free = (): string => document.documentElement.style.getPropertyValue('--ui-toast-dock')
  expect(parseFloat(free())).toBeGreaterThan(0)
  await key('a')
  expect(said()).toContain('approved')
  expect(parseFloat(free())).toBeGreaterThan(0)
  await go('/library')
  expect(free()).toBe('')
  narrow()
})

test('the keys go through the pile, and the tabs show one half of it', async () => {
  const { root, go } = await open()
  await key('j')
  await key('j')
  expect(current(root)).toBe('Ammonia alarm Nordhafen')
  await key('k')
  expect(current(root)).toBe('Lease Ostertor cold hall')
  await go('/desk?pile=file')
  expect(rows(root)).toHaveLength(5)
  expect(current(root)).toBe('Electricity December 2026')
})

test('nothing to do reads as done, and an error is no empty desk', async () => {
  const { root } = await open('/desk', { show: 'empty' })
  expect(text(root.querySelector('main'))).toContain('Nothing is waiting for you')
  const failed = await open('/desk', { show: 'error' })
  expect(text(failed.root.querySelector('main'))).toContain('The desk did not load')
  expect(text(failed.root.querySelector('main'))).not.toContain('Nothing is waiting')
})

test('all of it in German', async () => {
  const { root } = await open('/desk', { locale: 'de' })
  expect(text(root.querySelector('.ui-checklist'))).toContain('288,00 € mehr als im Angebot, netto')
  expect(text(root.querySelector('[data-pane="side"]'))).toContain('Freigeben')
})

test('what a notification leads to is a view that exists', async () => {
  const { engine, router } = await open()
  for (const { route } of engine.context.tables.notifications) if (route !== null) expect(router.resolve(route).name).toBeTruthy()
})
