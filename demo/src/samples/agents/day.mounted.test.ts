// One application, not six views: every link leads to something, what is counted in two places agrees after
// every action, Undo works from wherever one is, and what comes by itself is said where it is not seen.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { Ref } from 'vue'
import { settle, unmountAll } from '../../../../scripts/test/mount'
import type { PaletteAnswer } from '../../../../ui/blocks/CommandPalette/palette'
import type { Showing } from '../sample'
import { openSample } from '../testing'
import { createAgent } from './commands/agent'
import { linkTo } from './routes'
import { costsOf } from './rules/costs'
import { deskOf } from './rules/desk'
import { resultLink, searchGroups } from './search'
import { useStore } from './store'

const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const all = (root: ParentNode, selector: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)]
const named = (root: ParentNode, name: string | RegExp): HTMLElement | undefined => all(root, 'button, a').find((each) => (typeof name === 'string' ? text(each) === name : name.test(text(each))))
async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await settle(8)
}
const key = async (init: KeyboardEventInit): Promise<void> => {
  ;(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }))
  await settle(8)
}
const areas = ['/', '/fleet', '/chat', '/agents', '/tests', '/costs']

describe('every link', () => {
  for (const locale of ['en', 'de'] as const) {
    test(`leads to a view with one heading and no text left open, in ${locale}`, async () => {
      const { root, go, router } = await openSample('agents', '/', { locale })
      const seen = new Set<string>()
      const kinds = new Map<string, number>()
      const queue = areas.map((path) => ({ path, from: 'the menu' }))
      for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
        const { path, from } = next
        const to = router.resolve(path)
        // A few of each kind: one with these and those in its address is like the next one.
        const kind = `${String(to.name)}?${Object.keys(to.query).sort().join('&')}`
        if (seen.has(path) || (kinds.get(kind) ?? 0) >= 4) continue
        seen.add(path)
        kinds.set(kind, (kinds.get(kind) ?? 0) + 1)
        await go(path)
        const main = root.querySelector('main')!
        const open = [/undefined/, /NaN/, /\bagents\.[a-z]+\./, /Invalid Date/, /\{\w+\}/].filter((each) => each.test(text(main)))
        const ids = all(root, '[id]').map(({ id }) => id)
        expect({ path, from, headings: all(main, 'h1').length, open, missing: main.querySelector('[data-kind="not-found"]') !== null, twice: ids.filter((id, at) => ids.indexOf(id) < at) }).toEqual({ path, from, headings: 1, open: [], missing: false, twice: [] })
        queue.push(...all(main, 'a[href^="/"]').map((link) => ({ path: link.getAttribute('href')!, from: `${path}: ${text(link)}` })))
      }
      expect(kinds.size).toBeGreaterThan(12)
    }, 60_000)
  }
})

describe('every state', () => {
  const views = [...areas, '/?item=A-322', '/fleet?view=rules', '/runs/R-2418', '/runs/R-2418/trace', '/chat/T-1', '/agents/refunds', '/tests/refund-cases', '/runs/none', '/chat/none', '/agents/none', '/tests/none']
  for (const show of ['loading', 'empty', 'error', 'offline', 'slow'] as const) {
    test(`has one heading and whole sentences on every view: ${show}`, async () => {
      for (const path of views) {
        const { root } = await openSample('agents', path, { show, locale: 'de' })
        const main = root.querySelector('main')!
        const open = [/undefined/, /NaN/, /\bagents\.[a-z]+\./, /Invalid Date/, /\{\w+\}/].filter((each) => each.test(text(main)))
        const ids = all(root, '[id]').map(({ id }) => id)
        expect({ path, headings: all(main, 'h1').length, open, says: text(main).length > 5, twice: ids.filter((id, at) => ids.indexOf(id) < at) }).toEqual({ path, headings: 1, open: [], says: true, twice: [] })
        unmountAll()
      }
    }, 30_000)
  }
})

