// The guided minute from its first press to its last, with the figures it promises on the way.
import { expect, test } from 'bun:test'
import type { Ref } from 'vue'
import { settle } from '../../../../scripts/test/mount'
import { resolveTarget, type DriveTarget } from '../../../../ui/agent/types'
import type { Showing } from '../sample'
import { openSample } from '../testing'
import { commands } from './commands'
import { story as texts } from './messages/story'
import { yourTurn } from './rules/desk'
import { get } from './rules/tables'
import { opening } from './rules/time'
import { useStore } from './store'
import { figures, sentence, story as guided } from './story'

const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()

test('decide, watch, teach, prove: what stands on the page is what the story says', async () => {
  const { root, story, context } = await openSample('agents')
  const { state } = useStore()
  const page = (): string => text(root.querySelector('main'))
  const says = (): string => story!.current.value!.text
  /** The time goes on, and with it what the agents do. */
  const pass = async (seconds: number): Promise<void> => { context.clock.set(context.clock.now() + seconds * 1000); await settle(8) }
  /** Does what the step asks for and waits for the next one, which may need the time to go on. */
  async function go(): Promise<void> {
    const { number } = story!.current.value!
    const isNext = (): boolean => story!.current.value?.number !== number && story!.current.value?.wait !== true
    // Not awaited: a step that waits lies between, and only the time that goes on here brings its target.
    void story!.go()
    for (let turn = 0; turn < 600 && !isNext(); turn++) {
      if (turn % 20 === 19) await pass(1)
      await new Promise((resolve) => setTimeout(resolve, 5))
    }
  }

  await story!.start()
  expect(says()).toBe('6 things wait for you, the first is due at 10:00. Of its 14 refunds one is odd: Erik Sand travelled after all. Leave it out.')
  expect(page()).toContain('€763.90')
  await go()
  expect(says()).toStartWith('14 became 13')
  expect(text(root.querySelector('.ui-pane-foot button'))).toBe('Pay 13 refunds, €702.60')
  await go()
  expect(yourTurn(state.value)).toBe(5)
  await go()
  expect(says()).toStartWith('Ten seconds to think again')
  await pass(20)
  expect(page()).toMatch(/Paying refunds\s*\d+ of 13/)
  expect(sentence('pays', state.value, 'en')).toMatch(/^[1-9]\d* of 13 are paid/)
  await go()
  expect(text(root.querySelector('[data-run="R-2418"] aside'))).toContain('Approved by Maren Toft')
  await go()
  expect(root.querySelector('[data-page="agents.detail"] [data-tool="pay"]')).not.toBeNull()
  await go()
  expect(says()).toContain('Up to €100.00')
  // What the agent has to find by itself is judged by all it asked about, not by what a person has left of it.
  expect(says()).toContain('14 refunds 13 would have gone out alone, that to Erik Sand as well')
  await go()
  expect(text(root.querySelector('.verdict'))).toStartWith('2 cases are newly wrong, though 37 are right instead of 36.')
  expect(page()).toContain('37 of 40')
  await go()
  expect(says()).toBe('Nothing is newly wrong, and what is still wrong it asks about. It asks 8 times instead of 40. Publish it.')
  expect(page()).toContain('39 of 40')
  await go()
  await go()
  expect(text(root.querySelector('.verdict'))).toStartWith('Version 15 is live.')
  expect(says()).toStartWith('Of this morning\'s 14 refunds it would ask you about 1 now.')
  expect(get(state.value, 'agents', 'refunds').live).toBe(15)
  // The test before the repaired one was about a draft that never went live like that.
  expect([...root.querySelectorAll('main table')].map(text).at(-1)).toContain('Draft 15')
  await story!.go()
  expect(story!.done.value).toBe(true)
}, 30_000)

test('whoever goes back does not take the booking in again that was left out', async () => {
  const { root } = await openSample('agents')
  const [first] = guided.steps
  const target = (): HTMLElement | null => resolveTarget(first!.target)
  expect(text(target())).toBe('Leave out')
  await new Promise((resolve) => setTimeout(resolve, 2))
  target()!.click()
  await settle(8)
  expect(root.querySelector('[data-booking="58213"] [data-action="setRefundLine"]')).not.toBeNull()
  expect(target()).toBeNull()
})

test('the figures stay with this morning\'s request when the next one comes in', async () => {
  const { context } = await openSample('agents')
  const { state } = useStore()
  const said = (): string => sentence('test', state.value, 'en')
  const before = said()
  context.clock.set(context.clock.now() + 8 * 60_000)
  await settle(8)
  expect(state.value.requests.filter(({ body }) => body.kind === 'payments')).toHaveLength(2)
  expect(said()).toBe(before)
})

