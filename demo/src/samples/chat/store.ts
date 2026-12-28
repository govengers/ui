// What the frame and several views need of the state all the time, worked out once per change. A view
// takes anything else from derive/ with `state` in a computed of its own.
import { computed } from 'vue'
import { useNow } from '../../../../ui/now'
import { mine, messagesByPlace, newsOf } from './derive/places'
import { waitingCount } from './derive/catchup'
import { huddle } from './commands/huddle'
import { state } from './state'
import { momentOf } from './time'
import type { Conversation, Id } from './types'

/** Every message by its place; read it instead of walking all messages again. */
export const places = computed(() => messagesByPlace(state))

/** A line of the list beside every view. */
export interface Line {
  conversation: Conversation
  /** Something new that is not muted: it stands in full weight. */
  unread: boolean
  /** New messages that are meant for you. */
  count: number
  muted: boolean
  draft: boolean
  talking: boolean
}

/** Your conversations as the list shows them: a muted one never gets weight, a message to you still counts. */
export const lines = computed<Line[]>(() => mine(state).map((conversation) => {
  const { messages, addressed } = newsOf(state, conversation.id, places.value)
  const muted = state.rules[state.me]?.levels[conversation.id] === 'none'
  return {
    conversation, count: addressed, muted, unread: !muted && (messages > 0 || addressed > 0),
    draft: Object.keys(state.drafts).some((id) => id === conversation.id || state.messages[id]?.in === conversation.id),
    talking: huddle()?.id === conversation.id,
  }
}))

/** How many conversations need you, per workspace; it follows the clock, because what was put aside comes back. */
export function useWaiting() {
  const now = useNow('minute')
  const count = (workspace: Id): number => waitingCount(state, momentOf(now.value), workspace)
  return { count, here: computed(() => count(state.workspace)) }
}
