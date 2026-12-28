// What stands in the activity of a run: its steps, and what people did about it, in one order.
import type { ActivityEntry } from '../../../../../ui/blocks/Activity/activity'
import { startedIt, toldIt } from '../commands/run'
import type { OutputLine } from '../data/outputs'
import type { Run, State, Step } from '../model'
import { isWorking, nameOf } from '../rules/runs'
import { outputOf } from '../rules/outputs'
import { stepsOf } from '../rules/trace'
import { goingOn } from '../rules/words'

/** An entry with the step it stands for. What the tool was asked opens all of its answer, where that is more than a sentence. */
export interface RunEntry extends ActivityEntry { step?: Step; output?: OutputLine[] | undefined }
interface Texts {
  told: string
  /** The last of the tests that are running: "pays with a card: passed". */
  line(line: OutputLine): string
  of(done: number, of: number): string
  took(seconds: number): string
  /** Instead of a turning mark, when there has been no news since then. */
  lastSeen: string | undefined
}

export function entriesOf(state: State, run: Run, texts: Texts): RunEntry[] {
  const steps = stepsOf(state, run).map((step): RunEntry => {
    const at = new Date(step.at).toISOString()
    if (step.kind === 'message') return { id: step.id, at, by: nameOf(state, step.by), what: texts.told, text: step.doing }
    const goesOn = step.state === 'running' && isWorking(run)
    const running = goesOn && texts.lastSeen === undefined
    const output = outputOf(state, run, step)
    // While tests run the newest one is the news, not what the tool said at last.
    const text = step.state === 'running' && output?.length ? texts.line(output.at(-1)!) : step.back
    const count = goesOn && run.progress ? texts.of(run.progress.done, run.progress.of) : undefined
    const result = goesOn && texts.lastSeen ? [count, texts.lastSeen].filter(Boolean).join(', ') : count ?? (step.seconds !== null && step.seconds >= 1 ? texts.took(step.seconds) : undefined)
    return {
      id: step.id, at, running, step, output, what: step.state === 'running' ? step.doing : step.done, result,
      ...(text ? { text } : {}), ...(output?.length ? { detail: { label: step.asked } } : {}),
      ...(step.state === 'running' && !running ? { icon: goesOn ? 'wifi-off' as const : 'circle-stop' as const } : {}),
      ...(step.state === 'failed' ? { tone: 'danger' as const, icon: 'circle-exclamation-point' as const } : {}),
    }
  })
  // A message is a step once it is read; until then it stands in the box, with a way to take it back.
  const people = state.entries.filter((entry) => entry.run === run.id && !entry.text.startsWith(toldIt)).map((entry): RunEntry => ({ id: entry.id, at: new Date(entry.at).toISOString(), by: nameOf(state, entry.by), what: entry.text.startsWith(startedIt(run.id)) ? 'started it' : goingOn(entry.text) }))
  // Whoever starts a run does so before its first step, in the same second.
  return [...people.filter(({ at }) => Date.parse(at) <= run.startedAt), ...steps, ...people.filter(({ at }) => Date.parse(at) > run.startedAt)]
}
