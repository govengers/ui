// The guided minute: decide, watch the agent do it, teach it to do it alone, and prove that it is better before
// it goes live. The sentences are messages/story.ts; every figure in them is worked out from the rows.
import { formatCurrency } from '../../../../ui/format'
import type { Story } from '../sample'
import { story as texts } from './messages/story'
import type { Request, State, Test } from './model'
import { kept } from './rules/fares'
import { isPending, yourTurn } from './rules/desk'
import { replayOf } from './rules/replay'
import { find, get } from './rules/tables'
import { caseCount, compare, overpaidIn, setupOf, suggestionFor, testsOn, verdictOf } from './rules/tests'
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
const lastTest = (state: State): Test | undefined => testsOn(state, 'refund-cases').at(-1)
const compared = (state: State) => { const test = lastTest(state); return test === undefined ? [] : compare(state, test) }
const verdict = (state: State) => (lastTest(state) === undefined ? undefined : verdictOf(compared(state)))
const repaired = (state: State): number => { const test = lastTest(state); return test === undefined ? 0 : suggestionFor(test, compared(state))?.cases.length ?? 0 }
/** The bank has refused one of them, and nobody has decided about it yet. */
const refused = (state: State) => state.requests.filter(isPending).flatMap(({ run, body }) => (run === 'R-2418' && body.kind === 'question' && body.stopped ? [body.stopped.line] : [])).at(0)

/** Its draft is being tested, or has been. */
const isTested = (state: State): boolean => (find(state, 'agents', 'refunds')?.draft?.tested ?? null) !== null

/** What stands in braces, as it is when the sentence is read. */
export const figures: Record<string, (state: State) => string | number | undefined> = {
  waiting: yourTurn,
  due: (state) => clock(asked(state).due!),
  refunds: (state) => lines(state).length,
  kept: (state) => kept(lines(state)).length,
  guest: (state) => lines(state).find((line) => line.doubt !== null)?.guest,
  refused: (state) => lines(state).find((line) => line.id === refused(state))?.guest,
  paid: (state) => { const { body } = asked(state); return body.kind === 'payments' ? body.paid : 0 },
  yes: (state) => past(state).approved,
  changed: (state) => past(state).changed,
  no: (state) => past(state).declined,
  upTo: (state) => euro(rule(state).upTo ?? 0),
  alone: (state) => replay(state)?.alone.length,
  next: (state) => replay(state)?.asks.length,
  cases: (state) => caseCount(state, 'refund-cases'),
  worse: (state) => verdict(state)?.worse,
  repaired,
  title: (state) => overpaidIn(compared(state)).cases[0]?.title,
  over: (state) => euro(overpaidIn(compared(state)).cents),
  missed: (state) => { const { of = 0, tested = 0 } = verdict(state) ?? {}; return of - tested },
  asks: (state) => verdict(state)?.asked,
}
type Sentence = Exclude<keyof typeof texts.en, 'goal'>
export const sentence = (key: Sentence, state: State, language: 'en' | 'de'): string => texts[language][key].replace(/\{(\w+)\}/g, (_, name: string) => String(figures[name]!(state) ?? ''))

/** In the visitor's language, and read anew while it stands there: the bubble counts along. */
const say = (key: Sentence | ((state: State) => Sentence)) => (): string => {
  const state = useStore().state.value
  return sentence(typeof key === 'string' ? key : key(state), state, german() ? 'de' : 'en')
}
/** The run, or what the bank has refused in it: not the request it began with. */
const run = '[data-run="R-2418"]:not([data-request="A-322"])'
/** How far the refunds are: held back for ten seconds, on their way, out, and the guests told. Or not: somebody said no, or holds the rest, or the bank has refused one. */
function howFar(state: State): 'no' | 'stuck' | 'held' | 'waits' | 'pays' | 'writes' | 'paid' {
  const { body, state: said } = asked(state)
  if (said === 'declined') return 'no'
  if (refused(state) !== undefined) return 'stuck'
  if (get(state, 'runs', 'R-2418').state === 'stopped') return 'held'
  if (body.kind !== 'payments' || body.paid === 0) return 'waits'
  if (body.paid < kept(body.lines).length) return 'pays'
  return get(state, 'runs', 'R-2418').state === 'done' ? 'paid' : 'writes'
}

const rows: Partial<Record<ReturnType<typeof howFar>, Sentence>> = { waits: 'row', stuck: 'rowStuck', no: 'rowNo' }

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

/** What the last test says is to be done. The amount is the visitor's, so are the pauses, and the model may be slow: it is not always the same. */
function proved(state: State): 'testing' | 'again' | 'changed' | 'missed' | 'repair' | 'repairSome' | 'stillWorse' | 'publish' {
  const [test, said] = [lastTest(state), verdict(state)]
  if (test === undefined || said === undefined) return 'testing'
  if (test.state === 'running') return test.habit === 'looks' ? 'again' : 'testing'
  if (get(state, 'agents', 'refunds').draft?.tested !== test.id) return 'changed'
  if (repaired(state) > 0) return said.worse > repaired(state) ? 'repairSome' : 'repair'
  if (said.tested < said.of) return 'missed'
  if (said.fresh + said.out > 0) return 'changed'
  return said.worse > 0 ? 'stillWorse' : 'publish'
}
/** The button of that: the page says which one it is, and while a test runs it is none. */
const next = { selector: '[data-next="repair"] [data-action="addSuggestion"], [data-next="test"] .ui-page-header [data-action="runTest"], [data-next="publish"] .ui-page-header [data-action="publishDraft"]' }
const confirm = { selector: 'dialog[open] [data-action="publishDraft"]' }

export const story: Story = {
  get goal() { return texts[german() ? 'de' : 'en'].goal },
  steps: [
    // The button alone: the tick that stands there afterwards would take the booking in again.
    { target: { selector: '[data-booking="58213"] button[data-action="setRefundLine"]' }, say: say('leaveOut'), path: '/?item=A-322' },
    // Of this request, and the first answer, which is the yes: No opens a form in the same place. Before the odd one is decided about, the button leads to it.
    { target: { selector: '[data-request="A-322"] ~ .ui-pane-foot .bar > .buttons > :first-child' }, say: say(toPay) },
    { target: { selector: '[data-of="R-2418"]:not([data-item="A-322"]) .ui-item__press' }, say: say((state) => rows[howFar(state)] ?? 'rowOn') },
    { target: { selector: `${run} header` }, say: say(howFar), look: true },
    { target: { selector: `${run} [data-link="rule"]` }, say: say((state) => (howFar(state) === 'stuck' ? 'ruleStuck' : 'rule')) },
    { target: { selector: '[data-tool="pay"] label:has([value="alone"])' }, say: say('alone') },
    // Whoever looks back while it is tested finds the way there in the place of the button.
    { target: { selector: '.draft :is([data-action="runTest"], [data-link="test"])' }, say: say(inHindsight) },
    // A test takes some seconds: the story waits for what its answer brings, and does that. Twice, for the repair is tested, too.
    { target: next, say: say(proved), wait: true },
    { target: next, say: say(proved) },
    { target: { selector: `${next.selector}, ${confirm.selector}` }, say: say(proved), wait: true },
    { target: next, say: say(proved), until: confirm },
    // Whoever had to test once more comes to it from here.
    { target: confirm, say: say(proved), wait: true },
    { target: confirm, say: say((state) => (proved(state) === 'stillWorse' ? 'confirmWhy' : 'confirm')) },
    { target: { selector: '.verdict[data-published]' }, say: say('end'), look: true },
  ],
}
