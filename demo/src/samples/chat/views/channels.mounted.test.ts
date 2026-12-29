// All channels as a person uses them: found by name and by what was said, joined, made, left, put away,
// and in one's own order in the list beside every view.
import { describe, expect, test } from 'bun:test'
import { toasts } from '../../../../../ui/Toast/toast'
import { joinChannel } from '../commands/channels'
import { sendMessage } from '../commands/write'
import { until } from '../../../../../scripts/test/mount'
import { sectionsOf } from '../derive/list'
import { state } from '../state'
import { answered, key, labelled, open as openAt, press, said, type, withoutWaiting } from './hands'

withoutWaiting()
const open = (path = '/channels', options: Parameters<typeof openAt>[1] = {}) => openAt(path, options)
type Root = ParentNode
const rows = (root: Root): string[] => [...root.querySelectorAll('tbody tr[data-key]')].map((row) => (row as HTMLElement).dataset['key']!)
const row = (root: Root, id: string): HTMLElement => root.querySelector<HTMLElement>(`tbody tr[data-key="${id}"]`)!
const tabs = (root: Root): string[] => [...root.querySelectorAll('main .ui-tabs a, main .ui-tabs button')].map(said)
const listed = (): [string, string[]][] => sectionsOf(state).map(({ section, ids }) => [section, ids])

const search = (root: Root): HTMLInputElement => root.querySelector<HTMLInputElement>('main input[name="query"]')!
/** An entry of the menu of a row. */
async function choose(root: Root, id: string, label: string): Promise<void> {
  await press(row(root, id).querySelector<HTMLElement>('button[aria-haspopup="menu"]'))
  await press([...row(root, id).querySelectorAll<HTMLElement>('[role^="menuitem"]')].find((item) => said(item).startsWith(label)))
}

describe('all channels', () => {
  test('eleven, nine of them joined, one more archived; who is not in one can join it there', async () => {
    const { root } = await open()
    expect(tabs(root)).toEqual(['All 11', 'Archived 1'])
    expect(rows(root)).toHaveLength(11)
    // What one can still come into stands first.
    expect([...root.querySelectorAll('main [data-group]')].map(said)).toEqual(['You can join 2', 'You are in 9'])
    expect(rows(root).slice(0, 3)).toEqual(['apprentices', 'glass-and-light', 'all-hands'])
    expect([...root.querySelectorAll('main [data-action="joinChannel"]')].map((button) => button.getAttribute('aria-label'))).toEqual(['Join #apprentices', 'Join #glass-and-light'])
  })

  test('to join puts it into the list and opens it, and Undo takes it out again', async () => {
    const { root, router } = await open()
    await press(row(root, 'glass-and-light').querySelector<HTMLElement>('[data-action="joinChannel"]'))
    expect(router.currentRoute.value.path).toBe('/c/glass-and-light')
    expect(root.querySelector('.ui-app-shell__list a[aria-current="page"]')?.textContent).toContain('glass-and-light')
    expect(root.querySelector('section.talk textarea')).toBeTruthy()
    await press(labelled(document, 'Undo'))
    expect(state.seats['glass-and-light']).toBeUndefined()
  })

  test('one that is only read says how to write in it, and the field stands there at once', async () => {
    const { root } = await open('/c/glass-and-light')
    expect(said(root.querySelector('section.talk'))).toContain('Join this channel to write in it.')
    expect(said(root.querySelector('section.talk'))).not.toContain('new message')
    await press(root.querySelector<HTMLElement>('section.talk [data-action="joinChannel"]'))
    expect(document.activeElement).toBe(root.querySelector('section.talk textarea'))
    expect(state.seats['glass-and-light']).toBeTruthy()
  })

  test('beside one everybody the number counts has a name, the first few at once and the rest behind one press', async () => {
    const { root } = await open('/c/glass-and-light')
    joinChannel({ id: 'glass-and-light' })
    await answered()
    const people = [...root.querySelectorAll('[data-pane="side"] section')].find((part) => said(part.querySelector('h3')).startsWith('People'))!
    expect(said(people.querySelector('h3'))).toContain('10')
    expect(people.querySelectorAll('li')).toHaveLength(5)
    await press(labelled(people, '5 more'))
    expect([...people.querySelectorAll('li strong')].filter((name) => said(name) !== '')).toHaveLength(10)
  })

  test('where one is in all of them there are no heads', async () => {
    const { root } = await open()
    for (const id of ['apprentices', 'glass-and-light']) joinChannel({ id })
    await answered()
    expect(rows(root)).toHaveLength(11)
    expect(root.querySelector('main [data-group]')).toBeNull()
  })

  test('the last message is a way to where it stands, in a thread, too', async () => {
    const { root } = await open()
    const last = row(root, 'harbour-museum').querySelector<HTMLAnchorElement>('a.said')!
    expect(said(last)).toStartWith('Petra: @Ines, they hold the cutting slot')
    expect(last.getAttribute('href')).toMatch(/\/c\/harbour-museum\/t\/m7\?m=/)
  })

  test('J joins, but only on its Button', async () => {
    const { root, router } = await open()
    await key('j', document.body)
    expect(router.currentRoute.value.path).toBe('/channels')
    await key('j', row(root, 'apprentices').querySelector('[data-action="joinChannel"]')!)
    expect(router.currentRoute.value.path).toBe('/c/apprentices')
  })
})

