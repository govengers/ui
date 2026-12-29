// The page of an issue: every value is changed where it stands, a refusal says why, and what is
// written, linked or deleted can be taken back.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../testing'
import type { Shown, Tables } from './model'
import { havingRead, unanswered } from './testing'

type Open = OpenSample<Tables, Shown>
const open = (path: string, options: Parameters<typeof openSample>[2] = {}): Promise<Open> => openSample<Tables, Shown>('projects', path, options)
const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const button = (label: string, root: ParentNode = document): HTMLElement => [...root.querySelectorAll<HTMLElement>('button, a, [role="menuitem"]')].filter((each) => !each.closest('[data-away], [aria-hidden="true"]')).find((each) => said(each) === label || each.getAttribute('aria-label') === label)!
const stored = ({ engine }: Open, id: string) => engine.store.tables.issues.find((issue) => issue.id === id)!

async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  havingRead()
  element!.click()
  await settle(10)
}
const field = (root: ParentNode, name: string): HTMLElement => root.querySelector<HTMLElement>(`.side [name="${name}"]`)!
const valueOf = (root: ParentNode, name: string): string => field(root, name).getAttribute('aria-label')!.split(': ')[1]!.replace(/\s+/g, ' ')
/** Opens the list of a field and takes the row with these words. */
async function choose(root: ParentNode, name: string, words: string): Promise<void> {
  await press(field(root, name))
  await press([...document.querySelectorAll<HTMLElement>('[role="option"]')].find((row) => said(row).includes(words)))
}
async function type(element: HTMLInputElement | HTMLTextAreaElement, text: string): Promise<void> {
  element.value = text
  element.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(10)
}

