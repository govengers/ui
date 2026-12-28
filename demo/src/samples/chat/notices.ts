// A notice on the screen for what comes in while one is elsewhere in the application, as the settings under
// Notifications say. What stands on the screen already, or in the list of Catch up beside it, tells by itself.
import { inject, nextTick, onScopeDispose } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { toast } from '../../../../ui/Toast/toast'
import type { StoryRun } from '../story'
import { onArrival, type Arrival } from './commands/receive'
import { rulesOf } from './commands/settings'
import { inHours, isPaused, tellOf } from './derive/notify'
import { addresses, placeId, placeOf } from './derive/places'
import { addressOf } from './places'
import { state } from './state'
import type { Id, Message } from './types'
import { useWords } from './words'

/** Long enough to read it and to get there. */
const stays = 8000
/** Two lines: a short message is read here and needs no way there. */
const beginningOf = (text: string): string => (text.length <= 110 ? text : `${text.slice(0, text.lastIndexOf(' ', 108))} …`)

export function useNotices(): void {
  const { t } = useI18n()
  const route = useRoute()
  const router = useRouter()
  const words = useWords()
  const story = inject<StoryRun | undefined>('story', undefined)

  /** An answer to a question of yours is meant for you, whatever it says. */
  function tells(message: Message, what: Arrival): boolean {
    const rules = rulesOf()
    if (isPaused(rules, new Date())) return false
    if (what === 'said') { const told = tellOf(state, message, rules); return told !== undefined && told.until === undefined }
    return message.from === state.me && (rules.levels[message.in] ?? rules.about) !== 'none' && inHours(words.now(), rules)
  }
  async function notice(id: Id, what: Arrival): Promise<void> {
    const message = state.messages[id]
    if (message === undefined || story?.running.value === true || !tells(message, what)) return
    if (route.name === 'catchUp' && what === 'said' && addresses(state, message)) return
    await nextTick()
    if (document.querySelector(`[data-message="${id}"]`) !== null) return
    const place = placeOf(message)
    const direct = state.conversations[message.in]?.kind === 'direct'
    const who = what === 'answered' ? message.decision!.of : message.from
    toast({
      key: `notice ${placeId(place)}`, duration: stays,
      message: direct ? words.who(who) : t(`chat.notifications.notice.${what}`, { name: words.who(who), place: words.where(message.in) }),
      detail: what === 'answered' ? message.decision!.title : beginningOf(words.line(message)),
      action: { label: t('chat.notifications.notice.show'), run: () => void router.push(addressOf(place, id)) },
    })
  }
  onScopeDispose(onArrival((id, what) => void notice(id, what)))
}
