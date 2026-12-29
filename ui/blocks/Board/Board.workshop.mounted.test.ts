// Board in the workshop of its demo: what the columns say, new cards, moves the server refuses and moves
// that are taken back. How it looks and moves was looked at in browsers.
import { beforeEach, describe, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useLiveConnection } from '../../../demo/src/api/vue'
import { key, mount, pressAway, settle, wait, type Mounted } from '../../../scripts/test/mount'
import { TestResizeObserver } from '../../../scripts/test/resize'
import Toast from '../../Toast/Toast.vue'
import { toasts } from '../../Toast/toast'
import { provideUndo } from '../../undo'
import Board from './Board.vue'
import type { BoardColumn, Placement } from './board'
import { calls, live, openShop, type Repair, type Shop, type Stage } from './workshop'

const columns: BoardColumn[] = [
  { key: 'in', label: 'Brought in' }, { key: 'parts', label: 'Waiting for parts' }, { key: 'stand', label: 'On the stand', limit: 3 },
  { key: 'ride', label: 'Test ride' }, { key: 'ready', label: 'Ready to collect', cap: 4 },
]
let view: Mounted
let shop: Shop
const folded = ref<string[]>([])
beforeEach(() => {
  folded.value = []
  toasts.splice(0)
})

async function open(more: Record<string, unknown> = {}, slots: Record<string, () => unknown> = {}, before: (shop: Shop) => void = () => undefined, latency = 0): Promise<HTMLElement> {
  shop = openShop('usual', { latency })
  before(shop)
  const App = defineComponent(() => {
    provideUndo()
    const connection = useLiveConnection()
    const create = (title: string, { column, rank }: Placement) => connection.value.call(calls.createRepair, {}, { bike: title, stage: column as Stage, rank })
    return () => [h(Board as never, {
      target: live.repairs, columns, columnField: 'stage', rankField: 'rank', itemLabel: ({ bike }: Repair) => bike,
      cardFacts: ({ number, mechanic }: Repair) => ({ id: number, person: mechanic ?? undefined }), cardTo: ({ id }: Repair) => `/repairs/${id}`,
      sum: (repairs: Repair[]) => `${repairs.reduce((hours, repair) => hours + (repair.hours ?? 0), 0)} h`,
      move: calls.moveRepair, moveArgs: ({ id }: Repair, { column, rank }: Placement) => ({ parameters: { id }, body: { stage: column, rank } }),
      create, createLabel: 'New repair', folded: folded.value, 'onUpdate:folded': (keys: string[]) => (folded.value = keys), ...more,
    } as never, slots), h(Toast)]
  })
  view = mount(App, undefined, undefined, shop as never)
  await settle()
  return view.root
}
const lane = (name: string) => view.root.querySelector<HTMLElement>(`[data-board-column="${name}"]`)!
const ids = (name: string) => [...lane(name).querySelectorAll<HTMLElement>('[data-board-card]')].map((card) => card.dataset['boardCard']!)
const link = (id: string) => view.root.querySelector<HTMLElement>(`[data-board-card="${id}"] [data-board-open]`)!
const grip = (id: string) => view.root.querySelector<HTMLElement>(`[data-board-card="${id}"] [data-board-grip]`)!
const heading = (name: string) => lane(name).querySelector<HTMLElement>('[data-board-fold]')!
const button = (within: Element, text: string) => [...within.querySelectorAll<HTMLElement>('button')].find((found) => (found.getAttribute('aria-label') ?? found.textContent)!.includes(text))!
/** What holds the focus, in a word: comparing elements prints the whole page when it fails. */
const focused = () => {
  const { activeElement: element } = document
  const at = element?.closest<HTMLElement>('[data-board-card]')?.dataset['boardCard'] ?? element?.closest<HTMLElement>('[data-board-column]')?.dataset['boardColumn']
  return `${at} ${element?.matches('[data-board-open]') ? 'title' : element?.matches('[data-board-grip]') ? 'grip' : element?.matches('[data-board-fold]') ? 'name' : element?.matches('textarea') ? 'field' : (element?.getAttribute('aria-label') ?? element?.tagName)}`
}
const stageOf = (id: string) => shop.store.tables.repairs.find((repair) => repair.id === id)!.stage
/** Carries a card with the keys, so many columns to the right, or below zero to the left. */
async function carry(id: string, right: number): Promise<void> {
  grip(id).focus()
  key(grip(id), ' ')
  await nextTick()
  for (let n = 0; n < Math.abs(right); n++) {
    key(grip(id), right > 0 ? 'ArrowRight' : 'ArrowLeft')
    await nextTick()
  }
  key(grip(id), ' ')
}

test('the number of another card in a note stays in one piece, everything else may break', async () => {
  await open({ cardFacts: () => ({ note: 'Waits for FW-214 and HW-91, a two-day job' }) })
  const [note] = view.root.querySelectorAll('.ui-board__note')
  expect(note!.textContent).toBe('Waits for FW-214 and HW-91, a two-day job')
  expect([...note!.querySelectorAll('.ui-board__code')].map((code) => code.textContent)).toEqual(['FW-214', 'HW-91'])
})

