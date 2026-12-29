// The talk that runs, as the bar, its pane and the Button of a conversation need it: who is in it, who
// speaks, where it leads back to, and what one does with it.
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import { useConfirm } from '../../../../ui/Dialog/confirm'
import { useNow } from '../../../../ui/now'
import { toast } from '../../../../ui/Toast/toast'
import { useAct } from './act'
import { huddle, leaveHuddle, muteHuddle, startHuddle } from './commands/huddle'
import { speakerIn } from './derive/talks'
import { addressOf } from './places'
import { state } from './state'
import { dateOf, momentOf } from './time'
import type { Huddle, Id, Moment } from './types'
import { useWords } from './words'

/** A talk that is over says so for a moment, wherever its bar stands. */
const ended = shallowRef<{ talk: Huddle; at: Moment }>()
let timer: ReturnType<typeof setTimeout> | undefined
function goes(talk: Huddle | undefined): void {
  clearTimeout(timer)
  ended.value = talk?.state === 'running' ? { talk, at: talk.lostAt ?? momentOf(Date.now()) } : undefined
  if (ended.value !== undefined) timer = setTimeout(() => { ended.value = undefined }, 2500)
}

/** The bar has its place at the foot of the column, and over the page where there is none. While the pane of the talk is open it is there. */
export const inColumn = ref(true)

/** So many bars stand at the foot of a conversation that covers the frame of a phone. Where both have room it covers nothing and has none. */
export const atFoot = ref(0)

/** The conversation whose Button to call stands on the screen: the shortcut does the same as it, and nothing where there is none. */
export const callable = shallowRef<{ readonly id: Id }>()

export function useTalking() {
  const { t } = useI18n()
  const router = useRouter()
  const route = useRoute()
  const words = useWords()
  const confirm = useConfirm()
  const { ask, quietly } = useAct()

  const talk = computed(huddle)
  const runs = computed(() => talk.value?.state === 'running' && talk.value.lostAt === undefined)
  const second = useNow('second', runs)
  const speaker = computed(() => (talk.value?.startedAt === undefined ? undefined : speakerIn(talk.value, state.me, Math.floor((second.value.getTime() - dateOf(talk.value.startedAt).getTime()) / 1000))))

  const inChannel = ({ id }: Pick<Huddle, 'id'>): boolean => state.conversations[id]?.kind === 'channel'
  /** "Seun Adeyi", "#harbour-museum". */
  const nameOf = ({ id }: Pick<Huddle, 'id'>): string => words.where(id)
  const titleOf = (one: Huddle): string => t(one.state === 'calling' ? 'chat.huddle.calling' : one.state === 'unanswered' ? 'chat.huddle.unanswered' : inChannel(one) ? 'chat.huddle.titleRoom' : 'chat.huddle.title', { name: nameOf(one) })
  /** Its pane is open: beside its own conversation, not beside another one with an old address. */
  const beside = computed(() => route.query['side'] === 'huddle' && talk.value !== undefined && route.params['id'] === talk.value.id)
  /** And has the bar at its foot. */
  const opened = computed(() => beside.value && talk.value?.state !== 'unanswered')
  /** The conversation with the talk beside it. */
  const placeOf = (id: Id): RouteLocationRaw => {
    const at = addressOf({ conversation: id }) as { path: string }
    return { path: at.path, query: { side: 'huddle' } }
  }
  /** Back to it, or to the conversation it was in. */
  const show = (id: Id): void => void router.push(talk.value?.id === id ? placeOf(id) : addressOf({ conversation: id }))

  /** Calls, or shows the talk that runs here already. Out of another one only when the person says so. */
  async function start(id: Id): Promise<void> {
    const running = talk.value
    if (running !== undefined && running.state !== 'unanswered') {
      if (running.id === id) return show(id)
      const leaves = await confirm({ title: t('chat.huddle.change', { name: nameOf(running) }), text: t('chat.huddle.changeText'), action: t('chat.huddle.changeAction', { name: words.where(id) }), call: 'startHuddle', run: () => ask(() => startHuddle({ conversation: id, instead: true })) })
      if (!leaves) return
      goes(undefined)
    } else {
      goes(undefined)
      await quietly(() => startHuddle({ conversation: id }))
    }
    if (huddle()?.id === id) await router.push(placeOf(id))
  }
  const leave = (): Promise<void> => { const last = talk.value; return quietly(() => { leaveHuddle(); goes(last) }) }
  const muted = computed({ get: () => talk.value?.muted ?? false, set: (now) => void quietly(() => muteHuddle({ muted: now })) })
  /** A call that nobody took is over when its pane is not open. While one looked at something else it is said once, with the way to try again. */
  function followMissed(): void {
    watch(() => [talk.value?.state, beside.value] as const, ([now, open], [before]) => {
      const call = talk.value
      if (call === undefined || now !== 'unanswered' || open) return
      void quietly(leaveHuddle)
      if (before !== 'unanswered') toast({ message: titleOf(call), action: { label: t('chat.huddle.again'), run: () => void start(call.id) } })
    })
  }
  return { talk, ended, followMissed, runs, opened, speaker, nameOf, titleOf, inChannel, show, start, leave, muted }
}
export type Talking = ReturnType<typeof useTalking>