describe('what is counted twice', () => {
  // Side by side, as on a desk: the Fleet has its lanes there.
  const narrow = globalThis.matchMedia
  beforeAll(() => { globalThis.matchMedia = ((query: string) => ({ ...narrow(query), matches: query.includes('min-width'), addEventListener: () => undefined, removeEventListener: () => undefined })) as typeof matchMedia })
  afterAll(() => { globalThis.matchMedia = narrow })

  test('agrees after every action, and Ctrl Z takes it back from another view', async () => {
    const { root, go } = await openSample('agents')
    const { state, now } = useStore()
    const badge = (): number => Number(text(root.querySelector('nav a[href="/"] .ui-nav-entry__count')) || 0)
    /** Runs, not decisions: one run can wait for two. */
    const bars = (state: string): number => all(root, `[data-lane-item][data-state="${state}"]`).length
    const group = (label: string): number => Number(text(all(root, '.ui-item-list__name').find((head) => text(head).startsWith(label))).replace(/\D/g, ''))
    /** Whether a request waits for an answer, and whether a run works: how many do changes by itself, a run ends six seconds after the start. */
    const asks = (request: string): boolean => deskOf(state.value, now()).yours.some(({ id }) => id === request)
    const works = (run: string): boolean => deskOf(state.value, now()).working.some(({ id }) => id === run)
    async function agree(): Promise<void> {
      // Counted when the page stands: the day goes on meanwhile, and on a slow machine a run ends on the way to it.
      const counted = () => { const { yours, working } = deskOf(state.value, now()); return { yours: yours.length, runs: new Set(yours.map(({ run }) => run.id)).size, working: working.length } }
      await go('/')
      let there = counted()
      expect([badge(), group('Your turn'), group('Working')]).toEqual([there.yours, there.yours, there.working])
      await go('/fleet')
      there = counted()
      expect([badge(), bars('waiting'), bars('running')]).toEqual([there.yours, there.runs, there.working])
    }
    await agree()
    expect([asks('A-322'), works('R-2418'), works('R-2419')]).toEqual([true, false, true])

    await go('/?item=A-322')
    await press(named(root, 'Leave out'))
    await press(named(root, /^Pay 13 refunds, €702.60$/))
    await agree()
    expect([asks('A-322'), works('R-2418')]).toEqual([false, true])
    await key({ key: 'z', ctrlKey: true })
    await agree()
    expect([asks('A-322'), works('R-2418')]).toEqual([true, false])
    // What was left out before is a step of its own and stays.
    await go('/?item=A-322')
    expect(named(root, /^Pay 13 refunds, €702.60$/)).toBeTruthy()

    await go('/runs/R-2419')
    await press(named(root, 'Stop'))
    await agree()
    expect(works('R-2419')).toBe(false)
    await go('/costs')
    await key({ key: 'z', ctrlKey: true })
    await agree()
    expect(works('R-2419')).toBe(true)
  }, 30_000)

  test('the money: an agent says of itself what Costs says of it', async () => {
    const { root, go } = await openSample('agents', '/costs')
    const { state, now } = useStore()
    const inCosts = Object.fromEntries(state.value.agents.map(({ id }) => [id, text(root.querySelector(`[name="budget.${id}"]`)?.closest('tr'))]))
    for (const { agent, results } of costsOf(state.value, now()).agents.filter(({ results }) => results > 0)) {
      const made = new Intl.NumberFormat('en-GB').format(results)
      await go(`/agents/${agent.id}`)
      expect(`${agent.id}: ${text(root.querySelector('.ui-panes [aria-current="true"]'))}`).toContain(`${made} ${agent.makes[results === 1 ? 0 : 1]}`)
      expect(`${agent.id}: ${inCosts[agent.id]}`).toContain(made)
    }
  })
})

describe('the title of the tab', () => {
  test('names what is open, so that two tabs of one view are told apart', async () => {
    const { go } = await openSample('agents')
    const titles: Record<string, string> = {
      '/': 'Desk - Tillerway', '/?item=A-318': 'Change the bank account of Brandt Lift Service, Desk - Tillerway', '/fleet': 'Fleet - Tillerway',
      '/runs/R-2419': 'Update the payment library to 8.3 - Tillerway', '/runs/R-2419/trace': 'Update the payment library to 8.3, Trace - Tillerway',
      '/chat/T-1': 'Storm on Saturday - Tillerway', '/chat/T-1?open=D-1': 'Saturday, 21 Nov: sailings at risk, Storm on Saturday - Tillerway',
      '/agents/site': 'Site mechanic - Tillerway', '/tests/refund-cases?case=4': '4 Guest also claims a taxi, Refund cases - Tillerway', '/costs': 'Costs - Tillerway',
    }
    for (const [path, title] of Object.entries(titles)) { await go(path); expect(document.title).toBe(title) }
  })
})

describe('a new task', () => {
  test('starts from every view with the same key, also beside a conversation that has a form for one of its own', async () => {
    const { root, router } = await openSample('agents', '/chat/T-1')
    await key({ key: 'c' })
    const dialog = document.querySelector('dialog[open]')!
    const field = dialog.querySelector('textarea')!
    field.value = 'Check the winter fares'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(4)
    await press(named(dialog, 'Start the task'))
    expect(router.currentRoute.value.name).toBe('runs.detail')
    expect(text(root.querySelector('main h1'))).toBe('Check the winter fares')
  })
})

