import { describe, expect, test } from 'bun:test'
import { selectorOf, type DrivePlan, type DriveTarget } from '../agent/types'
import type { Refusal } from '../agent/refusal'
import { createDriver, needsPause, pace, strokes, type Clicked, type DriveEffects } from './cursor'

/** What the pages bound: createCustomer mutating, filter not; anything else is unbound. */
const declared: Record<string, { mutating?: boolean } | undefined> = { createCustomer: { mutating: true }, filter: { mutating: false } }

const plain: Clicked = { action: undefined, submits: false, own: false }

/**
 * Effects over a fake screen of selectors; every call is logged, sleeps resolve at once. `facts`
 * says what an element is when its selector does not (a selector or a field on a button).
 */
function screen(present: string[], answer: 'go' | 'target' = 'go', facts: Record<string, Partial<Clicked>> = {}, more: Partial<DriveEffects<string>> = {}, told?: Refusal) {
  const log: string[] = []
  let release: (() => void) | undefined
  const effects: DriveEffects<string> = {
    // selectorOf may name several selectors (`[name=x], [data-field=x]`); the screen answers the first present one.
    query: target => selectorOf(target).split(', ').find(selector => present.includes(selector)) ?? null,
    inspect: element => ({ ...plain, action: /^\[data-action="(.*)"\]$/.exec(element)?.[1], ...facts[element] }),
    sleep: () => Promise.resolve(),
    blocked: () => undefined,
    point: async (element, step) => { log.push(`point ${element} ${step.kind}`) },
    searching: () => undefined,
    click: async element => { log.push(`click ${element}`); return undefined },
    spelled: () => true,
    spell: (element, text) => log.push(`spell ${element} ${text}`),
    strike: async (element, { keys }) => { log.push(`strike ${element} ${keys.join(' ')}`); return undefined },
    fill: async (element, value) => { log.push(`fill ${element} ${value}`); return undefined },
    navigate: async path => { log.push(`navigate ${path}`) },
    pause: (element, { say }) => {
      log.push(`pause ${element} ${say}`)
      return answer === 'go' ? Promise.resolve('go') : new Promise(resolve => { release = () => resolve(async () => told) })
    },
    mark: element => now => now === element,
    bound: action => declared[action],
    ...more,
  }
  return { effects, log, release: () => release?.() }
}

const plan: DrivePlan = {
  goal: 'create Globex',
  steps: [
    { kind: 'navigate', path: '/customers' },
    { kind: 'fill', target: { field: 'q' }, value: 'Go' },
    { kind: 'click', target: { action: 'filter' } },
    { kind: 'click', target: { action: 'createCustomer' }, say: 'Press Go to create it' },
  ],
}