test('the link of a card is described by its note, its number and who has it', async () => {
  await open({ cardFacts: () => ({ id: 'R-7', note: 'Waits for parts', person: 'Mira Holm' }) })
  const link = view.root.querySelector<HTMLElement>('[data-board-open]')!
  const parts = link.getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)!)
  expect(parts.map((part) => part.closest('[data-board-card]') === link.closest('[data-board-card]'))).toEqual([true, true])
  expect(parts[0]!.textContent).toBe('Waits for parts')
  expect(parts[1]!.textContent).toContain('R-7')
  expect(parts[1]!.innerHTML).toContain('Mira Holm')
})

test('nothing new is written before the first cards are there: its rank would be that of an empty column', async () => {
  await open({}, {}, (shop) => shop.show('loading'))
  expect(lane('in').querySelector<HTMLButtonElement>('[data-board-new]')!.disabled).toBe(true)
})

describe('what a column says', () => {
  test('its cards, its limit and the sum, and while a card is carried what they would be', async () => {
    await open()
    expect(heading('stand').textContent).toContain('3/3')
    // Full is no normal case: it stands on a ground, before it is too much.
    expect(heading('stand').querySelector('.ui-badge')?.getAttribute('data-variant')).toBe('neutral')
    expect(heading('stand').textContent).toContain('3 cards: full, no more than 3 should stand here')
    expect(lane('stand').textContent).toContain('4.75 h')
    grip('r-1186').focus()
    key(grip('r-1186'), ' ')
    await nextTick()
    key(grip('r-1186'), 'ArrowRight')
    await nextTick()
    expect(heading('stand').textContent).toContain('4/3')
    expect(heading('stand').textContent).toContain('4 cards, more than the 3 that should stand here')
    expect(lane('stand').textContent).toContain('6.25 h')
    expect(heading('parts').textContent).toContain('1 card')
  })
  test('one Tab stop per column; the arrows go from card to card, across to the same height', async () => {
    await open()
    expect([...lane('in').querySelectorAll('[data-board-open]')].filter((card) => card.getAttribute('tabindex') !== '-1')).toHaveLength(1)
    link('r-1192').focus()
    key(link('r-1192'), 'ArrowDown')
    expect(focused()).toBe('r-1194 title')
    key(link('r-1194'), 'ArrowRight')
    expect(focused()).toBe('r-1181 title')
    await nextTick()
    // Tab comes back to the card one was on.
    expect(link('r-1194').getAttribute('tabindex')).toBeNull()
    expect(link('r-1192').getAttribute('tabindex')).toBe('-1')
  })
  test('a card without a link is reached at its handle', async () => {
    await open({ cardTo: ({ id }: Repair) => (id === 'r-1194' ? undefined : `/repairs/${id}`) })
    link('r-1192').focus()
    key(link('r-1192'), 'ArrowDown')
    expect(focused()).toBe('r-1194 grip')
  })
  test('two with one title are told apart by their number', async () => {
    await open()
    expect(grip('r-1194').getAttribute('aria-label')).toBe('Move Child’s bike, brakes and chain, R-1194')
  })
  test('Space on the title lifts, as on the grip', async () => {
    await open()
    link('r-1192').focus()
    key(link('r-1192'), ' ')
    await nextTick()
    expect(grip('r-1192').getAttribute('aria-pressed')).toBe('true')
  })
})

