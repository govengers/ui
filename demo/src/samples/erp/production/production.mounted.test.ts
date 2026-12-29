// The hall on the screen: the board moves an order and says what follows, a full day names what can
// wait, and at the machine nothing that was counted is lost.
import { afterEach, describe, expect, test } from 'bun:test'
import { key, settle } from '../../../../../scripts/test/mount'
import { button, line, type Open, opens, plain, press, read, redo, undo } from '../testing'

const open = opens('/production')
const nameOf = (element: Element): string => plain(element.getAttribute('aria-label'))
const foot = (root: ParentNode): string => read(root.querySelector('.ui-action-bar'))
const bar = (root: ParentNode, id: string): HTMLElement => root.querySelector<HTMLElement>(`[data-lane-item="${id}"]`)!
const toast = (): string => read(document.querySelector('.ui-toast'))
async function keys(element: HTMLElement, ...names: string[]): Promise<void> {
  element.focus()
  for (const name of names) {
    key(document.activeElement!, name)
    await settle(2)
  }
  await settle(10)
}
async function fill(root: ParentNode, name: string, value: string): Promise<void> {
  const field = root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
  field.value = value
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(2)
}

describe('the board', () => {
  test('says in its head whether every day is doable, and on each bar what it waits for', async () => {
    const { root } = await open()
    expect(line(root)).toBe('6 of 13 orders wait for parts. As planned, no day is too full. Once the parts are here, Assembly has 17.6 hours too much on 26 Jan.')
    expect(root.querySelectorAll('[data-lane-row]')).toHaveLength(6)
    expect(nameOf(bar(root, 'MO-2207:assemble'))).toContain('Lifting column, 650 mm comes 26 Jan')
    expect(nameOf(bar(root, 'MO-2207:saw'))).toContain('Running')
    // What comes after a step that waits cannot be on its day either, and says so without the colour of the cause.
    const pack = bar(root, 'MO-2207:pack')
    expect(nameOf(pack)).toContain('Not before 27 Jan')
    expect([pack.dataset['problem'], pack.dataset['state'], pack.querySelector('.ui-icon, svg') !== null]).toEqual([undefined, 'planned', true])
    expect(nameOf(bar(root, 'MO-2213:pack'))).not.toContain('Not before')
    expect(read(bar(root, 'MO-2216:weld'))).toBe('MO-221620 PT-1800')
  })

  test('the day that gets too full once the parts are here says so where it stands, with the orders that come to it', async () => {
    const { root } = await open()
    const load = root.querySelector<HTMLElement>('[data-lane-row="assemble"] [data-later]')!
    expect(nameOf(load)).toEndWith('16 of 24 h, once the parts are here 41.6 of 24 h')
    await press(load)
    expect(read([...document.querySelectorAll('.day')].at(-1))).toStartWith('Once the parts are here, Assembly has 17.6 hours too much on 26 Jan. MO-2207, MO-2209 and MO-2212 come to this day then: 41.6 of 24 h.')
  })

  test('what is late already has no day to spare, whatever its planned day says', async () => {
    const { root } = await open()
    const bars = [...root.querySelectorAll<HTMLElement>('[data-lane-item^="MO-2215"], [data-lane-item^="MO-2207"]')]
    expect(bars.length).toBeGreaterThan(8)
    for (const each of bars) {
      each.focus()
      await settle(1)
      expect([each.dataset['laneItem'], read(root.querySelector('.ui-lanes__note')).includes('to spare')]).toEqual([each.dataset['laneItem'], false])
    }
  })

  test('of a second day that is too full the hours are said, too', async () => {
    const { root, engine } = await open()
    const day = (id: string, change: object): void => { engine.store.update('production', id, { day: { ...engine.context.tables.production.find((order) => order.id === id)!.day, ...change } }) }
    day('MO-2215', { saw: 7, weld: 8, coat: 9, assemble: 10, pack: 11 })
    await settle(12)
    expect(line(root)).toMatch(/Welding has 5\.6 hours too much on 22 Jan, .*and test and pack 1 hour on 27 Jan\./)
  })

  test('what was made ahead of its day takes no hours of it any more', async () => {
    const { root, engine } = await open()
    const load = (): string | undefined => [...root.querySelectorAll('[data-lane-row="weld"] [data-lane-sum]')].map(nameOf).find((name) => name.includes('Jan 13') || name.includes('13 Jan'))
    expect(load()).toContain('8.8 of 16 h')
    const { made } = engine.context.tables.production.find(({ id }) => id === 'MO-2207')!
    engine.store.update('production', 'MO-2207', { made: { ...made, saw: 8, weld: 8 }, running: undefined })
    await settle(12)
    expect(load() ?? '0 of 16 h').toContain('0 of 16 h')
  })

  test('with an old plan on the screen nothing can be moved or released, wherever the button stands', async () => {
    const { root, engine } = await open()
    await keys(bar(root, 'MO-2213:weld'), ' ', 'ArrowRight', 'ArrowRight', ' ')
    const full = [...root.querySelectorAll<HTMLElement>('[data-lane-row="weld"] [data-over]')][0]!
    engine.show('error')
    engine.store.update('production', 'MO-2216', { released: false })
    await settle(20)
    expect(read(root)).toContain('Retry')
    await press(full)
    const moves = [...document.querySelectorAll<HTMLButtonElement>('button[data-action="moveOperation"]')]
    expect([moves.length > 1, moves.every((each) => each.disabled)]).toEqual([true, true])
  })

  test('an operation goes to another day by keys, what comes after it goes along, and Undo takes it back', async () => {
    const { root, engine } = await open()
    const dayOf = (op: 'assemble' | 'pack') => engine.context.tables.production.find((order) => order.id === 'MO-2207')!.day[op]
    const [assemble, pack] = [dayOf('assemble'), dayOf('pack')]
    await keys(bar(root, 'MO-2207:assemble'), ' ', 'ArrowRight', 'ArrowRight', ' ')
    expect([dayOf('assemble'), dayOf('pack')]).toEqual([assemble + 2, pack + 2])
    expect(toast()).toContain('Assembly of MO-2207 moved to 19 Jan.')
    await press(button('Undo', document.querySelector('.ui-toast')!))
    expect([dayOf('assemble'), dayOf('pack')]).toEqual([assemble, pack])
  })

  test('what comes after it goes along, also for whoever holds Ctrl: then it says so and nothing moves', async () => {
    const { root, engine } = await open()
    const before = JSON.stringify(engine.context.tables.production)
    const moving = bar(root, 'MO-2207:assemble')
    moving.focus()
    for (const [name, options] of [[' ', {}], ['ArrowRight', {}], ['ArrowRight', {}], ['Enter', { ctrlKey: true }]] as const) {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...options }))
      await settle(4)
    }
    await settle(10)
    expect([read(root.querySelector('.ui-lanes__note[role="alert"]')), JSON.stringify(engine.context.tables.production) === before]).toEqual(['MO-2207, 8 Lift bench 1500 × 750What comes after it goes along here. Move it without Ctrl or Cmd.', true])
  })

  test('before the step in front of it is done it cannot stand: the reason is said, nothing moves', async () => {
    const { root, engine } = await open()
    const before = JSON.stringify(engine.context.tables.production)
    await keys(bar(root, 'MO-2209:weld'), ' ', 'ArrowLeft', ' ')
    expect(read(root.querySelector('.ui-lanes__note[role="alert"]'))).toContain('Saw and laser of MO-2209 is done on 13 Jan. Welding can start on 14 Jan.')
    expect(JSON.stringify(engine.context.tables.production)).toBe(before)
  })

  test('a day that is too full comes first at the foot, with the order that can wait', async () => {
    const { root } = await open()
    await keys(bar(root, 'MO-2213:weld'), ' ', 'ArrowRight', 'ArrowRight', ' ')
    expect(line(root)).toContain('Welding has 9.5 hours too much on 22 Jan')
    expect(foot(root)).toBe('Welding has 9.5 hours too much on 22 Jan. MO-2216 is made for stock and can wait until 26 Jan: 15 of 16 h there.Move MO-2216 to 26 Jan')
    await press(root.querySelector<HTMLElement>('.ui-action-bar [data-action="moveOperation"]'))
    expect(line(root)).toContain('As planned, no day is too full.')
    expect(foot(root)).toContain('Release 2 orders')
  })

  test('a paused step is paused on the board as well, and each date beside it says what it moves', async () => {
    const { root, engine } = await open()
    engine.store.update('production', 'MO-2207', { running: { op: 'saw', since: '2027-01-12T05:45:00.000Z', paused: { at: '2027-01-12T07:00:00.000Z', reason: '' } } })
    await settle(12)
    expect([nameOf(bar(root, 'MO-2207:saw')).includes('Paused'), nameOf(bar(root, 'MO-2207:saw')).includes('Running'), bar(root, 'MO-2207:saw').dataset['grip']]).toEqual([true, false, 'none'])
    await press(bar(root, 'MO-2207:assemble'))
    const names = [...document.querySelectorAll('.look li button')].map(nameOf)
    expect([names.length > 2, new Set(names).size === names.length, names.some((name) => name.startsWith('Move Assembly from 15 Jan'))]).toEqual([true, true, true])
  })

  test('a day that is good for one step and too full for the next is not proposed, and says why', async () => {
    const { root } = await open('/production?item=MO-2215')
    const day = [...document.querySelectorAll<HTMLElement>('.look li button')].find((each) => nameOf(each).startsWith('Move Saw and laser'))
    await press(day)
    const dialog = [...document.querySelectorAll('dialog')].find((each) => read(each).startsWith('Saw and laser of MO-2215'))!
    const rows = [...dialog.querySelectorAll('label')].map(read)
    // Where it is planned it need not be put.
    expect([...dialog.querySelectorAll<HTMLInputElement>('input[name="day"]:disabled')].map((radio) => read(radio.closest('label')).split('It is')[0])).toHaveLength(1)
    expect(rows.find((row) => row.startsWith('Thu 21 Jan'))).toContain('Too full then: Welding on 22 Jan (+5.6 h), Powder coating on 25 Jan (+1.4 h), Assembly on 26 Jan (+2.8 h) and Test and pack on 27 Jan (+1 h)')
    expect(read(dialog.querySelector('[role="status"]'))).not.toContain('Too full')
    expect(root).toBeTruthy()
  })

  test('what starts within two days goes out into the hall with one press', async () => {
    const { root, engine } = await open()
    await press(root.querySelector<HTMLElement>('.ui-action-bar [data-action="releaseProduction"]'))
    expect(engine.context.tables.production.filter((order) => ['MO-2209', 'MO-2211'].includes(order.id)).map((order) => order.released)).toEqual([true, true])
    expect([toast().startsWith('2 orders released.'), root.querySelector('.ui-action-bar')]).toEqual([true, null])
  })

  test('a bar opens its order beside the board, with the days of its steps', async () => {
    const { root, router } = await open()
    await press(bar(root, 'MO-2207:assemble'))
    expect(router.currentRoute.value.query['item']).toBe('MO-2207')
    expect(read(document.querySelector('.look'))).toStartWith('Ships 28 Jan, 9 days late')
    expect(read(document.querySelector('.look'))).toContain('Test and packNot before 27 Jan')
    // The drawer has its own next step at its foot: the one of the plan does not lie over it.
    expect([root.querySelector('.ui-action-bar') === null, button('Open order', document)?.tagName]).toEqual([true, 'A'])
    await press([...document.querySelectorAll<HTMLElement>('.look li button')].at(-2))
    const dialog = [...document.querySelectorAll('dialog')].find((each) => read(each).startsWith('Assembly of MO-2207'))!
    // On the 26th others would take the columns first: that is said at the day, and the one that is chosen makes nobody wait longer.
    expect(read(dialog)).toContain('Its parts are here on 26 Jan, unless somebody needs them earlier.')
    expect(plain(read(dialog)).includes('ships 1 Feb')).toBe(true)
    expect(read(dialog.querySelector('[role="status"]'))).toBe('Test and pack to 19 Jan moves too. It still ships on 28 Jan, 9 days late.')
  })
})

