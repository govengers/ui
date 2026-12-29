// The marks under a message as ReactionBar reads them, and what a press on one does. A mark is one of
// the eight or a word, on both sides.
import type { Reaction as Shown } from '../../../../../ui/ReactionBar/reactions'
import { useAct } from '../act'
import { toggleReaction } from '../commands/write'
import { firstName } from '../derive/text'
import { marks } from '../marks'
import { state } from '../state'
import type { Id, Mark, Message, Reaction } from '../types'

const valueOf = ({ mark }: Reaction): string => (typeof mark === 'string' ? mark : mark.word)
const isMine = ({ by }: Reaction): boolean => by.includes(state.me)

export const shownReactions = (message: Message): Shown[] => (message.reactions ?? []).map((reaction) => ({
  mark: valueOf(reaction), mine: isMine(reaction), names: reaction.by.filter((id) => id !== state.me).map((id) => state.people[id]).filter((person) => person !== undefined).map(firstName),
}))
export const chosenMarks = (message: Message): string[] => (message.reactions ?? []).filter(isMine).map(valueOf)

/** Sets a mark or takes it back: a second press is its undo. */
export function useReact() {
  const { quietly } = useAct()
  return (id: Id, value: string): void => {
    const mark = (marks as readonly string[]).includes(value) ? (value as Mark) : { word: value }
    void quietly(() => toggleReaction({ id, mark }))
  }
}