describe('the search', () => {
  test('finds a channel by what was said in it, and Down leads to the first', async () => {
    const { root } = await open()
    await type(search(root), 'glass')
    expect(rows(root)).toEqual(['glass-and-light', 'harbour-museum', 'workshop', 'drawings'])
    expect(tabs(root)).toEqual(['All 4', 'Archived 0'])
    expect(said(row(root, 'harbour-museum'))).toContain('Order the pane for showcase 7')
    // What was said leads to the message, the name to the channel.
    expect(row(root, 'glass-and-light').querySelector('a')!.getAttribute('href')).toEndWith('/c/glass-and-light')
    expect(row(root, 'drawings').querySelector('a')!.getAttribute('href')).toContain('m=')
    // How many more there are leads to them.
    expect(row(root, 'harbour-museum').querySelector('a.more')?.getAttribute('href')).toEndWith('/search?q=glass&kind=messages&in=harbour-museum')
    await key('ArrowDown', search(root))
    expect(document.activeElement).toBe(row(root, 'glass-and-light').querySelector('a'))
  })

  test('what was folded for one word stands open for the next', async () => {
    const { root } = await open('/channels?q=glass')
    await press(root.querySelector<HTMLElement>('main [data-group] button[aria-expanded]'))
    expect(rows(root)).toEqual(['harbour-museum', 'workshop', 'drawings'])
    await type(search(root), 'gla')
    expect(rows(root)).toContain('glass-and-light')
  })

  test('with nothing found the form is open with the name filled in', async () => {
    const { root, router } = await open('/channels?q=Glazing%20Site')
    expect(said(root.querySelector('main .ui-empty-state'))).toContain('No channel is called “Glazing Site”')
    await press(labelled(root, 'Create #glazing-site'))
    expect(router.currentRoute.value.query['new']).toBe('Glazing Site')
    expect(document.querySelector<HTMLInputElement>('dialog input[name="channelName"]')!.value).toBe('glazing-site')
  })
})

test('the search over everything finds an open channel one is not in, and says so', async () => {
  const { root } = await open('/catch-up')
  await press([...root.querySelectorAll<HTMLElement>('header button, .ui-app-shell__side button')].find((button) => said(button).startsWith('Search')))
  await type(document.querySelector<HTMLInputElement>('dialog[open] input')!, 'glass')
  await new Promise((resolve) => setTimeout(resolve, 300))
  await answered()
  expect([...document.querySelectorAll('dialog[open] [role="option"]')].map(said)[0]).toBe('glass-and-lightNot joined. Anti-reflective glass, seals, lamps, lux levels')
})