/** What a step says now. */
const saysAt = (index: number): string => { const { say } = guided.steps[index]!; return typeof say === 'string' ? say : say() }
const press = async (target: DriveTarget): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 2))
  resolveTarget(target)!.click()
  await settle(8)
}

test('No opens a form in the place of the yes: the story presses nothing in it, and nothing of another request', async () => {
  const { root, go } = await openSample('agents', '/?item=A-322')
  const yes = guided.steps[1]!.target
  expect([text(resolveTarget(yes)), saysAt(1)]).toEqual(['Decide on 58213 first', saysAt(0)])
  const { state, commit } = useStore()
  const outcome = commands.setRefundLine(state.value, { request: 'A-322', line: '58213', pay: true }, opening)
  if ('state' in outcome) commit(outcome.state)
  await settle(8)
  expect(text(resolveTarget(yes))).toBe('Pay 14 refunds, €763.90')
  expect(saysAt(1)).toBe('Erik Sand is in it again and would be paid, too. The button says what will happen. Pay all 14, or go back and leave that one out.')
  root.querySelector<HTMLElement>('.ui-pane-foot [data-no]')!.click()
  await settle(8)
  expect(root.querySelector('.ui-pane-foot [data-action="decideRequest"]')).not.toBeNull()
  expect(resolveTarget(yes)).toBeNull()
  await go('/?item=A-317')
  expect(resolveTarget(yes)).toBeNull()
})

test('whoever takes their time reads what is so by then', async () => {
  const { context, root } = await openSample('agents', '/?item=A-322')
  await press(guided.steps[0]!.target)
  await press(guided.steps[1]!.target)
  expect(saysAt(2)).toContain('For ten seconds Undo takes everything back.')
  context.clock.set(context.clock.now() + 45_000)
  await settle(8)
  expect(saysAt(2)).toBe('Its row has left Your turn, and the refunds are going out. Open it.')
  expect(root.querySelector('[data-item="R-2418"]')).not.toBeNull()
})

test('the amount is the visitor\'s: what the story says of this morning follows it', async () => {
  await openSample('agents', '/agents/refunds')
  const { state, commit } = useStore()
  const upTo = (cents: number | null) => { const outcome = commands.setTool(state.value, { agent: 'refunds', tool: 'pay', mode: 'alone', upTo: cents }, opening); if ('state' in outcome) commit(outcome.state) }
  upTo(5000)
  expect(saysAt(6)).toStartWith('Up to €50.00: of this morning\'s 14 refunds 7 would have gone out alone, that to Erik Sand is more and would still be asked about.')
  upTo(null)
  expect(saysAt(6)).toStartWith('Without a limit all 14 of this morning\'s refunds')
})

test('a test that came back with gaps is not called ready to publish', async () => {
  const { context, root } = await openSample('agents', '/agents/refunds')
  const wait = async (): Promise<void> => { context.clock.set(context.clock.now() + 10_000); await settle(8) }
  await press(guided.steps[5]!.target)
  await press(guided.steps[6]!.target)
  await wait()
  ;(context.show as Ref<Showing>).value = 'slow'
  await settle(4)
  // Two of the model's answers never come while it is slow.
  root.querySelector<HTMLElement>('[data-action="addSuggestion"]')!.click()
  await new Promise((resolve) => setTimeout(resolve, 3200))
  await wait()
  expect(useStore().state.value.tests.at(-1)!.state).toBe('done')
  expect(saysAt(10)).toMatch(/^\d of the 40 have no answer\. Test once more/)
  // The ring stands around that button, not around one that nobody should press yet.
  expect(resolveTarget(guided.steps[10]!.target)?.dataset['action']).toBe('runTest')
  ;(context.show as Ref<Showing>).value = 'normal'
  await settle(4)
  await press(guided.steps[10]!.target)
  expect(resolveTarget(guided.steps[10]!.target)).toBeNull()
  expect(saysAt(11)).toBe('The same 40 once more, now with the sentence.')
  await wait()
  expect(saysAt(11)).toEndWith('Publish it.')
  expect(resolveTarget(guided.steps[10]!.target)?.dataset['action']).toBe('publishDraft')
}, 15_000)

