// Which lines are on the screen and which one is meant, from the address: ?tab=reconciled&q=eider&line=t15.
// And what a row says about its line: when, who, what it belongs to, how much.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { heirOf, type ItemGroup, type ListItem } from '../../../../../../ui/ItemList/items'
import type { Room } from '../../../../../../ui/Panes/panes'
import { paneOf, useAddress } from '../../parts/address'
import { useWords } from '../../parts/words'
import { monthOf } from '../../rules/money'
import type { Line, Person } from '../../rules/types'
import { holds } from '../../search'
import { books } from '../../state/books'
import { customerOf, isWaiting, notesOn, overdrawn, reconciled, settles, toReconcile, waiting } from '../../state/derived'
import { doubtOf, proposalOf } from '../../state/reason'

export const tabs = ['toReconcile', 'waiting', 'reconciled'] as const
export type Tab = (typeof tabs)[number]
const lists = { toReconcile, waiting, reconciled }

/** `act`: what its button does, for a line that waits for the visitor. What is certain is confirmed from the list; `check` opens the line, for a proposal somebody has to look at. `look`: that, or there is none. */
export interface Row extends ListItem { line: Line; act?: 'confirm' | 'check' | 'choose'; look: boolean }

export function useLineList(room: () => Room | undefined) {
  const { t } = useI18n()
  const { money, date, monthYear, person, time, say } = useWords()
  const opens = { key: 'line', room } as const
  const at = useAddress('bank', { tab: 'toReconcile', q: '', line: '' }, opens)
  const tab = computed((): Tab => tabs.find((each) => each === at.tab) ?? 'toReconcile')

  /** The proposal, or who was asked; for a proposal that no longer fits, why. */
  function rowOf(line: Line): Row {
    const asked = isWaiting(line) ? notesOn('lines', line.id).at(-1) : undefined
    const fits = settles(line)
    const { match } = line
    const doubt = fits ? doubtOf(line) : undefined
    const over = line.reconciled ? undefined : overdrawn(line)
    const text = asked ? t('accounting.bank.asking.waiting', { person: person(asked.to!), time: time(asked.at) })
      : over ? say('accounting.refused', over)
        : doubt ? say('accounting.bank.doubt', { key: doubt.key, named: { ...doubt.named, ...(doubt.key === 'answer' ? { person: person(String(doubt.named?.['person']) as Person).split(' ')[0]! } : {}), what: say('accounting.bank.proposal', proposalOf(line)) } })
          : say('accounting.bank.proposal', proposalOf(line))
    return { id: line.id, line, title: line.party, end: money(line.amount), text, look: (!match || !fits || doubt !== undefined) && !line.reconciled && !asked, ...(line.reconciled || asked ? {} : { act: !fits ? 'choose' as const : doubt ? 'check' as const : 'confirm' as const }) }
  }

  /** A link to a line that is reconciled by now leads to it among the others, and not to another one. Who waits for an answer comes back to the first list by itself. */
  watch(() => at.line, (id) => { if (books.lines[id]?.reconciled) at.tab = 'reconciled' }, { immediate: true })
  const matches = (line: Line): boolean => (at.q.trim() === '' || holds(at.q, line.party, line.text, money(line.amount), date(line.date), ...namesBehind(line)))
  const shown = computed(() => lists[tab.value].value.filter(matches))
  const groups = computed((): ItemGroup<Row>[] => [...new Set(shown.value.map((line) => monthOf(line.date)))]
    .map((month) => ({ id: month, label: monthYear(month), items: shown.value.filter((line) => monthOf(line.date) === month).map(rowOf) })))

  /** The line of the address, or the first one: beside the list there is always one to work on. */
  const current = computed(() => shown.value.find((line) => line.id === at.line) ?? shown.value[0])
  const idsOf = (all: readonly ItemGroup<Row>[]): Set<string> => new Set(all.flatMap(({ items }) => items.map(({ id }) => id)))
  // The open line leaves the list: the next one takes its place.
  watch(groups, (now, before) => {
    const here = idsOf(now)
    if (!here.has(at.line) && idsOf(before).has(at.line)) at.line = heirOf(at.line, before, (id) => here.has(id)) ?? ''
  }, { flush: 'sync' })
  // Taken back, a line is up again: that is what one wants to see then. An answer comes back by itself, with a word more than there was when the line left, and takes nobody away from the line they are on.
  const wordsOn = (id: string): number => notesOn('lines', id).length
  const left = new Map<string, number>()
  watch(toReconcile, (now, before) => {
    for (const { id } of before) if (!now.some((line) => line.id === id)) left.set(id, wordsOn(id))
    const back = now.filter(({ id }) => { const had = left.get(id); left.delete(id); return had !== undefined && wordsOn(id) <= had })
    if (back[0] && tab.value === 'toReconcile' && room() !== 'narrow') at.line = back[0].id
  })
  // Nor from the first one, which is open without having been chosen: it stays when another one comes back before it.
  watch(toReconcile, (now, before) => {
    if (at.line !== '' || tab.value !== 'toReconcile' || room() === 'narrow') return
    const first = before.find(matches)?.id
    if (now.find(matches)?.id !== first && now.some(({ id }) => id === first)) at.line = first!
  }, { flush: 'sync' })

  return { at, tab, shown, groups, current, pane: paneOf(at, opens, () => current.value?.id) }
}

/** An invoice is also found by its number, and by the customer when somebody else paid. */
function namesBehind({ match }: Line): string[] {
  return match?.kind === 'items' ? match.items.flatMap(({ id }) => [id, books.bills[id]?.no ?? '', customerOf(books.invoices[id]?.customer ?? '')?.name ?? '']) : []
}