test('it finds a person by what they do, and says when what it leads to is gone', async () => {
  const { root, router } = await open('/catch-up')
  const look = async (text: string): Promise<HTMLElement[]> => {
    await press([...root.querySelectorAll<HTMLElement>('header button, .ui-app-shell__side button')].find((button) => said(button).startsWith('Search')))
    await type(document.querySelector<HTMLInputElement>('dialog[open] input')!, text)
    await new Promise((resolve) => setTimeout(resolve, 300))
    await answered()
    return [...document.querySelectorAll<HTMLElement>('dialog[open] [role="option"]')]
  }
  expect(said((await look('site lead'))[0])).toContain('Seun Adeyi')
  await key('Escape', document.querySelector('dialog[open] input')!)
  await key('Escape', document.querySelector('dialog[open] input') ?? document.body)
  const [message] = (await look('offcuts')).filter((each) => said(each).includes('offcuts behind bench 1'))
  const id = Object.values(state.messages).find(({ text }) => text.includes('offcuts behind bench 1'))!.id
  state.messages[id] = { ...state.messages[id]!, deletedAt: '2027-01-19T08:52:00.000' }
  await press(message)
  expect(router.currentRoute.value.path).toBe('/catch-up')
  expect(toasts.at(-1)?.message).toBe('This is not here any more.')
  // What was chosen last is read as it is now: nothing of a message that was deleted, a channel by what it is about.
  await press((await look('released plans'))[0])
  expect(router.currentRoute.value.path).toBe('/c/drawings')
  const recent = (await look('')).filter((option) => option.closest('[role="group"]') === document.querySelector('dialog[open] [role="group"]')).map(said)
  expect(recent.join()).toContain('drawings')
  expect(recent.join()).not.toContain('offcuts')
})

test('it names a person once, with the face they have in the list, and what begins with the letters first', async () => {
  const { root } = await open('/catch-up')
  await press([...root.querySelectorAll<HTMLElement>('header button, .ui-app-shell__side button')].find((button) => said(button).startsWith('Search')))
  await type(document.querySelector<HTMLInputElement>('dialog[open] input')!, 'se')
  await new Promise((resolve) => setTimeout(resolve, 300))
  await answered()
  const found = [...document.querySelectorAll('dialog[open] [role="option"]')]
  expect(found.map((each) => each.querySelector('.ui-avatar') !== null && said(each).includes('Seun AdeyiSite lead')).filter(Boolean)).toHaveLength(1)
  expect(said(found[0])).toContain('Seun Adeyi')
  expect(found.findIndex((each) => said(each).startsWith('harbour-museum'))).toBeGreaterThan(0)
})