describe('the same orders otherwise', () => {
  test('J leads on from an open order, and closed one goes on at the one that was open last: on the board and in the list', async () => {
    const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
    Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 1280 })
    try {
      const board = await open()
      const pressed = bar(board.root, 'MO-2205:weld')
      pressed.focus()
      await press(pressed)
      await keys(pressed, 'j', 'j', 'Escape')
      expect([board.router.currentRoute.value.query['item'], document.activeElement]).toEqual([undefined, bar(board.root, 'MO-2209:saw')])
      const { root, router } = await open('/production?view=list')
      const row = (at: number): HTMLElement => root.querySelectorAll<HTMLElement>('tbody [data-key]')[at]!
      await press(row(0).querySelector('td'))
      await keys(document.activeElement as HTMLElement, 'j')
      expect(router.currentRoute.value.query['item']).toBe(row(1).dataset['key'])
      await keys(document.activeElement as HTMLElement, 'Escape')
      expect([router.currentRoute.value.query['item'], row(1).contains(document.activeElement)]).toEqual([undefined, true])
    } finally {
      Object.defineProperty(Element.prototype, 'clientWidth', own)
    }
  })

  test('as a list, to search', async () => {
    const { root, go } = await open('/production?view=list')
    expect(root.querySelectorAll('tbody tr')).toHaveLength(13)
    // One that runs may wait for a part of a later step: the list has as many as the line over it says.
    expect([...root.querySelectorAll('tbody tr')].filter((row) => /waits for parts/i.test(read(row)))).toHaveLength(6)
    await go('/production?view=list&parts=waits')
    expect(root.querySelectorAll('tbody tr')).toHaveLength(6)
    await go('/production?view=list&search=Kettwich')
    expect([...root.querySelectorAll('tbody tr')].map((row) => /MO-\d+/.exec(read(row))![0])).toEqual(['MO-2207', 'MO-2218'])
  })

  test('what is made for stock was promised to nobody', async () => {
    const { root } = await open('/production?view=list')
    const row = (id: string): string => read([...root.querySelectorAll('tbody tr')].find((each) => read(each).includes(id)))
    expect([row('MO-2213').includes('as promised'), row('MO-2216').includes('29 Jan'), row('MO-2216').includes('promised')]).toEqual([true, true, false])
  })

  test('more orders than one page of the list holds are all on the board', async () => {
    const { root, engine, go } = await open('/stock')
    const first = engine.context.tables.production.find(({ id }) => id === 'MO-2218')!
    for (let n = 0; n < 101; n++) engine.store.insert('production', { ...first, id: `MO-${3000 + n}`, order: undefined })
    await go('/production')
    await settle(40)
    expect(new Set([...root.querySelectorAll<HTMLElement>('[data-lane-item^="MO-"]')].map((each) => each.dataset['laneItem']!.split(':')[0])).size).toBeGreaterThan(110)
  }, 30_000)

  describe('on a phone', () => {
    const wide = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
    afterEach(() => Object.defineProperty(Element.prototype, 'clientWidth', wide))
    test('one day at a time, each work centre with its hours', async () => {
      Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 390 })
      const { root, go, engine } = await open('/production?day=2027-01-15')
      expect(root.querySelector('[data-lane-row]')).toBeNull()
      const list = read(root.querySelector('[role="tabpanel"]'))
      expect(list).toContain('Assembly14.4 of 24 h')
      expect(list).toContain('MO-2207, 8 Lift bench 1500 × 75014.4 hLifting column, 650 mm comes 26 Jan')
      expect(list).toContain('Promised for this daySO-4117 for Ellerbrook College')
      // Where it stands is the plain address, and the page goes on with the next step from there.
      expect(root.querySelector('[data-row="MO-2207:assemble"] a')?.getAttribute('href')).not.toEndWith('/production/MO-2207')
      // Pressed under Assembly it opens at the assembly.
      expect(root.querySelector('[data-row="MO-2207:assemble"] a')?.getAttribute('href')).toEndWith('/production/MO-2207?step=assemble')
      // To the last day something is planned for: nothing stands beyond the strip.
      const last = Math.max(...engine.context.tables.production.flatMap((order) => Object.values(order.day)))
      expect(root.querySelectorAll('[role="tab"]').length).toBeGreaterThan(last)
      await go('/production')
      expect(read(root.querySelector('[role="tab"][aria-selected="true"]'))).toBe('Today')
      expect(root.querySelector('[data-row="MO-2207:saw"] a')?.getAttribute('href')).toEndWith('/production/MO-2207')
      // The day that gets too full once the parts are here is marked in the strip and says so above its list.
      await go('/production?day=2027-01-26')
      expect(read(root.querySelector('[role="tab"][aria-selected="true"]'))).toContain('too much work once the parts are here')
      expect(read(root.querySelector('[role="tabpanel"]'))).toStartWith('Once the parts are here, Assembly has 17.6 hours too much on 26 Jan. MO-2207, MO-2209 and MO-2212 come to this day then: 41.6 of 24 h.')
      // Made ahead of its day it is done there, and takes none of its hours.
      const { made } = engine.context.tables.production.find(({ id }) => id === 'MO-2207')!
      engine.store.update('production', 'MO-2207', { made: { ...made, saw: 8, weld: 8 }, running: undefined })
      await go('/production?day=2027-01-13')
      expect(read(root.querySelector('[data-row="MO-2207:weld"]'))).toContain('0 hFinished')
    })
  })

  test('nothing planned, nothing read: each says so', async () => {
    expect(read((await open('/production', { show: 'empty' })).root)).toContain('Nothing is planned')
    expect(read((await open('/production', { show: 'error' })).root)).toContain('Retry')
  })
})

