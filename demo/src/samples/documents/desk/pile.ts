// The pile as rows of a list, in its two halves: what needs a decision by a day, and the post in the order
// it came. Each row says what it is, from whom, and the one thing that decides when it is dealt with.
import { useI18n } from 'vue-i18n'
import type { ItemGroup, ListItem } from '../../../../../ui/ItemList/ItemList.vue'
import { dayOf } from '../model/time'
import { useWords } from '../words'
import type { DeskItem } from '../world'

export interface PileRow extends ListItem { item: DeskItem }

/** How many are in each half the tabs over the pile say already. */
export function usePile(): (items: readonly DeskItem[]) => ItemGroup<PileRow>[] {
  const { t } = useI18n()
  const words = useWords()
  function noteOf({ document, route, task }: DeskItem): Pick<PileRow, 'note' | 'tone'> {
    if (task === 'approve') return { note: words.value.due(route!.due), ...(route!.overdue ? { tone: 'danger' } : {}) }
    if (document.state === 'reading') return { note: t('documents.desk.row.reading') }
    if (document.duplicateOf) return { note: t('documents.desk.row.duplicate'), tone: 'warning' }
    if (document.type === null) return { note: t('documents.desk.row.unknown'), tone: 'warning' }
    const unsure = document.fields.filter((field) => field.unsure !== undefined).length
    return unsure > 0 ? { note: t('documents.desk.row.unsure', { n: unsure }, unsure), tone: 'warning' } : { note: words.value.until(dayOf(document.arrivedAt)) }
  }
  const rowOf = (item: DeskItem): PileRow => {
    const { id, title, from, source, amount } = item.document
    return { id, title, item, text: from || words.value.capital(t(`documents.words.source.${source}`)), ...(amount === null ? {} : { end: words.value.money(amount) }), ...noteOf(item) }
  }
  return (items) => (['approve', 'file'] as const).map((task) => ({ id: task, label: t(`documents.desk.${task}`), count: false, items: items.filter((item) => item.task === task).map(rowOf) }))
}
