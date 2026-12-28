// What stands in the activity of a run: its steps, and what people did about it, in one order.
import type { ActivityEntry } from '../../../../../ui/blocks/Activity/activity'
import { toldIt } from '../commands/run'
import type { Run, State } from '../model'
import { isWorking, nameOf } from '../rules/runs'
import { stepsOf } from '../rules/trace'

/** An entry with what the tool was asked: the call itself, before what came back. */
export interface RunEntry extends ActivityEntry { asked?: string }
interface Texts { told: string; of(done: number, of: number): string }
/** After a name the sentence goes on: "Maren Toft approved 13 refunds". */
const goingOn = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1)

export function entriesOf(state: State, run: Run, texts: Texts): RunEntry[] {
  const steps = stepsOf(state, run).map((step): RunEntry => {
    const at = new Date(step.at).toISOString()
    if (step.kind === 'message') return { id: step.id, at, by: nameOf(state, step.by), what: texts.told, text: step.doing }
    const running = step.state === 'running' && isWorking(run)
    return {
      id: step.id, at, running, what: step.state === 'running' ? step.doing : step.done,
      ...(step.back || step.asked ? { text: step.back || step.asked } : {}), ...(step.asked && step.back ? { asked: step.asked } : {}),
      ...(running && run.progress ? { result: texts.of(run.progress.done, run.progress.of) } : {}),
      ...(step.state === 'running' && !running ? { icon: 'circle-stop' as const } : {}),
      ...(step.state === 'failed' ? { tone: 'danger' as const, icon: 'circle-exclamation-point' as const } : {}),
    }
  })
  // A message is a step once it is read; until then it stands in the box, with a way to take it back.
  const people = state.entries.filter((entry) => entry.run === run.id && !entry.text.startsWith(toldIt)).map((entry): RunEntry => ({ id: entry.id, at: new Date(entry.at).toISOString(), by: nameOf(state, entry.by), what: goingOn(entry.text) }))
  return [...steps, ...people]
}
