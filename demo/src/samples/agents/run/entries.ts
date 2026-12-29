// What stands in the activity of a run: its steps, and what people did about it, in one order.
import type { ActivityEntry } from '../../../../../ui/blocks/Activity/activity'
import { startedIt, toldIt } from '../commands/run'
import type { OutputLine } from '../data/outputs'
import type { ReviewFile, Run, State, Step } from '../model'
import { changeOf } from '../rules/lines'
import { linkTo } from '../routes'
import { isWorking, nameOf } from '../rules/runs'
import { outputOf } from '../rules/outputs'
import { changesIn } from '../rules/texts'
import { stepsOf } from '../rules/trace'
import { goingOn } from '../rules/words'

/** An entry with what is behind it, where that is more than a sentence: all lines a tool gave back, or the lines it changed. */
export interface RunEntry extends ActivityEntry { output?: OutputLine[] | undefined; files?: readonly ReviewFile[] }
interface Texts {
  told: string
  /** The last of the tests that are running: "pays with a card: passed". */
  line(line: OutputLine): string
  of(done: number, of: number): string
  /** What came of its tests, or of its changes. How long a step took and what it cost is the matter of the trace. */
  tests(passed: number, failed: number): string
  lines(added: number, removed: number): string
  /** Names what is behind an entry when the tool was not asked anything. */
  whole: string
  changed: string
  /** Instead of a turning mark, when there has been no news since then. */
  lastSeen: string | undefined
}

/** How it came out, in two or three words. */
function outcomeOf(output: readonly OutputLine[], files: readonly ReviewFile[], texts: Texts): string | undefined {
  const count = (result: OutputLine['result']): number => output.filter((line) => line.result === result).length
  const [passed, failed] = [count('passed'), count('failed')]
  if (passed + failed > 0) return texts.tests(passed, failed)
  const changes = files.map(changeOf)
  return changes.length === 0 ? undefined : texts.lines(changes.reduce((sum, { added }) => sum + added, 0), changes.reduce((sum, { removed }) => sum + removed, 0))
}

function entryOf(state: State, run: Run, step: Step, texts: Texts): RunEntry {
  const base = { id: step.id, at: new Date(step.at).toISOString() }
  if (step.kind === 'message') return { ...base, by: nameOf(state, step.by), what: texts.told, text: step.doing }
  const output = outputOf(state, run, step)
  const files = changesIn(step)
  const behind = files.length > 0 ? texts.changed : output?.length ? step.asked || texts.whole : undefined
  const entry: RunEntry = { ...base, output, files, ...(behind === undefined ? {} : { detail: { label: behind } }) }
  if (step.state === 'running') {
    // Stopped in the middle, by itself or with the whole fleet, or no news of it: then nothing turns.
    const goesOn = isWorking(run) && state.fleet[0]!.paused === null
    const seen = goesOn ? texts.lastSeen : undefined
    // How far it was is what one wants to know before it goes on.
    const count = (isWorking(run) || run.state === 'stopped') && run.progress ? texts.of(run.progress.done, run.progress.of) : undefined
    const newest = output?.at(-1)
    return {
      // Its time counts from here: how long it stood still is not how long it takes.
      ...entry, at: new Date(step.at + (step.rested ?? 0)).toISOString(), what: step.doing, running: goesOn && seen === undefined, text: newest ? texts.line(newest) : step.back || undefined, result: [count, seen].filter(Boolean).join(', ') || undefined,
      ...(goesOn && seen === undefined ? {} : { icon: goesOn ? 'wifi-off' : 'circle-stop' }),
    }
  }
  // Where all have passed their number says it, and the sentence would say it again.
  const passed = output?.some(({ result }) => result === 'passed') && step.state === 'done'
  // The number of those that failed is beside it: here it says which.
  const said = step.back.replace(/^\d+ of \d+ failed: /, '')
  return { ...entry, what: step.done, text: passed ? undefined : said || undefined, result: outcomeOf(output ?? [], files, texts), ...(step.state === 'failed' ? { tone: 'danger', icon: 'circle-exclamation-point' } : {}) }
}

/** What a person did, without the name of the run one reads; another run that is named there is a way to it. */
function didOf(text: string, own: string): Pick<RunEntry, 'what' | 'object'> {
  if (text.startsWith(startedIt(own))) return { what: 'started it' }
  const [other] = /R-\d+/.exec(text) ?? []
  return other === undefined || other === own ? { what: goingOn(text) } : { what: goingOn(text).replace(other, '{object}'), object: { label: other, to: linkTo('runs.detail', { id: other }) } }
}

export function entriesOf(state: State, run: Run, texts: Texts): RunEntry[] {
  const steps = stepsOf(state, run).map((step) => entryOf(state, run, step, texts))
  // A message is a step once it is read; until then it stands in the box, with a way to take it back.
  const people = state.entries.filter((entry) => entry.run === run.id && !entry.text.startsWith(toldIt)).map((entry): RunEntry => ({ id: entry.id, at: new Date(entry.at).toISOString(), by: nameOf(state, entry.by), ...didOf(entry.text, run.id) }))
  // Whoever starts a run does so before its first step, in the same second.
  return [...people.filter(({ at }) => Date.parse(at) <= run.startedAt), ...steps, ...people.filter(({ at }) => Date.parse(at) > run.startedAt)]
}
