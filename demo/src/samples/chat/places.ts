// The address of a conversation, a thread or one message in it: the same from the list, the search and
// a link in a text.
import type { RouteLocationRaw } from 'vue-router'
import { state } from './state'
import type { Id, Place } from './types'

/** `/c/harbour-museum/t/m7?m=r3` */
export function addressOf({ conversation, thread }: Place, message?: Id): RouteLocationRaw {
  const direct = state.conversations[conversation]?.kind === 'direct'
  return {
    path: `/${direct ? 'd' : 'c'}/${conversation}${thread === undefined ? '' : `/t/${thread}`}`,
    ...(message === undefined || message === thread ? {} : { query: { m: message } }),
  }
}