describe('the page of an issue', () => {
  test('says what it is, where it stands, what was said and what it waits for', async () => {
    const { root } = await open('/issues/FW-214')
    expect(said(root.querySelector('main h1'))).toBe('Radio drops off the mesh after a brown-out')
    expect(said(root.querySelector('main header'))).toContain('In progress for 10 days, waits for HW-88')
    expect(['status', 'assignee', 'estimate', 'due', 'cycle', 'labels'].map((name) => valueOf(root, name))).toEqual(['In progress', 'Tomasz Wieczorek', '3 days', 'Tomorrow', 'Cycle 29', 'radio, bug'])
    expect([...root.querySelectorAll('.links li p')].map(said)).toEqual(['HW-88 Rework the antenna match on board rev CMatteo, due today', 'FW-221 Freeze the radio parameter tableTomasz, due Friday'])
    expect(root.querySelector('main header a[href*="HW-88"]')).toBeTruthy()
    expect(said(root.querySelector('.late'))).toStartWith('51 of the 56 issues finished so far took 5 days or less.')
    expect(said(root.querySelector('.history'))).toContain('Reproduced on 3 of 5 boards')
  })

  test('begins with what somebody asks of this person, and the history does not say it again', async () => {
    const app = await open('/issues/FW-214')
    expect(app.root.querySelector('.body .ui-card__body')!.firstElementChild).toBe(app.root.querySelector('.asked'))
    expect(said(app.root.querySelector('.asked'))).toContain('Tomasz asks a question')
    expect(said(app.root.querySelector('.asked'))).toContain('Do we accept that for the pilot?')
    expect(said(app.root.querySelector('.history'))).not.toContain('Do we accept that for the pilot?')
    // His work is his to hand over: nothing here is the one thing for her to press.
    expect(app.root.querySelector('main header .ui-page-actions__primary')).toBeNull()
    await app.go('/issues/FW-209')
    expect(said(app.root.querySelector('.asked'))).toContain('Leyla asks for your review')
    expect(said(app.root.querySelector('.history'))).not.toContain('for a review')
    await app.go('/issues/FW-217')
    expect(app.root.querySelector('.asked')).toBeNull()
  })

  test('changes a value where it stands, and takes it back', async () => {
    const app = await open('/issues/FW-217')
    await choose(app.root, 'assignee', 'Jonas')
    expect(stored(app, 'FW-217').assignee).toBe('jonas')
    await choose(app.root, 'estimate', '2 days')
    expect([stored(app, 'FW-217').estimate, valueOf(app.root, 'estimate')]).toEqual([2, '2 days'])
    // The toast before it is on its way out.
    await press([...document.querySelectorAll('button')].filter((each) => said(each) === 'Undo').at(-1))
    expect([stored(app, 'FW-217').estimate, valueOf(app.root, 'estimate')]).toEqual([1, '1 day'])
  })

  test('puts the old value back when the server refuses, and says why', async () => {
    const app = await open('/issues/FW-214')
    await choose(app.root, 'status', 'Done')
    expect(stored(app, 'FW-214').status).toBe('doing')
    expect(valueOf(app.root, 'status')).toBe('In progress')
    expect(said(document.body)).toContain('FW-214 waits for HW-88. Finish that first or remove the link.')
  })

  test('says what it waits for before it is begun, and begins it all the same when that is meant', async () => {
    const app = await open('/issues/FW-221')
    await press(button('Start', app.root))
    expect(stored(app, 'FW-221').status).toBe('todo')
    expect(said(document.body)).toContain('FW-221 waits for FW-214.')
    await press(button('Start anyway'))
    expect(stored(app, 'FW-221').status).toBe('doing')
  })

  test('counts days in German as they are said behind "seit" and "nach"', async () => {
    const { root } = await open('/issues/FW-214', { locale: 'de' })
    expect(said(root.querySelector('main header'))).toContain('Seit 10 Tagen in Arbeit, wartet auf HW-88')
    expect(said(root.querySelector('.side'))).toContain('51 der bisher 56 erledigten Aufgaben haben höchstens 5 Tage gebraucht.')
  })

  test('sends only the field that was edited, and a press on the title opens it', async () => {
    const app = await open('/issues/FW-217')
    await press(app.root.querySelector<HTMLElement>('main h1 button'))
    // A colleague changes the title meanwhile.
    app.engine.context.update('issues', 'FW-217', { title: 'Frost protection without a schedule' })
    await settle(10)
    expect(app.root.querySelector<HTMLInputElement>('.edit [name="title"]')!.value).toBe('Frost protection without a schedule')
    await type(app.root.querySelector<HTMLTextAreaElement>('.edit [name="text"]')!, 'Shorter.')
    app.root.querySelector<HTMLFormElement>('form.edit')!.requestSubmit()
    await settle(10)
    expect(stored(app, 'FW-217')).toMatchObject({ title: 'Frost protection without a schedule', text: 'Shorter.' })
    expect(app.root.querySelector('form.edit')).toBeNull()
  })

  test('what is corrected while it is saved stays in the field, and is saved next', async () => {
    const app = await open('/issues/FW-217')
    await press(app.root.querySelector<HTMLElement>('main h1 button'))
    const text = (): HTMLTextAreaElement => app.root.querySelector<HTMLTextAreaElement>('.edit [name="text"]')!
    await type(text(), 'Shorter.')
    const answer = await unanswered(app.engine, async () => { app.root.querySelector<HTMLFormElement>('form.edit')!.requestSubmit(); await settle(10) })
    await type(text(), 'Shorter, and right.')
    answer()
    await settle(10)
    expect([stored(app, 'FW-217').text, text().value]).toEqual(['Shorter.', 'Shorter, and right.'])
    app.root.querySelector<HTMLFormElement>('form.edit')!.requestSubmit()
    await settle(10)
    expect([stored(app, 'FW-217').text, app.root.querySelector('form.edit')]).toEqual(['Shorter, and right.', null])
  })

  test('a box that somebody ticks while the text is written stays ticked', async () => {
    const app = await open('/issues/FW-214')
    await press(app.root.querySelector<HTMLElement>('main h1 button'))
    const text = app.root.querySelector<HTMLTextAreaElement>('.edit [name="text"]')!
    await type(text, `${text.value}\n\nMeasured at 3.1 V.`)
    app.engine.context.update('issues', 'FW-214', { text: stored(app, 'FW-214').text!.replace('- [ ] 100 dips', '- [x] 100 dips') })
    await settle(10)
    app.root.querySelector<HTMLFormElement>('form.edit')!.requestSubmit()
    await settle(10)
    expect(stored(app, 'FW-214').text).toContain('- [x] 100 dips')
    expect(stored(app, 'FW-214').text).toEndWith('Measured at 3.1 V.')
    expect(app.root.querySelector('form.edit')).toBeNull()
  })

  test('a text that somebody else has changed is shown beside the own one, and only a second press takes its place', async () => {
    const app = await open('/issues/FW-217')
    await press(app.root.querySelector<HTMLElement>('main h1 button'))
    const save = async (): Promise<void> => { app.root.querySelector<HTMLFormElement>('form.edit')!.requestSubmit(); await settle(10) }
    await type(app.root.querySelector<HTMLTextAreaElement>('.edit [name="text"]')!, 'Mine.')
    app.engine.context.update('issues', 'FW-217', { text: 'Written by Jonas.' })
    await settle(10)
    await save()
    expect(stored(app, 'FW-217').text).toBe('Written by Jonas.')
    expect([said(app.root.querySelector('.edit [role="alert"]')), said(app.root.querySelector('.theirs'))]).toEqual([expect.stringContaining('has changed the description since you began'), 'The description as it is nowWritten by Jonas.'])
    expect(app.root.querySelector<HTMLTextAreaElement>('.edit [name="text"]')!.value).toBe('Mine.')
    await save()
    expect([stored(app, 'FW-217').text, app.root.querySelector('form.edit')]).toEqual(['Mine.', null])
  })

  test('its headings go down one step at a time', async () => {
    const { root } = await open('/issues/FW-214')
    const levels = [...root.querySelectorAll('main :is(h1, h2, h3, h4)')].map((heading) => Number(heading.tagName[1]))
    expect(levels[0]).toBe(1)
    for (const [at, level] of levels.entries()) if (at > 0) expect(level - levels[at - 1]!).toBeLessThanOrEqual(1)
  })

  test('approves for the reviewer, and asks for the word when something is missing', async () => {
    const app = await open('/issues/FW-209')
    await press(button('Ask for changes', app.root))
    expect(said(app.root.querySelector('.pending'))).toBe('Say what is missing, Leyla gets it with the issue.')
    expect(document.activeElement).toBe(app.root.querySelector('textarea[name="text"]'))
    expect((document.activeElement as HTMLTextAreaElement).placeholder).toBe('Ask for changes')
    // The field is the next step now: every button is where it was, and none stands out.
    expect(said(app.root.querySelector('main header .ui-page-actions__primary'))).toBe('Approve')
    expect(app.root.querySelector('main header .ui-page-actions [data-variant="primary"]')).toBeNull()
    await press(button('Approve', app.root))
    expect(stored(app, 'FW-209').status).toBe('done')
    expect(valueOf(app.root, 'status')).toBe('Done')
    expect(button('Reopen', app.root)).toBeTruthy()
  })

  test('a word that was asked for is the answer, also when it is sent from the field; put away, it is a comment', async () => {
    const app = await open('/issues/FW-209')
    const field = (): HTMLTextAreaElement => app.root.querySelector<HTMLTextAreaElement>('textarea[name="text"]')!
    const send = async (text: string): Promise<void> => {
      await type(field(), text)
      field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }))
      await settle(10)
    }
    await press(button('Ask for changes', app.root))
    await press(button('Write a comment instead', app.root))
    expect(app.root.querySelector('.pending')).toBeNull()
    await send('Nice.')
    expect(stored(app, 'FW-209').status).toBe('review')
    await press(button('Ask for changes', app.root))
    await send('The mark is too small.')
    expect(stored(app, 'FW-209').status).toBe('doing')
    expect(app.engine.store.tables.entries.filter(({ issue, by }) => issue === 'FW-209' && by === 'ines').map(({ text }) => text).filter(Boolean)).toEqual(['Nice.', 'The mark is too small.'])
    expect([field().value, app.root.querySelector('.pending')]).toEqual(['', null])
  })

  test('an answer that waits for its word is the one Ctrl and Enter means from anywhere', async () => {
    const app = await open('/issues/FW-209')
    await press(button('Ask for changes', app.root))
    ;(document.activeElement as HTMLElement).blur()
    havingRead()
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }))
    await settle(10)
    expect(stored(app, 'FW-209').status).toBe('review')
    expect(document.activeElement).toBe(app.root.querySelector('textarea[name="text"]'))
  })

  test('refused or taken back, what was asked for in the head is still that answer and no comment', async () => {
    const app = await open('/issues/FW-209')
    const field = (): HTMLTextAreaElement => app.root.querySelector<HTMLTextAreaElement>('textarea[name="text"]')!
    const missing = 'Say what is missing, Leyla gets it with the issue.'
    await type(field(), 'The mark is too small.')
    app.engine.show('refuse')
    await press(button('Ask for changes', app.root))
    expect([stored(app, 'FW-209').status, field().value, said(app.root.querySelector('.pending'))]).toEqual(['review', 'The mark is too small.', missing])
    app.engine.show('normal')
    await press(button('Ask for changes', app.root))
    expect([stored(app, 'FW-209').status, field().value, app.root.querySelector('.pending')]).toEqual(['doing', '', null])
    await press(button('Undo'))
    expect([stored(app, 'FW-209').status, field().value, said(app.root.querySelector('.pending'))]).toEqual(['review', 'The mark is too small.', missing])
  })

  test('an answer that Today still wants a word for asks for nothing on the page', async () => {
    const app = await open('/?item=question:FW-214')
    await press([...app.root.querySelectorAll<HTMLElement>('[data-pane="main"] button')].find((each) => said(each).startsWith('Send answer')))
    await app.router.push('/issues/FW-214')
    await settle(10)
    expect([app.root.querySelector('.pending'), app.root.querySelector<HTMLTextAreaElement>('textarea[name="text"]')!.placeholder]).toEqual([null, 'Answer Tomasz'])
  })

  test('what was begun stays with its issue, and never goes out with another one', async () => {
    const app = await open('/issues/FW-209')
    await press(button('Ask for changes', app.root))
    await type(app.root.querySelector<HTMLTextAreaElement>('textarea[name="text"]')!, 'The mark is too small.')
    await app.router.push('/issues/FW-214')
    await settle(10)
    expect([app.root.querySelector<HTMLTextAreaElement>('textarea[name="text"]')!.value, app.root.querySelector('.pending')]).toEqual(['', null])
    await app.router.push('/issues/FW-209')
    await settle(10)
    expect([app.root.querySelector<HTMLTextAreaElement>('textarea[name="text"]')!.value, said(app.root.querySelector('.pending'))]).toEqual(['The mark is too small.', 'Say what is missing, Leyla gets it with the issue.'])
    // The same words stand on Today.
    await app.router.push('/?item=review:FW-209')
    await settle(10)
    expect(app.root.querySelector<HTMLTextAreaElement>('[data-pane="main"] textarea')!.value).toBe('The mark is too small.')
  })

  test('title and text that were changed and not saved are there again after another view', async () => {
    const app = await open('/issues/FW-217')
    await press(app.root.querySelector<HTMLElement>('main h1 button'))
    await type(app.root.querySelector<HTMLTextAreaElement>('.edit [name="text"]')!, 'Half a sentence')
    await app.router.push('/')
    await settle(10)
    await app.router.push('/issues/FW-217')
    await settle(10)
    expect(app.root.querySelector<HTMLTextAreaElement>('.edit [name="text"]')!.value).toBe('Half a sentence')
    await press(button('Cancel', app.root))
    // Opened and left without a change, it is read again.
    await press(app.root.querySelector<HTMLElement>('main h1 button'))
    await app.router.push('/')
    await settle(10)
    await app.router.push('/issues/FW-217')
    await settle(10)
    expect(app.root.querySelector('.edit')).toBeNull()
  })

  test('says which release waits for it, and leads there', async () => {
    const app = await open('/issues/FW-221')
    const links = [...app.root.querySelectorAll('.links')].at(-1)!
    expect(said(links)).toBe('Holds up Release for pilotPilot build, 26 Feb')
    await press(links.querySelector('a'))
    expect(app.router.currentRoute.value.query['gate']).toBe('g-pilot')
    await app.router.push('/?item=blocked:FW-221')
    await settle(10)
    expect(said(app.root.querySelector('.hangs'))).toContain('Holds up Release for pilot 26 Feb')
  })

  test('a report is not accepted with days that are none', async () => {
    const app = await open('/issues/FW-228')
    const days = app.root.querySelector<HTMLInputElement>('.accept [name="estimate"]')!
    await type(days, '40')
    await press(button('Accept', app.root))
    expect(stored(app, 'FW-228').status).toBe('triage')
    expect(document.activeElement).toBe(days)
    expect(said(app.root.querySelector('.accept'))).toContain('Half days up to 20')
    await type(days, '2')
    await press(button('Accept', app.root))
    expect(stored(app, 'FW-228')).toMatchObject({ status: 'todo', estimate: 2 })
  })

  test('accepts a report with its plan, and declines one with a word', async () => {
    const app = await open('/issues/FW-228')
    await press(button('Decline', app.root))
    expect(stored(app, 'FW-228').status).toBe('triage')
    await type(app.root.querySelector<HTMLTextAreaElement>('textarea[name="text"]')!, 'The dimmer is broken, not the display.')
    await press(button('Decline', app.root))
    expect(stored(app, 'FW-228').status).toBe('cancelled')
    expect(said([...app.root.querySelectorAll('.history [data-entry]')].at(-1))).toBeTruthy()
    await press(button('Undo'))
    await press(button('Accept', app.root))
    expect(stored(app, 'FW-228')).toMatchObject({ status: 'todo', assignee: 'jonas', cycle: 30 })
  })

  test('a comment answers the question and takes it off Today', async () => {
    const app = await open('/issues/FW-214')
    const word = app.root.querySelector<HTMLTextAreaElement>('textarea[name="text"]')!
    expect(word.placeholder).toBe('Answer Tomasz')
    await type(word, 'Yes, for the pilot.')
    await press(app.root.querySelector<HTMLElement>('[data-action="addComment"]'))
    expect(said([...app.root.querySelectorAll('.history [data-entry]')].at(-1))).toContain('Yes, for the pilot.')
    expect([word.value, word.placeholder]).toEqual(['', 'Write a comment'])
    expect(said(app.root.querySelector('.ui-app-shell__nav .ui-nav-entry__count'))).toBe('3')
  })

  test('links another issue, but not in a circle', async () => {
    const app = await open('/issues/FW-214')
    const link = async (words: string): Promise<void> => {
      await press(button('Add an issue it waits for', app.root))
      const box = app.root.querySelector<HTMLInputElement>('[name="blockedBy"]')!
      expect(document.activeElement).toBe(box)
      box.value = words
      box.dispatchEvent(new Event('input', { bubbles: true }))
      await new Promise((resolve) => setTimeout(resolve, 200)) // the search waits for the last letter
      await settle(10)
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      await settle(10)
    }
    await link('Freeze the radio')
    expect(stored(app, 'FW-214').blockedBy).toEqual(['HW-88'])
    expect(said(document.body)).toContain('FW-221 already waits for FW-214.')
    await link('Frost protection')
    expect(stored(app, 'FW-214').blockedBy).toEqual(['HW-88', 'FW-217'])
    expect(said(document.body)).toContain('FW-214 waits for FW-217 now')
    await press(button('It no longer waits for FW-217', app.root))
    expect(stored(app, 'FW-214').blockedBy).toEqual(['HW-88'])
  })

  test('sees that a colleague finished what it waits for', async () => {
    const app = await open('/issues/FW-214')
    app.context.clock.set(app.context.clock.now() + 20_000)
    await settle(10)
    expect(stored(app, 'HW-88').status).toBe('done')
    expect(said(app.root.querySelector('.links'))).toContain('Nothing any more. It can go on.')
    // It is the colleague's step: Undo is for one's own.
    expect(button('Undo')).toBeUndefined()
  })

  test('says that it can go on only where it had to wait', async () => {
    const { root } = await open('/issues/FW-217')
    expect(said(root.querySelector('.links'))).not.toContain('It can go on')
  })

  test('what is done says its cycle and offers no other', async () => {
    const app = await open('/issues/FW-200')
    expect([app.root.querySelector('.side [name="cycle"]'), said(app.root.querySelector('.side'))]).toEqual([null, expect.stringContaining('Cycle 29')])
  })

  test('deletes at once, goes back and can be undone', async () => {
    const app = await open('/issues/FW-217')
    const before = structuredClone(app.engine.store.tables.issues)
    await press(button('Actions', app.root))
    await press(button('Delete issue'))
    expect(stored(app, 'FW-217')).toBeUndefined()
    expect(app.router.currentRoute.value.path).toBe('/issues')
    await press(button('Undo'))
    expect(app.engine.store.tables.issues).toEqual(before)
  })

  test('an id that is none says so', async () => {
    const { root } = await open('/issues/FW-999')
    expect(said(root.querySelector('main'))).toContain('FW-999 does not exist')
  })
})
