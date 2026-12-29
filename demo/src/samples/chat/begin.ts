// The start of the application: the rows of a fresh start, the day outside that goes on, and the line
// to the server. The shell calls it once, before any view reads a row.
import { inject, onScopeDispose, watch } from 'vue'
import { useSample } from '../sample'
import type { StoryRun } from '../story'
import { expireDue } from './commands/decide'
import { sendDue, sendWaiting } from './commands/write'
import { holdHuddle } from './commands/huddle'
import { startTheDay } from './day'
import { reset, state } from './state'
import type { Id } from './types'

/** Somebody has begun to write there: nothing may move under their hands. */
const isWriting = (conversation: Id): boolean => Object.keys(state.drafts).some((id) => id === conversation || state.messages[id]?.in === conversation)

export function begin(): void {
  const { show, clock } = useSample()
  const empty = show.value === 'empty'
  reset(empty)
  const story = inject<StoryRun | undefined>('story', undefined)
  const stop = empty ? undefined : startTheDay((conversation) => story?.running.value === true || isWriting(conversation))
  watch(show, (now, before) => {
    if ((now === 'offline') === (before === 'offline')) return
    holdHuddle({ lost: now === 'offline' })
    if (now !== 'offline') sendWaiting()
  })
  let cancel = clock.after(60_000, everyMinute)
  function everyMinute(): void {
    sendDue()
    expireDue()
    cancel = clock.after(60_000, everyMinute)
  }
  onScopeDispose(() => {
    stop?.()
    cancel()
  })
}
