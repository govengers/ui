// What happens by itself is said once: a request that comes, and one a colleague has answered. Who looks
// at it already hears it only; on every other view a toast leads there.
import { ref, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { dismiss, toast, toasts } from '../../../../ui/Toast/toast'
import type { Moment, Request } from './model'
import { isPending, wordsOf } from './rules/desk'
import { you } from './rules/runs'
import { get } from './rules/tables'
import { useWords } from './parts/words'
import { linkTo } from './routes'
import { useStore } from './store'

/** The sentence for the live region of the frame. */
export function useNews(): Readonly<Ref<string>> {
  const { t } = useI18n()
  const { state, now } = useStore()
  const { name } = useWords()
  const route = useRoute()
  const router = useRouter()
  const said = ref('')
  const key = ({ id }: Request): string => `asks-${id}`
  /** Everything that has asked so far: an answer that was taken back brings no news. */
  const known = new Set(state.value.requests.map(({ id }) => id))
  const title = (request: Request): string => wordsOf(request, request.title)

  watch(() => state.value.requests, (after, before) => {
    const waited = new Set(before.filter(isPending).map(({ id }) => id))
    const over = after.filter((each) => !isPending(each) && waited.has(each.id))
    for (const request of over) {
      const asked = toasts.find((each) => each.key === key(request))
      if (asked) dismiss(asked.id)
    }
    // Also one that came and was answered while nobody looked.
    const settled = after.filter((each) => !isPending(each) && (waited.has(each.id) || !known.has(each.id)) && each.decidedBy !== you(state.value))
    // One that a person has just sent from a conversation is no news to them.
    const came = after.filter((request) => isPending(request) && !known.has(request.id) && get(state.value, 'runs', request.run).startedAt !== request.askedAt)
    for (const { id } of after) known.add(id)
    const [fresh] = came
    const [answered] = settled
    const byOthers = answered === undefined ? [] : [t('agents.settled', { n: settled.length, name: name(answered.decidedBy), title: title(answered) }, settled.length)]
    const isOld = (at: Moment | null): boolean => at !== null && at <= now() - 5000
    // After a rest, or without a connection, several have come, or one that has waited for a while: said together, with what colleagues have taken off one's hands.
    if (came.length > 1 || (fresh !== undefined && isOld(fresh.askedAt)) || settled.some(({ decidedAt }) => isOld(decidedAt))) {
      const message = [...(fresh === undefined ? [] : [t('agents.meanwhile', { n: came.length, title: title(fresh) }, came.length)]), ...byOthers].join('. ')
      const [label, to] = came.length === 1 ? ['agents.fleet.run.decide', linkTo('desk', {}, { item: fresh!.id })] : fresh === undefined && settled.length === 1 ? ['agents.desk.openRun', linkTo('runs.detail', { id: answered!.run })] : ['agents.toDesk', linkTo('desk')]
      if (route.name === 'desk') said.value = message
      else toast({ key: 'asks-meanwhile', message, duration: 12_000, action: { label: t(label), run: () => void router.push(to!) } })
      return
    }
    if (byOthers.length > 0) said.value = byOthers.join()
    if (fresh === undefined) return
    const run = get(state.value, 'runs', fresh.run)
    const message = t('agents.asks', { agent: name(run.agent), title: title(fresh) })
    if (route.name === 'desk' || route.params['id'] === run.id) said.value = message
    else toast({ key: key(fresh), message, duration: 12_000, action: { label: t('agents.fleet.run.decide'), run: () => void router.push(linkTo('desk', {}, { item: fresh.id })!) } })
  })
  return said
}