describe('columns that show less', () => {
  test('the first cards, then the rest, with the focus on the first that came', async () => {
    await open()
    expect(ids('ready')).toHaveLength(4)
    expect(heading('ready').textContent).toContain('7 cards')
    button(lane('ready'), 'Show 3 more').click()
    await settle(1)
    expect(ids('ready')).toHaveLength(7)
    expect(focused()).toBe(`${ids('ready')[4]} title`)
  })
  test('folded it says its name and its cards, takes a card, and opens with the focus where it was', async () => {
    await open()
    heading('ready').click()
    await settle(1)
    expect(folded.value).toEqual(['ready'])
    expect(ids('ready')).toHaveLength(0)
    expect(focused()).toBe('ready name')
    expect(heading('ready').textContent).toContain('Ready to collect')
    view.root.querySelector('[data-board-card="r-1183"]')!.dispatchEvent(new PointerEvent('pointerenter'))
    await nextTick()
    // Vue drops an event as old as the listener, to the millisecond.
    await new Promise((done) => setTimeout(done, 3))
    button(view.root.querySelector('[data-board-card="r-1183"] [role="menu"]')!, 'Ready to collect').click()
    await settle()
    expect(stageOf('r-1183')).toBe('ready')
    expect(heading('ready').textContent).toContain('8 cards')
    heading('ready').click()
    await settle(1)
    expect(folded.value).toEqual([])
    expect(ids('ready')[0]).toBe('r-1183')
  })
  test('carried into a folded column with the keys, it opens', async () => {
    await open()
    folded.value = ['ready']
    await nextTick()
    await carry('r-1183', 1)
    await settle()
    expect(folded.value).toEqual([])
    expect(ids('ready')).toContain('r-1183')
  })
  test('carried across a folded column, or put back out of it, it is folded again', async () => {
    await open()
    folded.value = ['stand']
    await nextTick()
    grip('r-1186').focus()
    key(grip('r-1186'), ' ')
    await nextTick()
    key(grip('r-1186'), 'ArrowRight')
    await nextTick()
    expect(ids('stand')).toContain('r-1186')
    key(grip('r-1186'), 'ArrowRight')
    await nextTick()
    expect([ids('stand'), ids('ride')]).toEqual([[], ['r-1186', 'r-1183']])
    key(grip('r-1186'), 'ArrowLeft')
    await nextTick()
    key(grip('r-1186'), 'Escape')
    await settle(1)
    expect([ids('stand'), folded.value, focused()]).toEqual([[], ['stand'], 'r-1186 grip'])
  })
  test('a move taken back into a folded column gives the focus to its strip', async () => {
    await open()
    await carry('r-1187', 1)
    await settle()
    folded.value = ['stand']
    await nextTick()
    grip('r-1187').focus()
    key(document.body, 'z', { ctrlKey: true })
    await settle()
    expect([stageOf('r-1187'), focused()]).toEqual(['stand', 'stand name'])
  })
  test('the card that is open is drawn, also when it stands behind "Show more"', async () => {
    await open({ current: 'r-1168' })
    await settle(1)
    expect(ids('ready')).toContain('r-1168')
  })
  test('a name above the columns pressed with the keys takes the focus into its column', async () => {
    await open()
    const goal = view.root.querySelector<HTMLElement>('[data-board-jump="ride"]')!
    goal.click()
    await settle(1)
    expect(focused()).toBe('r-1183 title')
  })
  test('one at a time on a phone: named above, nothing is folded, and going to one leaves the settings alone', async () => {
    await open()
    folded.value = ['ready']
    await nextTick()
    const board = view.root.querySelector<HTMLElement>('.ui-board')!
    Object.defineProperty(board, 'clientWidth', { value: 358, configurable: true })
    TestResizeObserver.last!.report()
    await nextTick()
    expect(ids('ready')).toHaveLength(4)
    expect(view.root.querySelector('[data-board-fold]')).toBeNull()
    expect(lane('in').querySelector('h3')!.className).toBe('ui-visually-hidden')
    board.querySelector<HTMLElement>('[data-board-jump="ready"]')!.click()
    await settle(1)
    expect(folded.value).toEqual(['ready'])
  })
})

describe('a column that is folded', () => {
  /** jsdom lays nothing out: columns of 100 px, folded 20, no gap, and a card is as wide as its column. */
  test('takes the others along as a whole: they go to their places with their cards, and no card goes a way of its own', async () => {
    await open()
    const board = view.root.querySelector<HTMLElement>('.ui-board')!
    for (const [token, value] of [['--ui-motion', '1'], ['--ui-duration', '200ms'], ['--ui-ease', 'linear']] as const) board.style.setProperty(token, value)
    let full = 100
    const wide = (key: string): number => (lane(key).hasAttribute('data-folded') ? 20 : full)
    const [rect, animate] = [Element.prototype.getBoundingClientRect, Element.prototype.animate]
    Element.prototype.getBoundingClientRect = function () {
      const key = this.closest<HTMLElement>('[data-board-column]')?.dataset['boardColumn']
      const at = columns.findIndex((column) => column.key === key)
      const [left, width] = [columns.slice(0, Math.max(0, at)).reduce((sum, column) => sum + wide(column.key), 0), key ? wide(key) : 500]
      return { left, right: left + width, width, x: left, top: 0, y: 0, bottom: 40, height: 40, toJSON: () => null }
    }
    let went: Record<string, unknown> = {}
    Element.prototype.animate = function (frames) {
      went[(this as HTMLElement).dataset['boardColumn'] ?? this.className] = (frames as Keyframe[])[0]!['translate']
      return { finished: Promise.resolve(), cancel: () => undefined } as unknown as Animation
    }
    try {
      heading('parts').click()
      await nextTick()
      expect(went).toEqual({ parts: '0px 0', stand: '80px 0', ride: '80px 0', ready: '80px 0' })
      expect(view.root.querySelectorAll('.ui-list-move')).toHaveLength(0)
      // More room, and the page opens the column for it in the same frame: each comes from where it was seen, not from where the new width alone had put it.
      full = 150
      TestResizeObserver.reportAll()
      went = {}
      folded.value = []
      await nextTick()
      expect(went).toEqual({ in: '0px 0', parts: '-50px 0', stand: '-180px 0', ride: '-230px 0', ready: '-280px 0' })
    } finally {
      Element.prototype.getBoundingClientRect = rect
      Element.prototype.animate = animate
    }
  })
})

describe('in the order of the list', () => {
  const fixed = { rankField: undefined, sort: ['due'], moveArgs: ({ id }: Repair, { column }: Placement) => ({ parameters: { id }, body: { stage: column } }) }
  test('a card lands where the list has it, wherever it is let go, and only its column can be changed', async () => {
    await open(fixed)
    // One is late, one is due in two days; this one tomorrow.
    expect(ids('parts')).toEqual(['r-1181', 'r-1186'])
    await carry('r-1184', -1)
    await settle()
    expect(stageOf('r-1184')).toBe('parts')
    expect(ids('parts')).toEqual(['r-1181', 'r-1184', 'r-1186'])
    grip('r-1184').focus()
    key(grip('r-1184'), ' ')
    await nextTick()
    key(grip('r-1184'), 'ArrowUp')
    await nextTick()
    expect(ids('parts')).toEqual(['r-1181', 'r-1184', 'r-1186'])
    key(grip('r-1184'), 'Escape')
    await settle(1)
    const menu = view.root.querySelector('[data-board-card="r-1184"] [role="menu"]')!
    expect(menu.textContent).toContain('Test ride')
    expect(menu.textContent).not.toContain('Move up')
  })
})

