// The desk where documents are checked: which one is open, what the list says about each, and what the
// visitor has typed so far. The open one stands in the address: /bills?id=b11.
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { heirOf, type ItemGroup, type ListItem } from '../../../../../../ui/ItemList/items'
import type { Room } from '../../../../../../ui/Panes/panes'
import { filledIn, type BillChange } from '../../commands/bills'
import { paneOf, useAddress } from '../../parts/address'
import { useWords } from '../../parts/words'
import { monthOf } from '../../rules/money'
import { atReset } from '../../state/books'
import { bankingDay, daysLate, notesOn } from '../../state/derived'
import { documentOf, grossOf, lookAt, returnedBills, senderOf, waitingDocuments, type Document } from '../../state/documents'

export interface Row extends ListItem { document: Document; look: string }

/** Jonas had it and it is back with what he found out. */
const isAnswered = (id: string): boolean => notesOn('bills', id).at(-1)?.from === 'jonas'

/** What somebody typed and has not approved yet, by document: going on to the next one loses nothing. */
export const typed = reactive<Record<string, BillChange>>({})
/** The question for Jonas, as far as it is written, by bill. */
export const questions = reactive<Record<string, string>>({})
atReset(() => { for (const kept of [typed, questions]) for (const id of Object.keys(kept)) delete kept[id] })

export function useDesk(room: () => Room | undefined) {
  const { t } = useI18n()
  const { money, due, shortDate, monthYear, say } = useWords()
  const opens = { key: 'id', room } as const
  const at = useAddress('bills', { id: '' }, opens)

  /** "Thursday", and further away "17.12.". */
  const when = (day: string): string => (daysLate(day) > -7 ? due(day) : shortDate(day))
  /** With what somebody has put right and not approved yet: the list says what the form says. A field that is just empty says nothing yet. */
  const asTyped = (document: Document): Document => {
    const change = typed[document.id] ?? {}
    return { ...document, row: { ...document.row, ...Object.fromEntries(Object.entries(document.kind === 'bill' ? filledIn(document.row, change) : change).filter(([, value]) => value !== '')) } } as Document
  }
  function rowOf(read: Document): Row {
    const document = asTyped(read)
    const { id, row } = document
    const look = document.kind === 'bill' ? lookAt(document.row) : undefined
    const late = document.kind === 'bill' && daysLate(document.row.due) > 0
    const heard = document.kind === 'bill' && isAnswered(id)
    return {
      id, document, title: senderOf(document), end: money(grossOf(document)), text: heard ? t('accounting.bills.list.answered') : row.text, look: look && !heard ? say('accounting.bills.look.short', look) : '',
      note: document.kind === 'receipt' ? t('accounting.bills.list.receipt') : late ? due(document.row.due) : t(`accounting.bills.list.${document.row.via === 'debit' ? 'debitOn' : 'dueOn'}`, { day: when(document.row.via === 'debit' ? bankingDay(document.row.due) : document.row.due) }),
      ...(late ? { tone: 'danger' as const } : {}),
    }
  }
  /** By month: a month is what is filed. Another date counts once it is approved, here as in the head over the list and in the return. Those that Jonas has come last. */
  const groups = computed((): ItemGroup<Row>[] => {
    const month = ({ row }: Document): string => monthOf(row.date)
    const months = [...new Set(waitingDocuments.value.map(month))].sort()
    return [
      ...months.map((each) => ({ id: each, label: monthYear(each), items: waitingDocuments.value.filter((document) => month(document) === each).map(rowOf) })),
      { id: 'returned', label: t('accounting.bills.list.returned'), items: returnedBills.value.map(rowOf) },
    ]
  })
  const here = computed(() => new Set(groups.value.flatMap(({ items }) => items.map(({ id }) => id))))

  /** Those that wait for the visitor; `here` holds what Jonas has, too. */
  const waits = computed(() => new Set(waitingDocuments.value.map(({ id }) => id)))

  /** The one that is being dealt with stays until the next one is up, so that nothing flashes between them. */
  const leaving = ref<string>()
  /** An address with a document nobody knows any more: that is said, and no other one is put in its place to be approved. */
  const lost = ref(false)
  watch(() => at.id, (id) => { lost.value = id !== '' && documentOf(id) === undefined }, { immediate: true, flush: 'sync' })
  const current = computed((): Document | undefined => {
    if (lost.value) return undefined
    if (at.id !== '' && (here.value.has(at.id) || leaving.value === at.id)) return documentOf(at.id)
    return waitingDocuments.value[0]
  })
  /** Does something that takes the open document off the list, and goes on to the one after it. */
  async function dealWith(act: () => Promise<boolean>): Promise<boolean> {
    const id = current.value?.id
    if (id === undefined) return false
    at.id = leaving.value = id
    const next = heirOf(id, groups.value.filter((group) => group.id !== 'returned'), (other) => here.value.has(other))
    try {
      const went = await act()
      if (went && !waits.value.has(id)) {
        done.add(id)
        at.id = next ?? ''
      }
      return went
    } finally {
      leaving.value = undefined
    }
  }
  // Taken back, the document is up again: that is what one wants to see then. An answer comes back by itself and takes nothing away.
  const done = new Set<string>()
  watch(waits, (now, before) => {
    const back = [...now].find((id) => !before.has(id) && done.delete(id))
    if (back !== undefined && !isAnswered(back)) at.id = back
  })

  return { at, groups, current, lost, pane: paneOf(at, opens, () => current.value?.id), dealWith, rowOf }
}
