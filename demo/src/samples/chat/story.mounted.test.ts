// The guided minute to its end: every figure it says is the one on the screen at that moment, and what it leaves
// behind is what it promised. That its steps find their targets is held for every sample in ../samples.test.ts.
import { expect, test } from 'bun:test'
import { until } from '../../../../scripts/test/mount'
import { contingencyLeft } from './derive/decisions'
import { messagesAt } from './derive/places'
import { huddle } from './commands/huddle'
import { state } from './state'
import { open, said, withoutWaiting } from './views/hands'

withoutWaiting()
/** A minute of somebody's morning, on a machine that has other things to do as well. */
const slow = 20_000

/** Every step done as Go does it; `at` looks at the page while the step stands there. */
async function tell(locale: 'en' | 'de', at: (sentence: string, root: HTMLElement) => void = () => undefined): Promise<string[]> {
  const { story, sample, context, root } = await open('/', { locale })
  document.documentElement.lang = locale
  const sentences: string[] = []
  await story!.start()
  for (const [index, step] of sample.story!.steps.filter(({ when }) => when?.() ?? true).entries()) {
    await until(() => !story!.lost.value)
    expect([index, story!.current.value?.number, story!.lost.value]).toEqual([index, index + 1, false])
    sentences.push(story!.current.value!.text)
    at(story!.current.value!.text, root)
    // Nobody reads a sentence in no time, and the others go on meanwhile.
    context.clock.set(context.clock.now() + 2000)
    await story!.go()
    for (let turn = 0; turn < 100 && story!.current.value?.number === index + 1; turn++) {
      if (step.wait) context.clock.set(context.clock.now() + 1000)
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
  }
  document.documentElement.lang = 'en'
  return sentences
}

test('it says what stands there, and the morning is settled at its end', async () => {
  const seen: Record<string, string> = {}
  const look = (name: string, selector: string) => (root: HTMLElement): void => { seen[name] = said(root.querySelector(selector)) }
  const sentences = await tell('en', (sentence, root) => {
    if (sentence.startsWith('4 conversations')) look('waiting', '.list h1')(root)
    if (sentence.startsWith('Petra needs')) { look('due', '.question')(root); look('amount', '.question [data-answer="approve"]')(root) }
    if (sentence.startsWith('The channel')) { look('outcome', '[data-message="m7"] .outcome')(root); look('replies', '[data-message="m7"] .thread a')(root) }
  })
  expect(sentences[0]).toStartWith('4 conversations need you.')
  expect(seen['waiting']).toBe('4 conversations need you')
  expect(sentences.find((each) => each.startsWith('Petra'))).toContain('by 10:00')
  expect(seen['due']).toContain('10:00')
  expect(seen['amount']).toBe('Approve 1,840.00 EUR')
  // Petra has answered meanwhile: nine, not the eight of the start.
  expect(sentences.find((each) => each.startsWith('The channel'))).toContain('9 replies')
  // They talk before the file is looked up, and the figure is asked for after it.
  const order = ['It rings', 'Seun is on', 'The huddle came along', 'Matteo and Kofi'].map((begin) => sentences.findIndex((each) => each.startsWith(begin)))
  expect(order).toEqual([...order].sort((one, other) => one - other))
  expect(order[0]).toBeGreaterThan(0)
  expect(seen['replies']).toBe('9 replies')
  expect(seen['outcome']).toContain('Express pane ordered, arrives Wed 14:00')

  expect(contingencyLeft(state, state.messages['r8']!.decision!.project!)).toBe(74_463)
  expect(state.items['m7']?.state).toBe('done')
  expect(messagesAt(state, { conversation: 'drawings', thread: 'p1' }).slice(-2).map(({ from, text }) => [from, text])).toEqual([['ines', '1,050 mm, please.'], ['kofi', '1,050 it is. 7 to 14 are cut by 11:00.']])
  expect(huddle()).toBeUndefined()
}, slow)

test('in German it asks for the same', async () => {
  const sentences = await tell('de')
  expect(sentences[0]).toStartWith('4 Unterhaltungen brauchen dich.')
  expect(sentences.join(' ')).toContain('9 Antworten')
  expect(sentences.filter((each) => /[{}]|\b(?:the|and|open)\b/i.test(each))).toEqual([])
}, slow)