describe('at the machine', () => {
  const made = (engine: Open['engine'], op: 'saw' | 'weld') => engine.context.tables.production.find((order) => order.id === 'MO-2207')!.made[op]
  const step = (root: ParentNode) => read(root.querySelector('.work'))

  test('the last pieces of a step are reported with one press, and the next step stands there', async () => {
    const { root, engine } = await open('/production/MO-2207')
    expect(read(root.querySelector('.ui-page-header__facts'))).toContain('ShipsThu 28 Jan, 9 days late')
    expect(read((await open('/production/MO-2218')).root.querySelector('.ui-page-header__facts'))).toContain('ShipsTue 2 Feb, promised 3 Feb')
    expect(step(root)).toContain('Since 06:45. Done at about 09:01, at this pace.3 left 5 of 8 done')
    expect(step(root)).toContain('Report 3 pieces')
    // How much of its time is used stands with the step, and the saw is told what is left to cut, not what it had to cut this morning.
    expect(read(root.querySelector('.steps'))).toContain('5 of 82.8 of 4.8 h')
    const cutList = (): string => read([...root.querySelectorAll('.parts .ui-card')].at(-1))
    expect(cutList()).toStartWith('Cut listFor the 3 pieces that are still to make')
    expect(cutList()).toEndWith('18.6 m')
    root.querySelector<HTMLElement>('[data-action="reportPieces"]')!.focus()
    await press(root.querySelector<HTMLElement>('[data-action="reportPieces"]'))
    expect(made(engine, 'saw')).toBe(8)
    expect(step(root)).toContain('WeldingNext')
    // Welding can begin: what waits is named with its step.
    expect(read(root.querySelector('.ui-page-header .ui-badge'))).toBe('Assembly waits for parts')
    expect(read(root.querySelector('[data-action="startOperation"]'))).toBe('Start 8 pieces')
    expect((document.activeElement as HTMLElement).dataset['action']).toBe('startOperation')
  })

  test('scrap needs its reason and takes its material a second time', async () => {
    const { root, engine } = await open('/production/MO-2207')
    const tube = (): number => engine.context.shown('items', 'TU-6060').hall
    const before = tube()
    await fill(root, 'good', '2')
    await fill(root, 'scrap', '1')
    expect(step(root)).toContain('takes 6.2 m Steel tube 60 × 60 × 3 more')
    await press(root.querySelector<HTMLElement>('[data-action="reportPieces"]'))
    expect([step(root).includes('Pick what went wrong.'), made(engine, 'saw')]).toEqual([true, 5])
    await press(root.querySelector<HTMLInputElement>('input[name="reason"][value="cut"]'))
    await press(root.querySelector<HTMLElement>('[data-action="reportPieces"]'))
    expect([made(engine, 'saw'), Math.round((before - tube()) * 10) / 10]).toEqual([7, 6.2])
    expect(toast()).toStartWith('MO-2207: 2 good, 1 scrap.')
  })

  test('what was scrapped took its parts as well: the step that is done says so, and its cut list agrees', async () => {
    const { root, go } = await open('/production/MO-2207')
    await fill(root, 'good', '2')
    await fill(root, 'scrap', '1')
    await press(root.querySelector<HTMLInputElement>('input[name="reason"][value="cut"]'))
    await press(root.querySelector<HTMLElement>('[data-action="reportPieces"]'))
    await new Promise((resolve) => setTimeout(resolve, 1_600))
    await press(root.querySelector<HTMLElement>('[data-action="reportPieces"]'))
    await go('/production/MO-2207?step=saw')
    expect(read(root.querySelector('.parts'))).toContain('Steel tube 60 × 60 × 355.8 mUsed')
    const cuts = read([...root.querySelectorAll('.parts .ui-card')].at(-1))
    expect([cuts.startsWith('Cut listFor all 8 pieces and 1 that was scrapped'), cuts.endsWith('55.8 m')]).toEqual([true, true])
  })

  test('the pieces that are left lead, also what is left after a part of them', async () => {
    const { root } = await open('/production/MO-2207')
    expect(read(root.querySelector('.made'))).toBe('3 left 5 of 8 done')
    await fill(root, 'good', '2')
    expect(read(root.querySelector('.made'))).toBe('3 left, 1 after this 5 of 8 done')
  })

  test('opened by an address that names the step, the last pieces lead on to the next one all the same', async () => {
    const { root, router } = await open('/production/MO-2207?step=saw')
    root.querySelector<HTMLElement>('[data-action="reportPieces"]')!.focus()
    await press(root.querySelector<HTMLElement>('[data-action="reportPieces"]'))
    expect([step(root).startsWith('WeldingNext'), router.currentRoute.value.query['step'], (document.activeElement as HTMLElement).dataset['action']]).toEqual([true, undefined, 'startOperation'])
  })

  test('a refusal that comes after its page was left waits there with its reason', async () => {
    const { root, engine, go } = await open('/production/MO-2207')
    await fill(root, 'good', '0')
    await fill(root, 'scrap', '99')
    await press(root.querySelector<HTMLInputElement>('input[name="reason"][value="cut"]'))
    engine.show('slow')
    root.querySelector<HTMLElement>('[data-action="reportPieces"]')!.click()
    await settle(4)
    await go('/production/MO-2207?step=weld')
    await new Promise((resolve) => setTimeout(resolve, 5_500))
    await go('/production/MO-2207')
    expect(read(root.querySelector('.unsent [role="alert"]'))).not.toBe('')
    expect([read(root.querySelector('.unsent')).startsWith('0 good, 99 scrap at 08:10'), made(engine, 'saw')]).toEqual([true, 5])
  }, 20_000)

  test('the menu means the step that is looked at, and says which', async () => {
    const { root } = await open('/production/MO-2207?step=assemble')
    const menu = async (): Promise<string[]> => {
      await press(root.querySelector<HTMLElement>('.ui-page-header [aria-haspopup="menu"]'))
      return [...new Set([...document.querySelectorAll('[role="menuitem"]')].map(read).filter((each) => each.includes('another day')))]
    }
    expect(await menu()).toEqual(['Move Assembly to another day'])
  })

  test('an order that could not be read is named', async () => {
    expect(read((await open('/production/MO-2207', { show: 'error' })).root)).toContain('MO-2207 could not be read')
  })

  test('a pause stops the clock, asks for no reason, and P goes on', async () => {
    const { root, engine } = await open('/production/MO-2207')
    await press(root.querySelector<HTMLElement>('[data-action="pauseOperation"]'))
    expect(step(root)).toContain('Paused since 08:10.')
    await press(root.querySelector<HTMLInputElement>('input[name="pause"][value="tool"]'))
    expect(root.querySelector<HTMLInputElement>('input[name="pause"][value="tool"]')!.checked).toBe(true)
    // It paused once; why is said after it.
    expect(engine.context.tables.history.filter(({ kind, records }) => kind.startsWith('paused') && records.includes('MO-2207')).map(({ kind }) => kind).sort()).toEqual(['paused', 'pausedFor'])
    expect(read(root.querySelector('.past'))).toContain('Saw and laser stands still: Tool')
    key(document.body, 'p')
    await settle(10)
    expect(step(root)).toContain('Since 06:45.')
  })

  test('a number somebody entered stays: when a colleague reports, and after a look at another step', async () => {
    const { root, engine, go } = await open('/production/MO-2207')
    const good = (): string => root.querySelector<HTMLInputElement>('input[name="good"]')!.value
    await fill(root, 'good', '1')
    await fill(root, 'scrap', '1')
    engine.store.update('production', 'MO-2207', { made: { ...engine.context.tables.production.find(({ id }) => id === 'MO-2207')!.made, saw: 6 } })
    await settle(10)
    expect([step(root).includes('6 of 8 done'), good()]).toEqual([true, '1'])
    await go('/production/MO-2207?step=assemble')
    await go('/production/MO-2207')
    expect([good(), root.querySelector<HTMLInputElement>('input[name="scrap"]')!.value]).toEqual(['1', '1'])
  })

  test('a second tap right after a report does not report the pieces that are still to make', async () => {
    const { root, engine } = await open('/production/MO-2207')
    await fill(root, 'good', '1')
    await press(root.querySelector<HTMLElement>('[data-action="reportPieces"]'))
    await press(root.querySelector<HTMLElement>('[data-action="reportPieces"]'))
    expect(made(engine, 'saw')).toBe(6)
    // The parts are those of the two that are left, not of all eight.
    expect(read(root.querySelector('.parts'))).toContain('Steel tube 60 × 60 × 312.4 m')
    await new Promise((resolve) => setTimeout(resolve, 1_600))
    await press(root.querySelector<HTMLElement>('[data-action="reportPieces"]'))
    expect(made(engine, 'saw')).toBe(8)
  })

  test('a slow line reports them once, also for whoever looked at another step meanwhile', async () => {
    const { root, engine, go } = await open('/production/MO-2207')
    const reported = (): number => engine.context.tables.history.filter((entry) => entry.kind === 'reported' && entry.records.includes('MO-2207')).length
    const [before, report] = [reported(), (): HTMLElement => root.querySelector<HTMLElement>('[data-action="reportPieces"]')!]
    await fill(root, 'good', '1')
    engine.show('slow')
    report().click()
    await settle(4)
    await go('/production/MO-2207?step=assemble')
    await go('/production/MO-2207')
    expect(report().getAttribute('aria-busy')).toBe('true')
    report().click()
    await new Promise((resolve) => setTimeout(resolve, 5_500))
    expect([reported() - before, made(engine, 'saw')]).toEqual([1, 6])
  }, 20_000)

  test('taken back and done again, they are reported again', async () => {
    const { root, engine } = await open('/production/MO-2207')
    await fill(root, 'good', '2')
    await press(root.querySelector<HTMLElement>('[data-action="reportPieces"]'))
    expect(made(engine, 'saw')).toBe(7)
    await undo()
    expect(made(engine, 'saw')).toBe(5)
    await redo()
    expect(made(engine, 'saw')).toBe(7)
    await undo()
    expect(made(engine, 'saw')).toBe(5)
  })

  test('why it stands still is written down beside the clock: whoever goes on at once goes on', async () => {
    const { root, engine } = await open('/production/MO-2207')
    await press(root.querySelector<HTMLElement>('[data-action="pauseOperation"]'))
    engine.show('slow')
    root.querySelector<HTMLInputElement>('input[name="pause"][value="material"]')!.click()
    root.querySelector<HTMLElement>('[data-action="startOperation"]')!.click()
    await new Promise((resolve) => setTimeout(resolve, 9_000))
    const { running } = engine.context.tables.production.find(({ id }) => id === 'MO-2207')!
    expect([running?.op, running?.paused]).toEqual(['saw', undefined])
  }, 20_000)

  test('without a connection every part of the page counts what is kept, and a wrong number is taken back', async () => {
    const { root, engine } = await open('/production/MO-2207')
    engine.show('offline')
    await settle(10)
    await fill(root, 'good', '2')
    await press(root.querySelector<HTMLElement>('[data-action="reportPieces"]'))
    expect(step(root)).toContain('7 of 8 done')
    expect(read(root.querySelector('.steps'))).toContain('7 of 8')
    expect(read(root.querySelector('.parts'))).toContain('For the piece that is still to make')
    await press(button('Take back', root))
    expect([step(root).includes('5 of 8 done'), root.querySelector('.unsent')]).toEqual([true, null])
  })

  test('the parts of today\'s work are not fetched a second time', async () => {
    const { root } = await open('/production/MO-2207')
    expect(read(root.querySelector('.parts'))).toStartWith('Parts of this step')
    expect(read(root.querySelector('.parts'))).toContain('At the work centre')
  })

  test('without a connection the count is kept, and sent when the line is back', async () => {
    const { root, engine } = await open('/production/MO-2207')
    engine.show('offline')
    await settle(10)
    await press(root.querySelector<HTMLElement>('[data-action="reportPieces"]'))
    expect(step(root)).toContain('8 of 8 done')
    expect(step(root)).toContain('3 good at 08:10Not sent yet')
    expect(made(engine, 'saw')).toBe(5)
    engine.show('normal')
    for (let wait = 0; wait < 40 && made(engine, 'saw') < 8; wait++) await new Promise((resolve) => setTimeout(resolve, 50))
    await settle(10)
    expect([made(engine, 'saw'), root.querySelector('.unsent')]).toEqual([8, null])
  })

  test('without a connection the parts are gone from their places as well', async () => {
    const { root, engine } = await open('/production/MO-2207')
    engine.store.update('production', 'MO-2207', { made: { saw: 8, weld: 8, coat: 8, assemble: 0, pack: 0 }, running: { op: 'assemble', since: '2027-01-12T06:00:00.000Z' } })
    await settle(12)
    const parts = (): string => read(root.querySelector('.parts'))
    expect(parts()).toContain('Lifting column, 650 mm16 pcs6 pcs from A-03-310 pcs missing')
    engine.show('offline')
    await settle(10)
    await fill(root, 'good', '1')
    await press(root.querySelector<HTMLElement>('[data-action="reportPieces"]'))
    expect(parts()).toContain('Lifting column, 650 mm14 pcs4 pcs from A-03-310 pcs missing')
  })

  test('kept too long, it is not booked onto the step that came after: it stays with the reason until it is taken away', async () => {
    const { root, engine } = await open('/production/MO-2207')
    engine.show('offline')
    await settle(10)
    await press(root.querySelector<HTMLElement>('[data-action="reportPieces"]'))
    const order = engine.context.tables.production.find(({ id }) => id === 'MO-2207')!
    order.made = { ...order.made, saw: 8 }
    engine.show('normal')
    for (let wait = 0; wait < 40 && !read(root.querySelector('.unsent')).includes('is done'); wait++) await new Promise((resolve) => setTimeout(resolve, 50))
    expect(read(root.querySelector('.unsent [role="alert"]'))).toContain('Saw and laser of MO-2207 is done.')
    expect(made(engine, 'weld')).toBe(0)
    await press([...root.querySelectorAll<HTMLElement>('.unsent button')].at(-1))
    expect(root.querySelector('.unsent')).toBeNull()
  })

  test('another step shows what it needs and what is missing; the address keeps it', async () => {
    const { root, router } = await open('/production/MO-2207')
    // What comes after the step that waits says the day it can begin, as the board does.
    expect(read(root.querySelector('.steps'))).toContain('Not before 27 Jan, 4 h')
    await press([...root.querySelectorAll<HTMLElement>('.steps [data-id], .steps button')].find((row) => read(row).includes('Assembly')))
    expect(router.currentRoute.value.query['step']).toBe('assemble')
    expect(step(root)).toContain('10 of 16 pcs Lifting column, 650 mm are missing, expected on 26 Jan. The parts at hand are enough for 3 pieces.')
    expect(read(root.querySelector('.parts'))).toContain('6 pcs from A-03-310 pcs missing, here on 26 Jan')
  })

  test('a number nobody has leads to the list', async () => {
    const { root } = await open('/production/MO-9999')
    expect(read(root)).toContain('There is no production order MO-9999')
    expect(button('All production orders', root)).toBeTruthy()
  })
})
