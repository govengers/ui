// The guided minute to its end, as Go does it: at every step the page says what the specification promises, and the
// last undo leaves the date of the test lab as it was. That it finds its targets is held in ../samples.test.ts.
import { expect, test } from 'bun:test'
import { settle, until } from '../../../../scripts/test/mount'
import { controlOf } from '../../../../ui/agent/control'
import { havingRead, openSample } from '../testing'
import type { Shown, Tables } from './model'
import { story } from './story'

// The views come when they are opened; here compiling them would take longer than the story waits.
await Promise.all([import('./Issues.vue'), import('./Workload.vue'), import('./Cycle.vue'), import('./Timeline.vue')])

const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()

/** Every step done, with the heading of the page while it stands there. */
async function tell(locale: 'en' | 'de' = 'en') {
  document.documentElement.lang = locale
  const page = await openSample<Tables, Shown>('projects', '/', { locale })
  const { story, root, context, engine } = page
  const steps: { text: string; heading: string }[] = []
  await story!.start()
  while (story!.current.value !== undefined) {
    const { number, text, wait } = story!.current.value
    await until(() => !story!.lost.value)
    expect([number, story!.lost.value]).toEqual([number, false])
    // What the step before has changed is on its way to the heading.
    await settle(8)
    steps.push({ text, heading: said(root.querySelector('main h1')) })
    havingRead()
    await story!.go()
    for (let turn = 0; turn < 600 && story!.current.value?.number === number; turn++) {
      if (wait) context.clock.set(context.clock.now() + 1000)
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
  }
  document.documentElement.lang = 'en'
  expect(story!.done.value).toBe(true)
  const { issues, phases } = engine.context.tables
  return { ...page, steps, issue: (id: string) => issues.find((each) => each.id === id)!, phase: (id: string) => phases.find((each) => each.id === id)! }
}

test('every figure of the story is the one on the page, and what was done stands on the others', async () => {
  const { steps, root, go, context, issue, phase } = await tell()
  expect(steps.map(({ heading }) => heading)).toEqual([
    'Four things wait for you', 'Two issues wait for HW-88', 'One issue waits for FW-214', 'Tomasz and Priya have more this week than fits',
    'At this pace 54 of 70 days will be done on Friday', 'Without APP-138, 54 of 67 days will be done on Friday', 'Without APP-138, 54 of 67 days will be done on Friday',
    'Test lab on 8 March: 5 working days to spare', 'Test lab on 8 March: 5 working days short', 'Test lab on 8 March: 5 working days to spare',
  ])
  const sentence = (part: string): string => steps.find(({ text }) => text.includes(part))!.text
  // 70 less 54 are 16, and 67 less 54 are 13.
  expect([sentence('stay open'), sentence('given way')]).toEqual([expect.stringContaining('13 days stay open on Friday instead of 16'), expect.stringContaining('the lab comes too early')])

  expect(['FW-209', 'HW-88', 'FW-214', 'FW-219', 'APP-138'].map(issue).map(({ status, assignee, cycle }) => [status, assignee, cycle])).toEqual([
    ['done', 'leyla', 29], ['done', 'matteo', 29], ['review', 'tomasz', 29], ['todo', 'jonas', 29], ['todo', 'priya', 30],
  ])
  expect(['fw-radio', 'ce-scan', 'ce-lab'].map((id) => phase(id).end)).toEqual(['2027-02-12', '2027-02-26', '2027-03-19'])

  await go('/issues')
  expect(said(root.querySelector('[data-board-column="review"] .ui-board__header'))).toStartWith('In review4/4')
  await go('/workload')
  const load = (person: string): string => said(root.querySelector(`td[data-load-row="${person}"][data-load-period="2027-02-08"] .ui-load__sum`))
  expect([load('tomasz'), load('jonas'), said(root.querySelector('main h1'))]).toEqual(['4 of 4', '4 of 4', 'Leyla is away next week and has 2 days planned'])
  // Another look, the same state.
  context.wear('slate')
  await settle(4)
  expect([load('tomasz'), said(root.querySelector('main h1'))]).toEqual(['4 of 4', 'Leyla is away next week and has 2 days planned'])
}, 30_000)

test('what was put in the wrong place by hand is brought back, and then where the step says', async () => {
  const { story, root, engine, context } = await openSample<Tables, Shown>('projects', '/')
  const issue = (id: string) => engine.context.tables.issues.find((each) => each.id === id)!
  const go = async (): Promise<void> => {
    const { number, wait } = story!.current.value!
    await settle(8)
    havingRead()
    await story!.go()
    for (let turn = 0; turn < 600 && story!.current.value?.number === number; turn++) {
      if (wait) context.clock.set(context.clock.now() + 1000)
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    await settle(8)
  }
  const carry = async (selector: string, ...keys: string[]): Promise<void> => {
    controlOf(root.querySelector<HTMLElement>(selector)!).focus()
    for (const key of [' ', ...keys, ' ']) {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await settle(4)
    }
    await settle(12)
  }
  await story!.start()
  await go()
  await go()
  await carry('[data-board-card="FW-214"]', 'ArrowRight', 'ArrowRight')
  expect([story!.current.value!.number, issue('FW-214').status]).toEqual([3, 'done'])
  await go()
  expect([story!.current.value!.number, issue('FW-214').status]).toEqual([4, 'review'])
  await carry('button[data-load-item="FW-219"]', 'ArrowDown')
  expect(issue('FW-219').assignee).toBe('leyla')
  await go()
  expect([story!.current.value!.number, issue('FW-219').assignee]).toEqual([5, 'jonas'])
}, 30_000)

test('in German it asks for the same, with the same figures', async () => {
  const { steps } = await tell('de')
  const all = steps.map(({ text }) => text).join(' ')
  expect(steps).toHaveLength(10)
  expect(all).toContain('13 Tage offen statt 16')
  expect(all).toMatch(/Strg\sZ|⌘\sZ/)
  expect(steps.at(-2)!.heading).toBe('Test lab am 8. März: 5 Arbeitstage zu wenig')
  expect(all).not.toMatch(/[{}]|\b(?:the|and|move|drag)\b/i)
}, 30_000)

test('while a page still loads, none of what a step waits for is there: the guide does not go past it', () => {
  const waits = story.steps.flatMap(({ until }) => (until && 'selector' in until ? [until.selector] : []))
  expect(waits.length).toBeGreaterThan(4)
  const root = document.createElement('main')
  document.body.append(root)
  for (const page of ['today', 'issues', 'workload', 'cycle', 'timeline']) {
    root.innerHTML = `<div data-page="${page}"><h1></h1><div class="ui-skeleton"></div></div>`
    expect([page, waits.filter((selector) => root.querySelector(selector) !== null)]).toEqual([page, []])
  }
  root.remove()
})