describe('drive engine', () => {
  test('runs every step and pauses on the mutating click (D27)', async () => {
    const { effects, log } = screen(['[name="q"]', '[data-action="filter"]', '[data-action="createCustomer"]'])
    const steps: number[] = []
    expect(await createDriver(effects, { onStep: index => steps.push(index) }).run(plan)).toEqual({ kind: 'done' })
    expect(steps).toEqual([0, 1, 2, 3])
    expect(log).toEqual([
      'navigate /customers',
      'point [name="q"] fill',
      'spell [name="q"] G',
      'fill [name="q"] Go',
      'point [data-action="filter"] click',
      'click [data-action="filter"]',
      'point [data-action="createCustomer"] click',
      'pause [data-action="createCustomer"] Press Go to create it',
      'click [data-action="createCustomer"]',
    ])
  })

  test('what a step says stands long enough to be read, and before the click it explains', async () => {
    const said = 'Not yet, so this opens a new one'
    const { effects, log } = screen(['[name="q"]', '[data-action="filter"]'])
    const timed: DriveEffects<string> = { ...effects, sleep: async (ms) => { log.push(`sleep ${ms}`) } }
    await createDriver(timed).run({ goal: 'x', steps: [
      { kind: 'fill', target: { field: 'q' }, value: 'Go', say: said },
      { kind: 'click', target: { action: 'filter' }, say: said },
      { kind: 'click', target: { action: 'filter' } },
    ] })
    expect(log.filter((line) => !line.startsWith('point') && !line.startsWith('spell'))).toEqual([
      `sleep ${pace.char}`, 'fill [name="q"] Go', `sleep ${said.length * pace.said - 2 * pace.char}`,
      `sleep ${said.length * pace.said}`, 'click [data-action="filter"]',
      `sleep ${pace.click}`, 'click [data-action="filter"]',
    ])
  })

  test('keys wait for a yes, whatever they are pressed on; done by hand nothing is pressed any more', async () => {
    const steps: DrivePlan = { goal: 'move it', steps: [{ kind: 'keys', target: { selector: '#card' }, keys: ['Space', 'ArrowRight', 'Space'], until: { selector: '#there' }, say: 'Move it' }] }
    const agreed = screen(['#card'])
    expect(await createDriver(agreed.effects, { unattended: ['moveIssue'] }).run(steps)).toEqual({ kind: 'done' })
    expect(agreed.log).toEqual(['point #card keys', 'pause #card Move it', 'strike #card Space ArrowRight Space'])
    const own = screen(['#card'], 'target')
    const outcome = createDriver(own.effects).run(steps)
    await new Promise(resolve => setTimeout(resolve))
    own.release()
    expect(await outcome).toEqual({ kind: 'done' })
    expect(own.log).toEqual(['point #card keys', 'pause #card Move it'])
  })

  test('an unattended action is clicked without a pause', async () => {
    const { effects, log } = screen(['[name="q"]', '[data-action="filter"]', '[data-action="createCustomer"]'])
    await createDriver(effects, { unattended: ['createCustomer'] }).run(plan)
    expect(log.some(line => line.startsWith('pause'))).toBe(false)
    expect(log.at(-1)).toBe('click [data-action="createCustomer"]')
  })

  test('a click by the user during the pause is not repeated', async () => {
    const { effects, log, release } = screen(['[data-action="createCustomer"]'], 'target')
    const running = createDriver(effects).run({ goal: 'x', steps: [plan.steps[3]!] })
    await new Promise(resolve => setTimeout(resolve, 0))
    release()
    expect(await running).toEqual({ kind: 'done' })
    expect(log.filter(line => line.startsWith('click'))).toEqual([])
  })

  test('a click by the user counts as done only when the page took it', async () => {
    const told: Refusal = { why: 'invalid', name: 'Create customer', hint: 'The name is taken.' }
    const { effects, release } = screen(['[data-action="createCustomer"]'], 'target', {}, {}, told)
    const running = createDriver(effects).run({ goal: 'x', steps: [plan.steps[3]!] })
    await new Promise(resolve => setTimeout(resolve, 0))
    release()
    expect(await running).toEqual({ kind: 'error', step: 0, failure: told })
  })

  test('stopped while the pointer still dips: the press asks once more and is told no', async () => {
    let dipped = (): void => {}
    const pressed: string[] = []
    const { effects } = screen([at], 'go', {}, { click: async (element, live) => { await new Promise<void>(resolve => { dipped = resolve }); if (live()) pressed.push(element); return undefined } })
    const driver = createDriver(effects)
    const running = driver.run(save)
    await new Promise(resolve => setTimeout(resolve, 0))
    driver.stop()
    dipped()
    expect(await running).toEqual({ kind: 'stopped', step: 0 })
    expect(pressed).toEqual([])
  })

  test('another record stands there by the time of the yes: nothing is pressed; the same one drawn anew is', async () => {
    const steps: DrivePlan['steps'] = [{ kind: 'click', target: { action: 'deleteCustomer' }, say: 'Delete Hartwig?' }]
    let now = 'row 1'
    const moving = { query: () => now, inspect: () => ({ ...plain, action: 'deleteCustomer' }), pause: async () => { now = 'row 2'; return 'go' as const } }
    const other = screen([], 'go', {}, moving)
    expect(await createDriver(other.effects).run({ goal: 'x', steps })).toEqual({ kind: 'error', step: 0, failure: { why: 'moved', name: '[data-action="deleteCustomer"]' } })
    expect(other.log.filter(line => line.startsWith('click'))).toEqual([])
    now = 'row 1'
    const anew = screen([], 'go', {}, { ...moving, mark: () => () => true })
    expect(await createDriver(anew.effects).run({ goal: 'x', steps })).toEqual({ kind: 'done' })
    expect(anew.log).toContain('click row 2')
  })

  test('stop ends the plan between steps and inside a pause', async () => {
    const { effects, log } = screen(['[data-action="createCustomer"]', '[data-action="filter"]'], 'target')
    const driver = createDriver(effects)
    const running = driver.run({ goal: 'x', steps: [plan.steps[3]!, plan.steps[2]!] })
    await new Promise(resolve => setTimeout(resolve, 0))
    driver.stop()
    expect(await running).toEqual({ kind: 'stopped', step: 0 })
    expect(log).toEqual(['point [data-action="createCustomer"] click', 'pause [data-action="createCustomer"] Press Go to create it'])
  })

  const save: DrivePlan = { goal: 'x', steps: [{ kind: 'click', target: { action: 'filter' } }] }
  const at = '[data-action="filter"]'

  test('a step that did nothing is not done: the refusal of a press or a value ends the plan', async () => {
    const refusal: Refusal = { why: 'option', name: 'Country', value: 'Switzerland' }
    const refused = screen([at, '[name="country"]'], 'go', {}, { fill: async () => refusal, click: async () => ({ why: 'invalid', name: 'Name', hint: 'Fill this in.' }) })
    expect(await createDriver(refused.effects).run({ goal: 'x', steps: [{ kind: 'fill', target: { field: 'country' }, value: 'Switzerland' }] })).toEqual({ kind: 'error', step: 0, failure: refusal })
    expect(await createDriver(refused.effects).run(save)).toEqual({ kind: 'error', step: 0, failure: { why: 'invalid', name: 'Name', hint: 'Fill this in.' } })
  })

  test('a disabled button is waited for and then named; a field nobody can type into is named at once', async () => {
    let asked = 0
    const soon = screen([at], 'go', {}, { blocked: () => (++asked < 4 ? { why: 'disabled', name: 'Save' } : undefined) })
    expect(await createDriver(soon.effects).run(save)).toEqual({ kind: 'done' })
    expect(asked).toBe(4)
    const never = screen([at], 'go', {}, { blocked: () => ({ why: 'disabled', name: 'Save' }) })
    expect(await createDriver(never.effects).run(save)).toEqual({ kind: 'error', step: 0, failure: { why: 'disabled', name: 'Save' } })
    asked = 0
    const locked = screen(['[name="q"]'], 'go', {}, { blocked: () => { asked += 1; return { why: 'readOnly', name: 'Total' } } })
    expect(await createDriver(locked.effects).run({ goal: 'x', steps: [plan.steps[1]!] })).toMatchObject({ failure: { why: 'readOnly' } })
    expect(asked).toBe(1)
  })

  test('wait: goes on when what it waits for is there, longer than a click would look', async () => {
    let polls = 0
    const late = screen([], 'go', {}, { query: () => (++polls > 60 ? 'row' : null) })
    expect(await createDriver(late.effects).run({ goal: 'x', steps: [{ kind: 'wait', target: { selector: '#row' } }] })).toEqual({ kind: 'done' })
    expect(late.log).toEqual(['point row wait'])
  })

  test('a long text is written in as many strokes as fit into two seconds, whole at the end', () => {
    expect(strokes('Go')).toEqual(['G', 'Go'])
    expect(strokes('')).toEqual([])
    const long = 'Bitte liefern Sie an das Tor im Hof. '.repeat(20)
    expect(strokes(long).length * pace.char).toBeLessThanOrEqual(pace.text)
    expect(strokes(long).at(-1)).toBe(long)
  })

  test('a missing target fails the plan after the retry window', async () => {
    const { effects } = screen([])
    let polls = 0
    const counting: DriveEffects<string> = { ...effects, sleep: () => { polls += 1; return Promise.resolve() } }
    expect(await createDriver(counting, { retry: 2000 }).run({ goal: 'x', steps: [plan.steps[2]!] }))
      .toEqual({ kind: 'error', step: 0, failure: { why: 'missing', name: '[data-action="filter"]' } })
    expect(polls).toBe(20)
  })

  test('resume runs from the given step', async () => {
    const { effects, log } = screen(['[data-action="filter"]'])
    expect(await createDriver(effects).run(plan, 2)).toEqual({ kind: 'error', step: 3, failure: { why: 'missing', name: '[data-action="createCustomer"]' } })
    expect(log).toEqual(['point [data-action="filter"] click', 'click [data-action="filter"]'])
  })

  test('resume opens again what the person closed: the click that opened it, or the page it was on', async () => {
    const steps: DrivePlan['steps'] = [
      { kind: 'navigate', path: '/customers' },
      { kind: 'click', target: { action: 'filter' } },
      { kind: 'fill', target: { field: 'q' }, value: '' },
    ]
    const present = [at]
    const closed = screen(present, 'go', {}, { click: async () => { present.push('[name="q"]'); return undefined } })
    expect(await createDriver(closed.effects).run({ goal: 'x', steps }, 2)).toEqual({ kind: 'done' })
    expect(closed.log[0]).toBe(`point ${at} click`)
    const away: string[] = []
    const elsewhere = screen(away, 'go', {}, { navigate: async () => { away.push(at, '[name="q"]') } })
    const from: number[] = []
    expect(await createDriver(elsewhere.effects, { onStep: index => from.push(index) }).run({ goal: 'x', steps }, 2)).toEqual({ kind: 'done' })
    expect(from).toEqual([0, 1, 2])
  })

  test('D52: only an action declared not mutating or an unattended one runs without a pause', () => {
    const bound = (action: string) => ({ ...declared, sort: {} } as typeof declared)[action]
    const on = (action: string): Clicked => ({ ...plain, action })
    expect(needsPause(on('createCustomer'), bound)).toBe(true)
    expect(needsPause(on('unknownAction'), bound)).toBe(true)
    expect(needsPause(on('filter'), bound)).toBe(false)
    expect(needsPause(on('sort'), bound)).toBe(true) // bound, and says nothing about it
    expect(needsPause(on('createCustomer'), bound, ['createCustomer'])).toBe(false)
    expect(needsPause(on('unknownAction'), bound, ['unknownAction'])).toBe(false)
    expect(needsPause({ ...on('filter'), submits: true }, bound)).toBe(false) // a declared search form
    expect(needsPause({ ...plain, submits: true }, bound, ['createCustomer'])).toBe(true)
    expect(needsPause(plain, bound)).toBe(false)
  })

  test('D108: the element decides the pause, however the plan names it', async () => {
    const click = (target: DriveTarget): DrivePlan => ({ goal: 'x', steps: [{ kind: 'click', target, say: 'sure?' }] })
    const paused = async (target: DriveTarget, element: string, facts: Partial<Clicked>) => {
      const { effects, log } = screen([element], 'go', { [element]: facts })
      expect(await createDriver(effects).run(click(target))).toEqual({ kind: 'done' })
      expect(log.at(-1)).toBe(`click ${element}`)
      return log.includes(`pause ${element} sure?`)
    }
    expect(await paused({ selector: '.row button' }, '.row button', { action: 'createCustomer' })).toBe(true)
    expect(await paused({ selector: '.row button' }, '.row button', { action: 'filter' })).toBe(false)
    expect(await paused({ field: 'save' }, '[name="save"]', { submits: true })).toBe(true)
    expect(await paused({ selector: '.tab' }, '.tab', {})).toBe(false)
  })

  test('D108: a plan cannot click or fill the agent\'s own controls, only point at them', async () => {
    const { effects, log } = screen(['.approve'], 'go', { '.approve': { own: true } })
    const target: DriveTarget = { selector: '.approve' }
    const refused = { kind: 'error', step: 0, failure: { why: 'own', name: '.approve' } } as const
    expect(await createDriver(effects).run({ goal: 'x', steps: [{ kind: 'click', target }] })).toEqual(refused)
    expect(await createDriver(effects).run({ goal: 'x', steps: [{ kind: 'fill', target, value: 'yes' }] })).toEqual(refused)
    expect(log).toEqual([])
    expect(await createDriver(effects).run({ goal: 'x', steps: [{ kind: 'spotlight', target, say: 'here' }] })).toEqual({ kind: 'done' })
  })
})
