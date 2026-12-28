// Which lines are on the screen and which one is meant. The address holds all of it, so a link, a
// reload and Back show the same: ?tab=placed&q=eider&line=t15.
import { computed, reactive, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWords } from '../../parts/words'
import { monthOf } from '../../rules/money'
import type { Line } from '../../rules/types'
import { holds } from '../../search'
import { books } from '../../state/books'
import { customerOf, placed, toPlace, waiting } from '../../state/derived'

export const tabs = ['toPlace', 'waiting', 'placed'] as const
export type Tab = (typeof tabs)[number]
const lists = { toPlace, waiting, placed }

export function useLineList() {
  const route = useRoute()
  const router = useRouter()
  const { money, date } = useWords()

  const read = (key: string): string => (typeof route.query[key] === 'string' ? route.query[key] : '')
  const wanted = (): { tab: Tab; q: string; line: string } => ({ tab: tabs.find((tab) => tab === read('tab')) ?? 'toPlace', q: read('q'), line: read('line') })
  const at = reactive(wanted())
  watch(() => route.query, () => { if (route.name === 'bank') Object.assign(at, wanted()) })
  watch(at, () => {
    const query = Object.fromEntries(Object.entries({ ...at, tab: at.tab === 'toPlace' ? '' : at.tab }).filter(([, value]) => value !== ''))
    void router.replace({ query })
  })

  const matches = (line: Line): boolean => (at.q.trim() === '' || holds(at.q, line.party, line.text, money(line.amount), date(line.date), ...namesBehind(line)))
  const shown = computed(() => lists[at.tab].value.filter(matches))
  const groups = computed(() => {
    const all = new Map<string, Line[]>()
    for (const line of shown.value) all.set(monthOf(line.date), [...(all.get(monthOf(line.date)) ?? []), line])
    return [...all].map(([month, lines]) => ({ month, lines }))
  })

  /** The line of the address, or the first one: there is always one to work on. */
  const current = computed(() => shown.value.find((line) => line.id === at.line) ?? shown.value[0])
  // When the line leaves the list, the next one takes its place, or at the end the one before.
  watch(shown, (now, before) => {
    const index = before.findIndex((line) => line.id === at.line)
    if (index < 0 || now.some((line) => line.id === at.line)) return
    const stays = (line: Line): boolean => now.some((other) => other.id === line.id)
    at.line = (before.slice(index + 1).find(stays) ?? before.slice(0, index).reverse().find(stays))?.id ?? ''
  }, { flush: 'sync' })
  function beside(id: string, step: 1 | -1): Line | undefined {
    return shown.value[shown.value.findIndex((line) => line.id === id) + step]
  }
  return { at, shown, groups, current, beside }
}

/** An invoice is also found by its number, and by the customer when somebody else paid. */
function namesBehind({ match }: Line): string[] {
  return match?.kind === 'items' ? match.items.flatMap(({ id }) => [id, books.bills[id]?.no ?? '', customerOf(books.invoices[id]?.customer ?? '')?.name ?? '']) : []
}