describe('what comes by itself', () => {
  test('is a toast that leads to the request, and only a sentence for the reader where it is seen', async () => {
    const { root, context, router } = await openSample('agents', '/costs')
    const { state } = useStore()
    const before = new Set(state.value.requests.map(({ id }) => id))
    const until = async (fresh: number): Promise<void> => {
      for (let turn = 0; turn < 600 && state.value.requests.filter(({ id }) => !before.has(id)).length < fresh; turn++) { context.clock.set(context.clock.now() + 1000); await settle(2) }
      await settle(8)
    }
    await until(1)
    const first = state.value.requests.find(({ id }) => !before.has(id))!
    const toast = document.querySelector('.ui-toast')
    expect(text(toast)).toContain('needs you')
    await press(named(toast!, 'Decide now'))
    expect(router.currentRoute.value).toMatchObject({ name: 'desk', query: { item: first.id } })
    expect(root.querySelector('[data-request]')!.getAttribute('data-request')).toBe(first.id)
  }, 30_000)
})

describe('the search', () => {
  test('finds a thing by what is in it, of every kind, and every result has its place', async () => {
    const { router } = await openSample('agents')
    const { state } = useStore()
    const groups = searchGroups(() => state.value, (key) => key, () => '')
    expect(groups.map(({ key }) => key)).toEqual(['requests', 'agents', 'threads', 'documents', 'sources', 'tests', 'runs'])
    const find = async (group: string, words: string): Promise<string[]> => {
      const answer = await groups.find(({ key }) => key === group)!.search(undefined as never, words, new AbortController().signal)
      return (Array.isArray(answer) ? answer : answer.results).map(({ id }) => id)
    }
    expect(await find('requests', 'refunds 15:10')).toContain('A-322')
    expect((await find('tests', 'refund'))[0]).toBe('refund-cases')
    for (const { key } of groups) {
      const [id] = await find(key, key === 'threads' ? '' : 'e')
      expect(id).toBeTruthy()
      expect(router.resolve(resultLink(key, id!)!).matched.length).toBeGreaterThan(0)
    }
    expect(linkTo('nowhere')).toBeUndefined()
    // Whoever types a name finds the one who has it first, and what is cut says so.
    const answer = (group: string, words: string) => groups.find(({ key }) => key === group)!.search(undefined as never, words, new AbortController().signal) as PaletteAnswer
    expect(await find('agents', 'refund clerk')).toEqual(['refunds'])
    expect([answer('tests', 'invoice').results.length, answer('tests', 'invoice').total! > 8]).toEqual([8, true])
    // No page lists the runs: all that were found can be gone through here.
    expect(answer('runs', 'refund').results.length).toBe(answer('runs', 'refund').total!)
    // Whoever has the guest on the phone.
    for (const words of ['58213', 'Erik Sand']) expect(answer('requests', words).results).toMatchObject([{ id: 'A-322', also: ['58213 Erik Sand', 'Guests were told they hear from us by 10:00.'] }])
    // Also with a word of what it is about, and after the refund has been paid: then it is the run that has it.
    expect(await find('requests', 'refund 58201')).toEqual(['A-322'])
    expect(await find('runs', 'Karin Holt')).toEqual(['R-2418'])
    expect(await find('runs', 'Karin Holt 58202')).toEqual([])
    // The day stands beside a run, so it can be typed.
    const dated = searchGroups(() => state.value, (key) => key, (at) => (at === state.value.runs[0]!.startedAt ? '3 Nov, 08:14' : '')).find(({ key }) => key === 'runs')!.search(undefined as never, '3 Nov', new AbortController().signal) as PaletteAnswer
    expect(dated.results.map(({ id }) => id)).toContain(state.value.runs[0]!.id)
    // A word that is what was typed stands before one that has it inside.
    const winds = answer('tests', 'wind').results
    expect(winds.map(({ label }) => label).indexOf('Billed before it came')).toBe(winds.length - 1)
    // What was opened last has the name it has now, and what has been decided is not offered as open any more.
    const known = (group: string, id: string) => groups.find(({ key }) => key === group)!.known!(id)
    expect([known('requests', 'A-322')?.label, known('agents', 'refunds')?.label]).toEqual(['Pay 14 refunds for the cancelled 15:10 to Tarnholm', 'Refund clerk'])
    useStore().commit({ ...state.value, requests: state.value.requests.map((each) => (each.id === 'A-322' ? { ...each, state: 'approved' as const } : each)) })
    expect(known('requests', 'A-322')).toBeUndefined()
    expect(groups.every(({ icon }) => icon !== undefined)).toBe(true)
  })
})