describe('a new channel', () => {
  const field = (name: string): HTMLInputElement => document.querySelector<HTMLInputElement>(`dialog[open] input[name="${name}"]`)!
  const submit = async (): Promise<void> => { document.querySelector<HTMLFormElement>('dialog[open] form')!.requestSubmit(); await answered() }

  test('has the name as it will stand, opens, and stands in the list', async () => {
    const { root, router } = await open('/channels?new=')
    await type(field('channelName'), 'Kelder Street: Site Crew')
    expect(field('channelName').value).toBe('kelder-street-site-crew')
    await type(field('channelPurpose'), 'Who is on site, deliveries, keys')
    await submit()
    expect(router.currentRoute.value.path).toBe('/c/kelder-street-site-crew')
    expect(state.conversations['kelder-street-site-crew']).toMatchObject({ purpose: 'Who is on site, deliveries, keys', private: false, createdBy: state.me })
    expect(said(root.querySelector('.ui-app-shell__list'))).toContain('kelder-street-site-crew')
    expect(said(root.querySelector('[data-pane="main"] [aria-label="1 person"]'))).not.toContain('Nobody')
    router.back()
    await answered()
    expect(router.currentRoute.value.fullPath).toBe('/channels')
    router.forward()
    await answered()
    // Undo leads out of the room that is no longer there.
    await press(labelled(document, 'Undo'))
    expect(router.currentRoute.value.path).toBe('/catch-up')
    expect(state.conversations['kelder-street-site-crew']).toBeUndefined()
  })

  test('keeps the letters of its name, so that it is found as it is called', async () => {
    const { root, router } = await open('/channels?new=')
    await type(field('channelName'), 'Hafenstraße  Süd')
    await submit()
    expect(router.currentRoute.value.path).toBe('/c/hafenstrasse-sud')
    expect(state.conversations['hafenstrasse-sud']).toMatchObject({ name: 'hafenstraße-süd' })
    sendMessage({ place: { conversation: 'seun' }, text: 'Write it in #hafenstraße-süd, please.' })
    await router.push('/d/seun')
    await answered()
    expect(root.querySelector('a[data-kind="channel"][data-name="hafenstrasse-sud"]')).toBeTruthy()
    await router.push('/channels?q=hafenstraße')
    await answered()
    expect(rows(root)).toEqual(['hafenstrasse-sud'])
  })

  test('fetches nobody back who went on while it was made', async () => {
    const { router } = await open('/channels?new=night-shift')
    document.querySelector<HTMLFormElement>('dialog[open] form')!.requestSubmit()
    await router.push('/files')
    await answered()
    expect(state.conversations['night-shift']).toBeTruthy()
    expect(router.currentRoute.value.path).toBe('/files')
  })

  test('stays with what was written in it: then Undo is no longer offered', async () => {
    await open('/channels?new=night-shift')
    await submit()
    expect(labelled(document, 'Undo')).toBeTruthy()
    sendMessage({ place: { conversation: 'night-shift' }, text: 'Who has the keys?' })
    await until(() => labelled(document, 'Undo') === undefined)
    expect(state.conversations['night-shift']).toBeTruthy()
  })

  test('asks before it forgets whom one has chosen', async () => {
    await open('/channels?new=')
    const people = document.querySelector<HTMLInputElement>('dialog[open] input[role="combobox"]')!
    people.focus()
    await type(people, 'wieb')
    await press([...document.querySelectorAll<HTMLElement>('[role="option"]')].find((option) => said(option).includes('Wiebke')))
    await press(labelled(document.querySelector('dialog[open]')!, 'Cancel'))
    expect(document.querySelector('dialog[open] .ui-dialog__question')).toBeTruthy()
  })

  test('with a name that is taken offers the one that is there, and is not made', async () => {
    await open('/channels?new=')
    await type(field('channelName'), 'Kelder Library')
    expect(said(document.querySelector('dialog[open]'))).toContain('There is a kelder-library already, with 8 people.')
    expect(labelled(document, 'Open #kelder-library').getAttribute('href')).toEndWith('/c/kelder-library')
    const before = Object.keys(state.conversations).length
    await submit()
    expect(Object.keys(state.conversations)).toHaveLength(before)
    expect(document.activeElement).toBe(field('channelName'))
  })

  test('that the server refuses keeps what was typed and says why', async () => {
    const { router } = await open('/channels?new=night-shift', { show: 'refuse' })
    await submit()
    expect(router.currentRoute.value.path).toBe('/channels')
    expect(field('channelName').value).toBe('night-shift')
    expect(said(document.querySelector('dialog[open]'))).toContain('Something went wrong on the server.')
  })
})

