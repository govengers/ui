// The guided minute: decide, watch the agent do it, teach it to do it alone, and prove that it is better before
// it goes live. The sentences are messages/story.ts; every figure in them is worked out from the rows.
import { formatCurrency } from '../../../../ui/format'
import type { Story } from '../sample'
import { story as texts } from './messages/story'
import type { Request, State } from './model'
import { kept } from './rules/fares'
import { yourTurn } from './rules/desk'
import { replayOf } from './rules/replay'
import { get } from './rules/tables'
import { caseCount, compare, setupOf, verdictOf } from './rules/tests'
import { clock } from './rules/words'
import { useStore } from './store'

const german = (): boolean => document.documentElement.lang.startsWith('de')
const euro = (cents: number): string => formatCurrency(cents / 100, german() ? 'de' : 'en-GB', 'EUR')

const asked = (state: State): Request => get(state, 'requests', 'A-322')
const lines = (state: State) => { const { body } = asked(state); return body.kind === 'payments' ? body.lines : [] }
const rule = (state: State) => setupOf(get(state, 'agents', 'refunds')).tools.find((tool) => tool.id === 'pay')!
/** This request once more: another one may have come in meanwhile. */
const replay = (state: State) => replayOf(state, 'refunds', setupOf(get(state, 'agents', 'refunds')), 'A-322')
const past = (state: State) => rule(state).asked!
const verdict = (state: State) => { const test = state.tests.at(-1); return test && verdictOf(compare(state, test)) }

/** Its draft is being tested, or has been. */
const isTested = (state: State): boolean => (get(state, 'agents', 'refunds').draft?.tested ?? null) !== null

/** What stands in braces, as it is when the sentence is read. */
export const figures: Record<string, (state: State) => string | number | undefined> = {
  waiting: yourTurn,
  due: (state) => clock(asked(state).due!),
  refunds: (state) => lines(state).length,
  kept: (state) => kept(lines(state)).length,
  guest: (state) => lines(state).find((line) => line.doubt !== null)?.guest,
  paid: (state) => { const { body } = asked(state); return body.kind === 'payments' ? body.paid : 0 },
  yes: (state) => past(state).approved,
  changed: (state) => past(state).changed,
  no: (state) => past(state).declined,
  upTo: (state) => euro(rule(state).upTo ?? 0),
  alone: (state) => replay(state)?.alone.length,
  next: (state) => replay(state)?.asks.length,
  cases: (state) => caseCount(state, 'refund-cases'),
  worse: (state) => verdict(state)?.worse,
  missed: (state) => verdict(state)?.missed,
  asks: (state) => verdict(state)?.asked,
}
type Sentence = Exclude<keyof typeof texts.en, 'goal'>
export const sentence = (key: Sentence, state: State, language: 'en' | 'de'): string => texts[language][key].replace(/\{(\w+)\}/g, (_, name: string) => String(figures[name]!(state) ?? ''))

/** In the visitor's language, and read anew while it stands there: the bubble counts along. */
const say = (key: Sentence | ((state: State) => Sentence)) => (): string => {
  const state = useStore().state.value
  return sentence(typeof key === 'string' ? key : key(state), state, german() ? 'de' : 'en')
}
const run = '[data-run="R-2418"]'
/** How far the refunds are: held back for ten seconds, on their way, out, and the guests told. */
function howFar(state: State): 'waits' | 'pays' | 'writes' | 'paid' {
  const { body } = asked(state)
  if (body.kind !== 'payments' || body.paid === 0) return 'waits'
  if (body.paid < kept(body.lines).length) return 'pays'
  return get(state, 'runs', 'R-2418').state === 'done' ? 'paid' : 'writes'
}

/** What the rule would have done this morning, as it stands: the amount in it is the visitor's. */
function inHindsight(state: State): 'toTest' | 'testAny' | 'test' | 'testAsks' {
  if (isTested(state)) return 'toTest'
  if (rule(state).upTo === null) return 'testAny'
  return replay(state)?.alone.some((line) => line.doubt !== null) ? 'test' : 'testAsks'
}

/** What stands on the button about the one that travelled: left out, taken in again, or not decided yet. */
function toPay(state: State): 'pay' | 'payAll' | 'leaveOut' {
  const choice = lines(state).find((line) => line.doubt !== null)?.choice
  return choice === 'leave' ? 'pay' : choice === 'pay' ? 'payAll' : 'leaveOut'
}

// A test takes some seconds: the story waits for what its answer brings.
const repair = { selector: '[data-action="addSuggestion"]' }
// Only where it is the next step: with cases that are newly wrong, or without an answer, the test is that.
const publish = { selector: '[data-page="tests.detail"] .ui-page-header [data-action="publishDraft"][data-variant="primary"]' }

export const story: Story = {
  get goal() { return texts[german() ? 'de' : 'en'].goal },
  steps: [
    // The button alone: the tick that stands there afterwards would take the booking in again.
    { target: { selector: '[data-booking="58213"] button[data-action="setRefundLine"]' }, say: say('leaveOut'), path: '/?item=A-322' },
    // Of this request, and the first answer, which is the yes: No opens a form in the same place. Before the odd one is decided about, the button leads to it.
    { target: { selector: '[data-request="A-322"] ~ .ui-pane-foot .bar > .buttons > :first-child' }, say: say(toPay) },
    { target: { selector: '[data-item="R-2418"] .ui-item__press' }, say: say((state) => (howFar(state) === 'waits' ? 'row' : 'rowOn')) },
    { target: { selector: `${run} header` }, say: say(howFar), look: true },
    { target: { selector: `${run} [data-link="rule"]` }, say: say('rule') },
    { target: { selector: '[data-tool="pay"] label:has([value="alone"])' }, say: say('alone') },
    // Whoever looks back while it is tested finds the way there in the place of the button.
    { target: { selector: '.draft :is([data-action="runTest"], [data-link="test"])' }, say: say(inHindsight) },
    { target: repair, say: say('testing'), wait: true },
    { target: repair, say: say('repair') },
    { target: publish, say: say((state) => (state.tests.at(-1)?.state !== 'running' && (verdict(state)?.missed ?? 0) > 0 ? 'missed' : 'again')), wait: true },
    { target: publish, say: say('publish') },
    { target: { selector: 'dialog[open] [data-action="publishDraft"]' }, say: say('confirm') },
    { target: { selector: '.verdict' }, say: say('end'), look: true },
  ],
}