describe('a lost connection', () => {
  test('is said below the cards, so that none of them moves', async () => {
    await open()
    const said = view.root.querySelector('.ui-board__lost')!
    expect([said.getAttribute('role'), said.textContent]).toEqual(['status', ''])
    expect(view.root.querySelector('[data-board-strip]')!.compareDocumentPosition(said) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
  test('is left to the page with hideStale', async () => {
    const words = async (more: Record<string, unknown>): Promise<string | null> => {
      await open(more)
      shop.show('offline')
      shop.store.dropSockets()
      await wait(100)
      return view.root.querySelector('.ui-board__lost')!.textContent
    }
    expect([await words({}), await words({ hideStale: true })]).toEqual(['Connection lost, showing the last known data', ''])
  })
})

describe('a new card', () => {
  const field = (name: string) => lane(name).querySelector('textarea')!
  const write = async (name: string, text: string) => {
    field(name).value = text
    field(name).dispatchEvent(new Event('input'))
    await nextTick()
    key(field(name), 'Enter')
    await settle()
  }
  test('Enter puts it on top and leaves the field free for the next, Escape goes back to the plus', async () => {
    await open()
    button(lane('parts'), 'New repair in Waiting for parts').click()
    await settle(1)
    expect(focused()).toBe('parts field')
    await write('parts', 'Tandem, second bell')
    await write('parts', 'City bike, spokes')
    expect(ids('parts').slice(0, 2).map((id) => link(id).textContent)).toEqual(['City bike, spokes', 'Tandem, second bell'])
    expect(field('parts').value).toBe('')
    key(field('parts'), 'Escape')
    await nextTick()
    expect(lane('parts').querySelector('textarea')).toBeNull()
    expect(focused()).toBe('parts New repair in Waiting for parts')
  })
  test('left empty it closes when the press on a card below has landed: the card moves up', async () => {
    await open()
    button(lane('parts'), 'New repair in Waiting for parts').click()
    await settle(1)
    await pressAway(lane('parts').querySelector('[data-board-card]')!, () => expect(lane('parts').querySelector('textarea')).not.toBeNull())
    expect(lane('parts').querySelector('textarea')).toBeNull()
  })
  test('a column nothing begins in has no plus', async () => {
    await open({ columns: columns.map((column) => (column.key === 'ready' ? { ...column, create: false } : column)) })
    expect(columns.map(({ key }) => lane(key).querySelector('[data-board-new]') !== null)).toEqual([true, true, true, true, false])
  })
  test('stands there and counts before the server has answered, and two in a row never share a place', async () => {
    const asked: { title: string; rank: number; answer: () => void }[] = []
    await open({ create: (title: string, { rank }: Placement) => new Promise<void>((answer) => { asked.push({ title, rank, answer }) }) })
    button(lane('stand'), 'New repair in On the stand').click()
    await settle(1)
    await write('stand', 'Unicycle')
    await write('stand', 'Tricycle')
    const waiting = () => [...lane('stand').querySelectorAll('.ui-board__coming')].map((card) => card.textContent)
    expect(waiting()).toEqual(['Tricycle', 'Unicycle'])
    // The cards here have a number: its room is kept, so that nothing moves again when it comes.
    expect(lane('stand').querySelector('.ui-board__coming')!.hasAttribute('data-numbered')).toBe(true)
    expect(heading('stand').textContent).toContain('5/3')
    expect(asked.map(({ title, rank }) => [title, rank])).toEqual([['Unicycle', 0], ['Tricycle', -1024]])
    asked[0]!.answer()
    await settle(1)
    expect(waiting()).toEqual(['Tricycle'])
  })
  test('refused, the text comes back with the reason', async () => {
    await open({ create: () => Promise.reject(new Error('offline')) })
    button(lane('in'), 'New repair in Brought in').click()
    await settle(1)
    await write('in', 'Unicycle')
    expect(field('in').value).toBe('Unicycle')
    expect(field('in').getAttribute('aria-invalid')).toBe('true')
  })
})

describe('what was written for a new card', () => {
  const field = (name: string) => lane(name).querySelector('textarea')
  const plus = (name: string) => lane(name).querySelector<HTMLElement>('[data-board-new]')!
  const type = async (name: string, text: string, enter = false) => {
    field(name)!.value = text
    field(name)!.dispatchEvent(new Event('input'))
    await nextTick()
    if (enter) key(field(name)!, 'Enter')
    await settle(1)
  }
  test('is still there when the field was closed, or its column folded', async () => {
    await open()
    plus('in').click()
    await settle(1)
    await type('in', 'Unicycle')
    key(field('in')!, 'Escape')
    await settle(1)
    expect([field('in'), focused()]).toEqual([null, 'in New repair in Brought in'])
    plus('in').click()
    await settle(1)
    expect(field('in')!.value).toBe('Unicycle')
    heading('in').click()
    await settle(1)
    heading('in').click()
    await settle(1)
    expect(field('in')!.value).toBe('Unicycle')
  })
  test('without a word it says what is missing, until there is one', async () => {
    await open()
    plus('in').click()
    await settle(1)
    key(field('in')!, 'Enter')
    await settle(1)
    expect(lane('in').textContent).toContain('Fill this in.')
    await type('in', 'U')
    expect(lane('in').textContent).not.toContain('Fill this in.')
  })
  test('refused while the next one is being written, it stays in its column until it is settled', async () => {
    const asked: { title: string; settle: (failure?: Error) => void }[] = []
    await open({ create: (title: string) => new Promise<void>((done, fail) => asked.push({ title, settle: (failure) => (failure ? fail(failure) : done()) })) })
    plus('stand').click()
    await settle(1)
    await type('stand', 'Unicycle', true)
    await type('stand', 'Tricyc')
    asked[0]!.settle(Object.assign(new Error('The workshop is full.'), { status: 409 }))
    await settle(1)
    const refused = () => lane('stand').querySelector<HTMLElement>('.ui-board__refused')
    expect(field('stand')!.value).toBe('Tricyc')
    expect(refused()!.textContent).toContain('Unicycle')
    // It is no card yet, so it does not count; trying the same again would change nothing.
    expect(heading('stand').textContent).toContain('3/3')
    expect([...refused()!.querySelectorAll('button')].map((one) => one.textContent!.trim())).toEqual(['Edit', 'Discard'])
    // It is put right where it stands: what is being written above stays there.
    button(refused()!, 'Edit').click()
    await settle(1)
    const words = refused()!.querySelector('textarea')!
    expect([document.activeElement === words, words.value, words.closest('form')!.querySelector('label')?.textContent, field('stand')!.value]).toEqual([true, 'Unicycle', 'Edit “Unicycle”', 'Tricyc'])
    words.value = 'Unicycle, red'
    words.dispatchEvent(new Event('input'))
    await nextTick()
    key(words, 'Escape')
    await settle(1)
    expect([refused()!.querySelector('p')!.textContent, document.activeElement?.textContent?.trim()]).toEqual(['Unicycle, red', 'Edit'])
    button(refused()!, 'Edit').click()
    await settle(1)
    key(refused()!.querySelector('textarea')!, 'Enter')
    await settle(1)
    expect([refused(), asked.map(({ title }) => title), field('stand')!.value]).toEqual([null, ['Unicycle', 'Unicycle, red'], 'Tricyc'])
    // One that got no answer can be sent again as it is.
    asked[1]!.settle(new Error('offline'))
    await settle(1)
    button(refused()!, 'Retry').click()
    await settle(1)
    expect(asked.map(({ title }) => title)).toEqual(['Unicycle', 'Unicycle, red', 'Unicycle, red'])
    expect(focused()).toBe('stand New repair in On the stand')
  })
  test('goes with the person: not a word of it, sent or not, is there for the next one', async () => {
    const answers: ((failure: Error) => void)[] = []
    await open({ create: () => new Promise<void>((_, fail) => answers.push(fail)) })
    plus('in').click()
    await settle(1)
    await type('in', 'Ada’s own bike')
    plus('parts').click()
    await settle(1)
    await type('parts', 'Unicycle', true)
    view.pair.value.end()
    await settle(1)
    answers[0]!(new Error('too late'))
    await settle(1)
    expect(view.root.querySelector('textarea')).toBeNull()
    expect(document.body.textContent).not.toMatch(/Unicycle|Ada’s own/)
  })
  test('on a board without a card opens the columns, and closed again the page has the word', async () => {
    await open({ filter: { search: 'nothing is called this' } }, { none: (({ create }: { create: () => void }) => h('button', { id: 'first', onClick: create }, 'New repair')) as never })
    document.querySelector<HTMLElement>('#first')!.click()
    await settle(1)
    expect(focused()).toBe('in field')
    key(field('in')!, 'Escape')
    await settle(1)
    expect(document.activeElement?.id).toBe('first')
  })
})

describe('a board that is cut at its limit', () => {
  test('says so, brings the next ones, and no column says it has none meanwhile', async () => {
    await open({ limit: 6 })
    const cut = () => view.root.querySelector('.ui-board__cut')
    expect(cut()!.textContent).toContain('Showing 6 of 17 cards')
    expect(lane('ready').querySelector('.ui-board__empty')).toBeNull()
    button(cut()!, 'Show 6 more').click()
    await settle()
    expect(cut()!.textContent).toContain('Showing 12 of 17 cards')
    button(cut()!, 'Show 5 more').click()
    await settle()
    expect(cut()).toBeNull()
  })
})

describe('the menu on the card itself', () => {
  const rightClick = (target: Element) => {
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    return event.defaultPrevented
  }
  test('is the menu of that card, and beside the cards the browser keeps its own', async () => {
    await open()
    const strip = view.root.querySelector('[data-board-strip]')!
    expect(rightClick(lane('in').querySelector('[data-board-scroll]')!)).toBe(false)
    expect(rightClick(view.root.querySelector('[data-board-card="r-1194"]')!)).toBe(true)
    await settle(2)
    expect(focused()).toBe('r-1194 title')
    const menu = strip.nextElementSibling!
    expect(menu.getAttribute('aria-label')).toContain('Child’s bike, brakes and chain')
    expect([...menu.querySelectorAll('[role="menuitemradio"]')].map((item) => `${item.textContent!.trim()} ${item.getAttribute('aria-checked')}`)).toEqual(['Brought in true', 'Waiting for parts false', 'On the stand false', 'Test ride false', 'Ready to collect false'])
    button(menu, 'Test ride').click()
    await settle()
    expect(ids('ride')[0]).toBe('r-1194')
    expect(focused()).toBe('r-1194 title')
  })
})

describe('a move', () => {
  const reason = 'Nobody has ridden it since the repair. Take it for a test ride first.'
  test('that is refused goes back, and the screen says why', async () => {
    await open()
    const was = ids('stand')
    await carry('r-1187', 2)
    await nextTick()
    expect(ids('ready')).toContain('r-1187')
    await settle()
    expect(ids('stand')).toEqual(was)
    const said = [...document.querySelectorAll('.ui-toast')].map((toast) => toast.textContent).join()
    expect(said).toContain(reason)
    expect(said).toContain('E-bike, motor cuts out uphill')
    // Trying it again would change nothing.
    expect(said).not.toContain('Retry')
  })
  test('is taken back with one key, and the focus stays with the card', async () => {
    await open()
    await carry('r-1187', 1)
    await settle()
    expect(stageOf('r-1187')).toBe('ride')
    key(document.body, 'z', { ctrlKey: true })
    await settle()
    expect(stageOf('r-1187')).toBe('stand')
    expect(ids('stand')[0]).toBe('r-1187')
    expect(focused()).toBe('r-1187 grip')
  })
})

describe('a move the server takes back itself', () => {
  type Row = Shop['store']['tables']['repairs'][number]
  let before: Row[] = []
  let answers: unknown[] = []
  /** As a server with a history does it: the whole row as it was, not only its column and its place. */
  const takeBack = async (answer: Repair): Promise<void> => {
    answers.push(answer.stage)
    const was = before.pop()!
    shop.store.update('repairs', was.id, was)
  }
  const carried = async (id: string, right: number): Promise<void> => {
    before.push(structuredClone(shop.store.tables.repairs.find((row) => row.id === id)!))
    await carry(id, right)
    await settle()
    // What a move brings along at the server.
    shop.store.update('repairs', id, { hours: 9 })
    await settle()
  }
  beforeEach(() => { before = []; answers = [] })

  test('has all that it had, and the focus stays with the card', async () => {
    await open({ takeBack })
    const { hours } = shop.store.tables.repairs.find(({ id }) => id === 'r-1187')!
    await carried('r-1187', 1)
    key(document.body, 'z', { ctrlKey: true })
    await settle()
    expect(shop.store.tables.repairs.find(({ id }) => id === 'r-1187')).toMatchObject({ stage: 'stand', hours })
    expect([answers, focused()]).toEqual([['ride'], 'r-1187 grip'])
    key(document.body, 'z', { ctrlKey: true, shiftKey: true })
    await settle()
    expect(stageOf('r-1187')).toBe('ride')
  })
  test('two go back one after the other, and neither goes over what somebody else did', async () => {
    await open({ takeBack })
    await carried('r-1192', 1)
    await carried('r-1192', 1)
    for (const stage of ['parts', 'in'] as const) {
      key(document.body, 'z', { ctrlKey: true })
      await settle()
      expect(stageOf('r-1192')).toBe(stage)
    }
    shop.store.update('repairs', 'r-1192', { stage: 'ready', rank: 5 })
    await settle()
    key(document.body, 'z', { ctrlKey: true, shiftKey: true })
    await settle()
    expect([stageOf('r-1192'), toasts.at(-1)?.detail]).toEqual(['ready', 'Somebody else has moved it since.'])
  })
})

describe('a column a card cannot go into', () => {
  const why = 'It has not been paid.'
  const bars = ({ id }: Repair, column: string): string | undefined => (id === 'r-1192' && column === 'parts' ? why : undefined)

  test('is not offered in the menu, and the reason stands there', async () => {
    await open({ bars })
    grip('r-1192').closest('[data-board-card]')!.dispatchEvent(new PointerEvent('pointerenter'))
    await settle(2)
    const entry = (name: string) => [...view.root.querySelectorAll<HTMLElement>('[data-board-card="r-1192"] [role="menuitemradio"]')].find((item) => item.textContent!.includes(name))!
    expect([entry('Waiting for parts').getAttribute('aria-disabled'), entry('Waiting for parts').textContent]).toEqual(['true', expect.stringContaining(why)])
    expect(entry('On the stand').getAttribute('aria-disabled')).toBeNull()
  })
  test('with the keys the card stays where it is, and it is said why', async () => {
    await open({ bars })
    await carry('r-1192', 1)
    await settle()
    expect([stageOf('r-1192'), toasts.map(({ message }) => message)]).toEqual(['in', [why]])
  })
  test('held over it with the pointer, it says so and counts nothing; let go, the card is back', async () => {
    await open({ bars })
    const box = (left: number, right: number): DOMRect => ({ left, right, top: 0, bottom: 400, width: right - left, height: 400, x: left, y: 0, toJSON: () => null })
    view.root.querySelector<HTMLElement>('[data-board-strip]')!.getBoundingClientRect = () => box(0, 500)
    for (const [at, column] of [...view.root.querySelectorAll<HTMLElement>('[data-board-column]')].entries()) column.getBoundingClientRect = () => box(at * 100, (at + 1) * 100)
    const point = (target: EventTarget, type: string, x: number): void => void target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, clientX: x, clientY: 0 }))
    const count = lane('parts').querySelector('.ui-board__count')!.textContent
    point(grip('r-1192'), 'pointerdown', 10)
    point(window, 'pointermove', 30)
    point(window, 'pointermove', 150)
    await settle(2)
    expect([lane('parts').querySelector('.ui-board__bar')?.textContent, lane('parts').hasAttribute('data-aimed'), lane('parts').querySelector('.ui-board__count')!.textContent]).toEqual([why, false, count])
    point(window, 'pointermove', 250)
    await settle(2)
    expect([lane('parts').querySelector('.ui-board__bar'), lane('stand').hasAttribute('data-aimed')]).toEqual([null, true])
    point(window, 'pointermove', 150)
    await settle(2)
    point(window, 'pointerup', 150)
    await settle()
    expect([stageOf('r-1192'), lane('parts').querySelector('.ui-board__bar'), toasts.map(({ message }) => message)]).toEqual(['in', null, [why]])
  })
})

