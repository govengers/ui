// A notice on the screen for what comes in while one is elsewhere in the application, as the settings under
// Notifications say. What stands on the screen already, or in the list of Catch up beside it, tells by itself.
// What comes outside the hours is held and told when they begin, in one notice. A message of one's own that did not get there is told at any hour.
import { inject, nextTick, onScopeDispose, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { usePhone } from '../../../../ui/media'
import { useNow } from '../../../../ui/now'
import { toast } from '../../../../ui/Toast/toast'
import type { StoryRun } from '../story'
import { onArrival, type Arrival } from './commands/receive'
import { rulesOf } from './commands/settings'
import { inHours, isPaused, tellOf } from './derive/notify'
import { addresses, isNew, placeId, placeOf, readUntil } from './derive/places'
import { addressOf } from './places'
import { state } from './state'
import type { Id, Message } from './types'
import { useWords } from './words'

/** Long enough to read it and to get there. */
const stays = 8000
/** Two lines: a short message is read here and needs no way there. */
const beginningOf = (text: string): string => (text.length <= 110 ? text : `${text.slice(0, text.lastIndexOf(' ', 108))} …`)

export function useNotices(): void {
  const { t, locale } = useI18n()
  const route = useRoute()
  const router = useRouter()
  const words = useWords()
  const phone = usePhone()
  const minute = useNow('minute')
  const story = inject<StoryRun | undefined>('story', undefined)

  /** Outside the hours, in the order it came. */
  const held = new Map<Id, Arrival>()

  /** Whether it tells you, and when. An answer to a question of yours is meant for you, whatever it says. */
  function whenOf(message: Message, what: Arrival): 'now' | 'held' | undefined {
    const rules = rulesOf()
    if (what === 'refused') return 'now'
    if (isPaused(rules, new Date())) return undefined
    if (what === 'said') { const told = tellOf(state, message, rules); return told && (told.until === undefined ? 'now' : 'held') }
    if (message.from !== state.me) return undefined
    if (rules.through.includes(message.decision!.of)) return 'now'
    if ((rules.levels[message.in] ?? rules.about) === 'none') return undefined
    return inHours(words.now(), rules) ? 'now' : 'held'
  }
  /** The list of what waits is on the screen, and this is in it: an open conversation covers it on a phone, and it has those of one workspace. */
  const listed = (message: Message): boolean => route.name === 'catchUp' && route.query['tab'] === undefined && !(phone.value && route.query['open'] !== undefined) && state.conversations[message.in]?.workspace === state.workspace && addresses(state, message)
  /** It can be read where it stands: not in a pane that another one covers. */
  const seen = (id: Id): boolean => [...document.querySelectorAll(`[data-message="${id}"]`)].some((element) => element.closest('[inert]') === null)

  async function notice(id: Id, what: Arrival): Promise<void> {
    const message = state.messages[id]
    if (message === undefined || story?.running.value === true) return
    const when = whenOf(message, what)
    if (when === 'held') held.set(id, what)
    if (when === 'now') await show(message, what)
  }
  async function show(message: Message, what: Arrival): Promise<void> {
    if (what === 'said' && listed(message)) return
    await nextTick()
    if (seen(message.id)) return
    const place = placeOf(message)
    const direct = state.conversations[message.in]?.kind === 'direct'
    const who = what === 'answered' ? message.decision!.of : message.from
    toast({
      key: `notice ${placeId(place)}`, duration: stays,
      ...(what === 'refused' && { variant: 'danger' as const }),
      message: what === 'refused' ? t('chat.notifications.notice.refused', { place: words.where(message.in) }) : direct ? words.who(who) : t(`chat.notifications.notice.${what}`, { name: words.who(who), place: words.where(message.in) }),
      detail: what === 'answered' ? message.decision!.title : beginningOf(words.line(message)),
      action: { label: t('chat.notifications.notice.show'), run: () => void router.push(addressOf(place, message.id)) },
    })
  }

  /** The hours have begun: what was held and nobody has read since is told, several of them in one notice. */
  function release(): void {
    if (held.size === 0 || isPaused(rulesOf(), new Date()) || !inHours(words.now(), rulesOf())) return
    const waited = [...held].flatMap(([id, what]) => {
      const message = state.messages[id]
      if (message === undefined || whenOf(message, what) === undefined) return []
      return what === 'answered' || isNew(state, message, readUntil(state, placeId(placeOf(message)))) ? [{ message, what }] : []
    })
    held.clear()
    const [first, ...more] = waited
    if (first === undefined) return
    if (more.length === 0) return void show(first.message, first.what)
    if (waited.every(({ message }) => listed(message))) return
    const last = waited.at(-1)!.message
    toast({
      key: 'notice held', duration: stays, message: t('chat.notifications.notice.held', waited.length),
      detail: new Intl.ListFormat(locale.value, { type: 'conjunction' }).format([...new Set(waited.map(({ message }) => words.where(message.in)))]),
      action: { label: t('chat.notifications.notice.show'), run: () => void router.push(waited.some(({ message }) => addresses(state, message)) ? { name: 'catchUp' } : addressOf(placeOf(last), last.id)) },
    })
  }
  watch([minute, rulesOf], release)
  onScopeDispose(onArrival((id, what) => void notice(id, what)))
}