test('starting over asks first: what was typed goes with it', async () => {
  const { context } = await openSample('agents', '/costs')
  let started = 0
  context.startOver = () => { started += 1 }
  const button = (name: string) => all(document, 'button').filter((each) => text(each) === name).at(-1)
  await press(document.querySelector<HTMLElement>('.ui-app-shell [aria-haspopup="menu"]'))
  await press(all(document, '[role="menuitem"], button').filter((each) => text(each) === 'Start over').at(-1))
  expect([started, text(document.querySelector('dialog[open]'))]).toEqual([0, expect.stringContaining('what you have typed and not sent')])
  await press(button('Start over'))
  expect(started).toBe(1)
})

describe('while somebody holds live updates, or has no connection', () => {
  const minutes = async ({ context }: Awaited<ReturnType<typeof openSample>>, n: number): Promise<void> => { context.clock.set(context.clock.now() + n * 60_000); await settle(8) }
  const toasts = (): string[] => all(document, '.ui-toast').map(text)

  test('what a colleague has decided meanwhile counts: whoever presses comes to this moment, and it rests again', async () => {
    const here = await openSample('agents', '/?item=A-317')
    const { root } = here
    const { hold, state } = useStore()
    hold(true)
    await minutes(here, 6)
    expect(state.value.requests.find(({ id }) => id === 'A-317')!.state).toBe('pending')
    await press(root.querySelector<HTMLElement>('.ui-pane-foot [data-action="decideRequest"]'))
    expect(text(root.querySelector('[data-pane="main"]'))).toContain('Priya Raman')
    expect(state.value.requests.find(({ id }) => id === 'A-317')).toMatchObject({ state: 'approved', decidedBy: 'priya' })
    const { entries } = state.value
    await minutes(here, 6)
    expect(state.value.entries).toBe(entries)
  })

  test('the requests that have come in are said together once they arrive', async () => {
    const here = await openSample('agents', '/costs')
    const { hold } = useStore()
    hold(true)
    await minutes(here, 3)
    expect(toasts().join()).not.toContain('requests')
    hold(false)
    await settle(8)
    expect(toasts().join()).toContain('Meanwhile 2 requests have come in for you')
  })

  test('what a colleague has decided meanwhile is said where one is, in the same words', async () => {
    const here = await openSample('agents', '/costs')
    const { hold } = useStore()
    hold(true)
    await minutes(here, 6)
    hold(false)
    await settle(8)
    const [said] = toasts().filter((each) => each.includes('Meanwhile'))
    expect(said).toMatch(/Meanwhile \d requests have come in for you\. Priya Raman has answered: .*88417/)
  })

  test('a task is offered as soon as somebody can take it, not before the first version is live', async () => {
    const { root } = await openSample('agents', '/agents', { show: 'empty' })
    const { state, commit } = useStore()
    const button = () => root.querySelector('[aria-label^="New task"]')
    const created = createAgent(state.value, { name: 'Crew planner', job: 'Plans the crews of the week.', kit: 'none' }, 0)
    commit('state' in created ? created.state : state.value)
    await settle(4)
    expect(state.value.agents.map(({ live }) => live)).toEqual([0])
    expect(button()).toBeNull()
    commit({ ...state.value, agents: state.value.agents.map((agent) => ({ ...agent, live: 1 })) })
    await settle(4)
    expect(button()).not.toBeNull()
  })

  test('a task that is done again has the address it had', async () => {
    const { root } = await openSample('agents', '/costs')
    const { state } = useStore()
    await press(root.querySelector<HTMLElement>('[aria-label^="New task"]'))
    const field = document.querySelector<HTMLTextAreaElement>('dialog[open] [name="task"]')!
    field.value = 'Which sailings are full on Friday?'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(4)
    await press(document.querySelector<HTMLElement>('dialog[open] [data-action="startTask"]'))
    const { id } = state.value.runs.at(-1)!
    await press(all(document, '.ui-toast button').filter((each) => text(each) === 'Undo').at(-1))
    expect(state.value.runs.some((each) => each.id === id)).toBe(false)
    await press(all(document, '.ui-toast button').filter((each) => text(each) === 'Redo').at(-1))
    expect(state.value.runs.at(-1)).toMatchObject({ id, title: 'Which sailings are full on Friday?' })
  })

  test('Undo and Redo wait for the connection, too', async () => {
    const { root, context } = await openSample('agents', '/agents/refunds')
    const { state } = useStore()
    const paused = () => state.value.agents.find(({ id }) => id === 'refunds')!.paused
    await press(root.querySelector<HTMLElement>('.ui-pane-head [data-action="pauseAgent"]'))
    expect(paused()).not.toBeNull()
    ;(context.show as Ref<Showing>).value = 'offline'
    await settle(4)
    await press(all(document, '.ui-toast button').filter((each) => text(each) === 'Undo').at(-1))
    expect(paused()).not.toBeNull()
  })
})