describe('a move somebody else went on from', () => {
  test('is no longer offered back: that would undo theirs', async () => {
    await open()
    await carry('r-1187', 1)
    await settle()
    const offered = () => toasts.map((toast) => toast.action?.label)
    expect(offered()).toEqual(['Undo'])
    shop.store.update('repairs', 'r-1187', { stage: 'ready', rank: 5 })
    await settle()
    expect(offered()).toEqual([])
    key(document.body, 'z', { ctrlKey: true })
    await settle()
    expect(stageOf('r-1187')).toBe('ready')
  })
  test('nor while the card is not on the board: nobody could say where it stands', async () => {
    const filter = ref<{ search: string }>()
    await open({ get filter() { return filter.value } })
    await carry('r-1187', 1)
    await settle()
    filter.value = { search: 'Cargo' }
    await settle()
    expect(link('r-1187')).toBeNull()
    shop.store.update('repairs', 'r-1187', { stage: 'ready', rank: 5 })
    await settle()
    key(document.body, 'z', { ctrlKey: true })
    await settle()
    expect(stageOf('r-1187')).toBe('ready')
  })
  test('goes back to where the server had the card, not to where a refused one would have taken it', async () => {
    await open({}, {}, undefined, 20)
    await settle(12)
    await new Promise((done) => setTimeout(done, 80))
    await carry('r-1192', 4)
    await nextTick()
    expect(ids('ready')).toContain('r-1192')
    await carry('r-1192', -1)
    await new Promise((done) => setTimeout(done, 200))
    expect(stageOf('r-1192')).toBe('ride')
    key(document.body, 'z', { ctrlKey: true })
    await new Promise((done) => setTimeout(done, 200))
    expect(stageOf('r-1192')).toBe('in')
  })
  test('a refused one that is tried again does not go over theirs', async () => {
    await open()
    shop.show('refuse')
    await carry('r-1187', 1)
    await settle()
    shop.show('normal')
    expect(stageOf('r-1187')).toBe('stand')
    shop.store.update('repairs', 'r-1187', { stage: 'parts', rank: 5 })
    await settle()
    button(document.body, 'Retry').click()
    await settle()
    expect(stageOf('r-1187')).toBe('parts')
    expect(toasts.map(({ message, detail }) => detail ?? message).join()).toContain('Somebody else has moved it since.')
  })
  test('is not done again over theirs either, and it is said why', async () => {
    await open()
    await carry('r-1187', 1)
    await settle()
    key(document.body, 'z', { ctrlKey: true })
    await settle()
    expect(stageOf('r-1187')).toBe('stand')
    shop.store.update('repairs', 'r-1187', { stage: 'ready', rank: 5 })
    await settle()
    key(document.body, 'z', { ctrlKey: true, shiftKey: true })
    await settle()
    expect(stageOf('r-1187')).toBe('ready')
    expect(toasts.map(({ detail, action }) => [detail, action])).toEqual([['Somebody else has moved it since.', undefined]])
  })
  test('a card that somebody else takes away while it is carried falls out of the hand', async () => {
    await open()
    grip('r-1187').focus()
    key(grip('r-1187'), ' ')
    await nextTick()
    key(grip('r-1187'), 'ArrowRight')
    await nextTick()
    // Another place in its column changes nothing.
    shop.store.update('repairs', 'r-1187', { rank: 9000 })
    await settle()
    expect(grip('r-1187').getAttribute('aria-pressed')).toBe('true')
    shop.store.update('repairs', 'r-1187', { stage: 'ready', rank: 5 })
    await settle()
    expect([grip('r-1187').getAttribute('aria-pressed'), focused(), stageOf('r-1187')]).toEqual(['false', 'r-1187 grip', 'ready'])
    expect(toasts.map(({ message }) => message)).toEqual(['“E-bike, motor cuts out uphill, R-1187” is in “Ready to collect” now: it was moved meanwhile.'])
  })
  test('two of one\'s own go back one after the other', async () => {
    await open()
    await carry('r-1192', 1)
    await settle()
    await carry('r-1192', 1)
    await settle()
    expect(stageOf('r-1192')).toBe('stand')
    for (const stage of ['parts', 'in'] as const) {
      key(document.body, 'z', { ctrlKey: true })
      await settle()
      expect(stageOf('r-1192')).toBe(stage)
    }
  })
})