test('an amount that lets a wrong refund through is not called repaired', async () => {
  const { context, root } = await openSample('agents', '/agents/refunds')
  const { state, commit } = useStore()
  const wait = async (): Promise<void> => { context.clock.set(context.clock.now() + 10_000); await settle(8) }
  const outcome = commands.setTool(state.value, { agent: 'refunds', tool: 'pay', mode: 'alone', upTo: 20_000 }, opening)
  if ('state' in outcome) commit(outcome.state)
  await settle(8)
  await press(guided.steps[6]!.target)
  await wait()
  expect(saysAt(8)).toBe('More is right than before, and yet 3 cases are newly wrong. One sentence repairs 2 of them: guests who took a later sailing, like Erik Sand.')
  await press(guided.steps[8]!.target)
  await wait()
  expect(saysAt(10)).toBe('"Return ticket, only the way back cancelled" is still newly wrong: €88.80 too much would go out, and nobody would be asked. Go back and set a smaller amount, or publish it and say why.')
  const publish = resolveTarget(guided.steps[10]!.target)!
  expect([publish.dataset['action'], publish.dataset['variant'] === 'primary']).toEqual(['publishDraft', false])
  await press(guided.steps[10]!.target)
  // The reason is asked for there; without it nothing goes live, and the end is not there yet.
  expect(saysAt(12)).toEndWith('Write down why it goes live all the same.')
  await press(guided.steps[12]!.target)
  expect(get(state.value, 'agents', 'refunds').live).toBe(14)
  expect(root.querySelector('.verdict')).not.toBeNull()
  expect(resolveTarget(guided.steps[13]!.target)).toBeNull()
})

test('a bank that refuses, a stop and a no are told as what they are', async () => {
  const { context } = await openSample('agents', '/?item=A-322')
  const { state, commit } = useStore()
  const at = (): number => context.clock.now()
  const does = (outcome: ReturnType<typeof commands.stopRun>): void => { expect('state' in outcome).toBe(true); if ('state' in outcome) commit(outcome.state) }
  const begun = state.value
  does(commands.decideRequest(state.value, { request: 'A-322', answer: 'decline', reason: 'later', text: '' } as never, at()))
  await settle(8)
  expect([saysAt(2), saysAt(3)]).toEqual(['You have said no, so nothing is paid. Its row has gone to Finished. Open it.', 'Nothing is paid. What it may do without asking is a rule, and a rule can be changed.'])
  commit(begun)
  does(commands.setRefundLine(state.value, { request: 'A-322', line: '58213', pay: true }, at()))
  does(commands.decideRequest(state.value, { request: 'A-322', answer: 'approve' } as never, at()))
  const approved = state.value
  context.clock.set(at() + 15_000)
  await settle(8)
  does(commands.stopRun(state.value, { run: 'R-2418' }, at()))
  expect(saysAt(3)).toMatch(/^\d of 14 are paid, the rest waits until you let it go on\.$/)
  commit(approved)
  context.clock.set(at() + 60_000)
  await settle(8)
  expect(saysAt(2)).toBe('Its row is in Your turn again: the bank has refused one of the refunds. Open it.')
  expect(saysAt(3)).toBe('6 of 14 are paid, then the bank refused the one to Erik Sand. The rest waits until you decide, and it can wait.')
  // Its row leads to what the bank says, and the way to the rule stands there, too.
  await press(guided.steps[2]!.target)
  expect(resolveTarget(guided.steps[3]!.target)).not.toBeNull()
  expect(resolveTarget(guided.steps[4]!.target)).not.toBeNull()
  expect(saysAt(4)).toStartWith('That it asked at all is a rule, too.')
})

test('whoever goes back while it is tested finds the way to the test where the button stood', async () => {
  const { go } = await openSample('agents', '/agents/refunds')
  const step = guided.steps[6]!
  const says = (): string => (typeof step.say === 'string' ? step.say : step.say())
  await press({ selector: '[data-tool="pay"] [value="alone"]' })
  expect(says()).toStartWith('Up to €100.00')
  await press(step.target)
  await go('/agents/refunds')
  expect(says()).toBe('The 40 cases are being answered already. Go back to them.')
  expect(text(resolveTarget(step.target))).toBe('See the test')
})

test('both languages say the same, with a figure for every place', () => {
  const named = (words: Record<string, string>): string[][] => Object.values(words).map((each) => [...each.matchAll(/\{(\w+)\}/g)].map((match) => match[1]!).sort())
  expect(Object.keys(texts.de)).toEqual(Object.keys(texts.en))
  expect(named(texts.de)).toEqual(named(texts.en))
  for (const name of named(texts.en).flat()) expect(Object.keys(figures)).toContain(name)
})