describe('the menu of a channel', () => {
  test('leaves an open one at once, with Undo; a private one is asked about first', async () => {
    const { root } = await open()
    await choose(root, 'safety', 'Leave')
    expect(state.seats['safety']).toBeUndefined()
    expect(row(root, 'safety').querySelector('[data-action="joinChannel"]')).toBeTruthy()
    await press(labelled(document, 'Undo'))
    expect(state.seats['safety']).toBeTruthy()

    await choose(root, 'quotes', 'Leave')
    expect(state.seats['quotes']).toBeTruthy()
    expect(said(document.querySelector('dialog[open]'))).toContain('It is private. To come back you need an invitation.')
    await press(labelled(document.querySelector('dialog[open]')!, 'Leave channel'))
    expect(state.seats['quotes']).toBeUndefined()
    // Nobody who is not in it sees that it exists.
    expect(rows(root)).not.toContain('quotes')
    expect(said([...document.querySelectorAll('.ui-toast')].at(-1))).toEndWith('You left #quotes')
  })

  test('archives what one made oneself: it is out of the list and can be opened again', async () => {
    const { root } = await open()
    await choose(root, 'kelder-library', 'Archive')
    expect(rows(root)).not.toContain('kelder-library')
    expect(tabs(root)).toEqual(['All 10', 'Archived 2'])
    await until(() => !said(root.querySelector('.ui-app-shell__list')).includes('kelder-library'))
    await press([...root.querySelectorAll<HTMLElement>('main .ui-tabs a, main .ui-tabs button')].at(-1))
    await choose(root, 'kelder-library', 'Open it again')
    expect(state.conversations['kelder-library']).not.toHaveProperty('archivedAt', expect.any(String))
  })

  test('moves it one place, over the heading as well', async () => {
    const { root } = await open()
    await choose(root, 'all-hands', 'Move up')
    expect(listed()).toEqual([['Harbour Museum', ['harbour-museum', 'drawings', 'deliveries', 'all-hands']], ['Channels', ['kelder-library', 'lunch-friday', 'quotes', 'safety', 'workshop']]])
    await choose(root, 'all-hands', 'Move down')
    expect(listed()[1]).toEqual(['Channels', ['all-hands', 'kelder-library', 'lunch-friday', 'quotes', 'safety', 'workshop']])
  })

  test('gives it a heading of its own', async () => {
    const { root } = await open()
    await choose(root, 'kelder-library', 'New heading')
    await type(document.querySelector<HTMLInputElement>('dialog[open] input[name="sectionName"]')!, 'Kelder Street')
    document.querySelector<HTMLFormElement>('dialog[open] form')!.requestSubmit()
    await answered()
    expect(listed().at(-1)).toEqual(['Kelder Street', ['kelder-library']])
    expect(document.querySelector('dialog[open]')).toBeNull()
  })
})

describe('the list beside every view', () => {
  test('has the heading for new channels in the language of the page, and your own as you wrote them', async () => {
    const { root } = await open('/channels', { locale: 'de' })
    expect([...root.querySelectorAll('.ui-app-shell__list .ui-nav-list button[aria-expanded]:not([aria-haspopup])')].map(said).filter(Boolean)).toEqual(['Harbour Museum', 'Kanäle', 'Direktnachrichten'])
    expect(root.querySelector('.ui-app-shell__list [aria-label="Neuer Kanal"]')).toBeTruthy()
  })
  const entry = (root: Root, id: string): HTMLElement => root.querySelector<HTMLElement>(`.ui-app-shell__list [data-drag-item="${id}"]`)!
  test('is put in order with the keys: Space, the arrows, Space', async () => {
    const { root } = await open()
    const safety = entry(root, 'safety')
    safety.focus()
    await key(' ', safety)
    await key('ArrowUp', safety)
    // A line shows the place, the entry waits where it was.
    expect(entry(root, 'quotes').dataset['place']).toBe('before')
    await key('ArrowUp', safety)
    await key(' ', safety)
    expect(listed()[1]).toEqual(['Channels', ['all-hands', 'kelder-library', 'safety', 'lunch-friday', 'quotes', 'workshop']])
    expect(document.activeElement).toBe(entry(root, 'safety'))
  })
  test('has the same menu under the right button, and none on a person', async () => {
    const { root } = await open('/catch-up')
    const rightPress = async (element: Element): Promise<MouseEvent> => { const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); element.dispatchEvent(event); await answered(); return event }
    expect((await rightPress(entry(root, 'drawings'))).defaultPrevented).toBe(true)
    await press([...root.querySelectorAll<HTMLElement>('.ui-app-shell__list [role^="menuitem"]')].find((item) => said(item).startsWith('Mute')))
    expect(state.rules[state.me]!.levels['drawings']).toBe('none')
    expect((await rightPress(root.querySelector('.ui-app-shell__list a[href$="/d/wiebke"]')!)).defaultPrevented).toBe(false)
  })
})

test('nothing is loaded yet: rows without words, no numbers; nothing came: a sentence and a way to try again', async () => {
  const loading = await open('/channels', { show: 'loading' })
  expect(tabs(loading.root)).toEqual(['All', 'Archived'])
  expect(rows(loading.root)).toEqual([])
  const failed = await open('/channels', { show: 'error' })
  await answered()
  expect(said(failed.root.querySelector('main'))).toContain('The channels could not be loaded.')
})