describe('many cards', () => {
  test('"Show more" says how many the next press brings', async () => {
    await open({ limit: 300 }, {}, (shop) => { for (let n = 0; n < 60; n++) shop.store.insert('repairs', { ...shop.store.tables.repairs[0]!, id: `x-${n}`, stage: 'ready', rank: 9000 + n }) })
    button(lane('ready'), 'Show 50 more').click()
    await settle(1)
    expect(ids('ready').length).toBe(54)
    expect(button(lane('ready'), 'Show 13 more')).toBeDefined()
  })
  test('a step of a lifted card draws that one anew, not all of them', async () => {
    let drawn = 0
    await open({ itemLabel: ({ bike }: Repair) => ((drawn += 1), bike) })
    grip('r-1187').focus()
    key(grip('r-1187'), ' ')
    await nextTick()
    drawn = 0
    key(grip('r-1187'), 'ArrowDown')
    await nextTick()
    expect(ids('stand')[1]).toBe('r-1187')
    expect(drawn).toBeLessThan(8)
  })
})

describe('the card that is open beside the board', () => {
  test('opens its folded column until somebody folds it again, and the settings stay', async () => {
    folded.value = ['parts']
    await open({ current: 'r-1186' })
    expect(ids('parts')).toContain('r-1186')
    expect(folded.value).toEqual(['parts'])
    heading('parts').click()
    await settle(1)
    expect(lane('parts').dataset['folded']).toBe('true')
    heading('parts').click()
    await settle(1)
    expect(folded.value).toEqual([])
  })
})

