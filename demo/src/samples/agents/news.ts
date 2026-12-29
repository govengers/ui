// What happens by itself is said once: a request that comes, and one a colleague has answered. Who looks
// at it already hears it only; on every other view a toast leads there.
import { ref, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { dismiss, toast, toasts } from '../../../../ui/Toast/toast'
import type { Request } from './model'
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
    for (const request of after.filter((each) => !isPending(each) && waited.has(each.id))) {
      const over = toasts.find((each) => each.key === key(request))
      if (over) dismiss(over.id)
      if (request.decidedBy !== you(state.value)) said.value = t('agents.settled', { name: name(request.decidedBy), title: title(request) })
    }
    // One that a person has just sent from a conversation is no news to them.
    const came = after.filter((request) => isPending(request) && !known.has(request.id) && get(state.value, 'runs', request.run).startedAt !== request.askedAt)
    for (const { id } of after) known.add(id)
    const [fresh] = came
    if (fresh === undefined) return
    // After a rest, or without a connection, several have come, or one that has waited for a while: said together.
    if (came.length > 1 || fresh.askedAt <= now() - 5000) {
      const message = t('agents.meanwhile', { n: came.length, title: title(fresh) }, came.length)
      if (route.name === 'desk') said.value = message
      else toast({ key: 'asks-meanwhile', message, duration: 12_000, action: { label: t(came.length > 1 ? 'agents.toDesk' : 'agents.fleet.run.decide'), run: () => void router.push(linkTo('desk', {}, came.length > 1 ? {} : { item: fresh.id })!) } })
      return
    }
    const run = get(state.value, 'runs', fresh.run)
    const message = t('agents.asks', { agent: name(run.agent), title: title(fresh) })
    if (route.name === 'desk' || route.params['id'] === run.id) said.value = message
    else toast({ key: key(fresh), message, duration: 12_000, action: { label: t('agents.fleet.run.decide'), run: () => void router.push(linkTo('desk', {}, { item: fresh.id })!) } })
  })
  return said
}
