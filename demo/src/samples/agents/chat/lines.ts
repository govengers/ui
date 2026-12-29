// The messages of the state as the pieces of the collection read them: a row of MessageList, an answer of
// AgentAnswer with its steps and sources. A row stays the same object until something in it has changed.
import { computed, type ComputedRef } from 'vue'
import type { CitationSource } from '../../../../../ui/Citation/citations'
import type { ChatMessage } from '../../../../../ui/blocks/AgentDock/dock'
import type { AgentStep } from '../../../../../ui/blocks/AgentDock/steps'
import type { ListMessage } from '../../../../../ui/blocks/MessageList/rows'
import type { Message, Moment, State } from '../model'
import { doingOf, passageOf, placeOf, pausedSince, shownOf, stateOf, type Turn } from '../rules/chat'
import { get } from '../rules/tables'

export interface Line extends ListMessage {
  message: Message
  /** What has become of it, also when its run was stopped somewhere else. */
  now: Message['state']
  /** Since when it stands still because the fleet rests. */
  pausedSince: Moment | undefined
  tries: Message[]
  newest: boolean
}
const iso = (at: number): string => new Date(at).toISOString()
export const isUnderWay = ({ now }: Pick<Line, 'now'>): boolean => now === 'thinking' || now === 'writing'

/**
 * Over which answers a name stands: where another one begins to answer than before, also over the first with `both`.
 * A second agent changes nothing above its own answer.
 */
export function namedIn(lines: readonly Pick<Line, 'id' | 'from'>[], me: string, both: boolean): Set<string> {
  const answers = lines.filter(({ from }) => from !== me)
  return new Set(answers.filter(({ from }, at) => (at === 0 ? both : from !== answers[at - 1]!.from)).map(({ id }) => id))
}

export function useLines(path: () => Turn[], state: () => State): ComputedRef<Line[]> {
  const kept = new Map<string, Line>()
  return computed(() => path().map(({ message, tries }, at, all) => {
    const [now, rests, newest] = [stateOf(state(), message), pausedSince(state(), message), at === all.length - 1]
    const before = kept.get(message.id)
    if (before !== undefined && before.message === message && before.now === now && before.pausedSince === rests && before.newest === newest && before.tries.length === tries.length) return before
    const line: Line = { id: message.id, from: message.from, at: iso(message.at), text: shownOf(message), message, now, pausedSince: rests, tries, newest }
    if (isUnderWay(line)) line.streaming = true
    kept.set(message.id, line)
    return line
  }))
}

export const answerOf = (line: Line): ChatMessage => ({
  id: line.id, role: 'agent', text: line.text, createdAt: line.at, streaming: isUnderWay(line),
  ...(line.message.ended === null && line.pausedSince === undefined ? {} : { endedAt: iso(line.message.ended ?? line.pausedSince!) }),
  ...(line.now === 'broken' ? { error: line.message.breaks ?? '' } : {}),
})
export const stepsOf = ({ message, now, pausedSince: rests }: Line): AgentStep[] => message.steps.map((label, at) => ({
  id: String(at), label, doing: doingOf(label), status: at < message.step ? 'done' : at === message.step && now === 'thinking' && rests === undefined ? 'running' : 'waiting',
}))
/** What it stands on; one that was stopped only names what it had come to. */
export const sourcesOf = (state: State, { message: { cites }, now, text }: Line): CitationSource[] => cites.filter(({ n }) => now !== 'stopped' || text.includes(`[${n}]`)).map((cite) => {
  const source = get(state, 'sources', cite.source)
  return { title: source.name, place: placeOf(source, cite), quote: passageOf(source, cite.quote) }
})