describe('a read that is cut', () => {
  test('counts say so, and nobody is offered an end that is not loaded', async () => {
    await open({ limit: 5 })
    expect(heading('in').textContent).toContain('1+, at least 1 card')
    link('r-1192').focus()
    await nextTick()
    button(lane('in'), 'Actions for City bike, flat tyre at the back').click()
    await settle(1)
    const offered = [...document.querySelectorAll('[role^="menuitem"]')].map((item) => item.textContent!.trim())
    expect([offered.includes('Move to the top'), offered.includes('Move to the bottom')]).toEqual([true, false])
  })
  test('a limit is said in words, too, and the names above the columns say the same', async () => {
    await open({ limit: 5, columns: columns.map((column) => ({ ...column, limit: 3 })) })
    expect(heading('in').textContent).toContain('at least 1 card, at most 3 should stand here')
    expect(view.root.querySelector('[data-board-jump="in"]')!.textContent).toContain('at least 1 card, at most 3 should stand here')
  })
})

describe('without a card', () => {
  test('a read that failed is no empty board: it says so and offers another try', async () => {
    await open({}, { none: () => h('p', { id: 'none' }) }, (shop) => shop.show('error'))
    expect([view.root.querySelector('#none'), view.root.querySelector('[data-board-column]')]).toEqual([null, null])
    shop.show('normal')
    button(view.root, 'Retry').click()
    await settle()
    expect(ids('in').length).toBeGreaterThan(0)
  })
  test('the page is only given a way to make the first one where there is one', async () => {
    const given: unknown[] = []
    const none = (({ create }: { create: unknown }) => (given.push(typeof create), h('p'))) as never
    await open({ filter: { search: 'nothing is called this' } }, { none })
    await open({ filter: { search: 'nothing is called this' }, create: undefined }, { none })
    expect([given[0], given.at(-1)]).toEqual(['function', 'undefined'])
  })
  test('a read that fails later leaves the cards where they are and says so under them', async () => {
    await open()
    const before = ids('in')
    shop.show('error')
    shop.store.update('repairs', 'r-1187', { stage: 'ready', rank: 5 })
    await settle()
    expect(ids('in')).toEqual(before)
    const late = view.root.querySelector('.ui-board__late')!
    expect([late.closest('.ui-board') !== null, late.textContent!.includes('Retry')]).toEqual([true, true])
    shop.show('normal')
    button(late, 'Retry').click()
    await settle()
    expect([view.root.querySelector('.ui-board__late'), ids('in')]).toEqual([null, before])
  })
  test('the page has the word when no card is there at all', async () => {
    await open({ filter: { search: 'nothing is called this' } }, { none: () => h('p', { id: 'none' }, 'No bicycle') })
    expect(document.querySelector('#none')).not.toBeNull()
    expect(view.root.querySelector('[data-board-column]')).toBeNull()
  })
})
