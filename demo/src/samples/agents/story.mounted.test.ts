// The guided minute from its first press to its last, with the figures it promises on the way.
import { expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { resolveTarget, type DriveTarget } from '../../../../ui/agent/types'
import { openSample } from '../testing'
import { story as texts } from './messages/story'
import { yourTurn } from './rules/desk'
import { get } from './rules/tables'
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
  expect(says()).toContain('12 of 13')
  await go()
  expect(text(root.querySelector('.verdict'))).toStartWith('Better overall, but 2 cases are newly wrong.')
  expect(page()).toContain('37 of 40')
  await go()
  expect(says()).toBe('Nothing is newly wrong, and it asks 7 times instead of 40. Publish it.')
  expect(page()).toContain('39 of 40')
  await go()
  await go()
  expect(text(root.querySelector('.verdict'))).toStartWith('Version 15 is live.')
  expect(says()).toStartWith('After the next storm it asks you about 1 booking instead of 14.')
  expect(get(state.value, 'agents', 'refunds').live).toBe(15)
  // The test before the repaired one was about a draft that never went live like that.
  expect([...root.querySelectorAll('main table')].map(text).at(-1)).toContain('Draft 15')
  await story!.go()
  expect(story!.done.value).toBe(true)
}, 30_000)

test('whoever goes back while it is tested finds the way to the test where the button stood', async () => {
  const { go } = await openSample('agents', '/agents/refunds')
  const step = guided.steps[6]!
  const press = async (target: DriveTarget): Promise<void> => {
    await new Promise((resolve) => setTimeout(resolve, 2))
    resolveTarget(target)!.click()
    await settle(8)
  }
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
