// The rows of the overview of channels: which tab, what is looked for, under which head and in which order, and
// what stands in a row. Tab, search and order are in the address.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { textIn, useAddress } from '../../../../../../ui/address'
import type { TableColumn, TableGroup, TableSort } from '../../../../../../ui/Table/Table.vue'
import { useTab } from '../../../../../../ui/Tabs/tabs'
import { findRooms, isIn, roomsOf, type FoundRoom, type Room, type RoomView } from '../../derive/channels'
import { passageOf } from '../../derive/search'
import { state } from '../../state'
import type { Message, Moment } from '../../types'
import { useWords } from '../../words'

export const views = ['all', 'archived'] as const satisfies readonly RoomView[]
export type Row = Room & Partial<Pick<FoundRoom, 'by' | 'said' | 'times'>> & {
  /** What the columns sort by. */
  name: string
  when: Moment
}
const sorted = ['name', 'people', 'when'] as const

export function useRooms() {
  const { t } = useI18n()
  const words = useWords()
  const { query: address, write } = useAddress()
  const tab = useTab('tab', views)

  const query = ref(textIn(address.value, 'q') ?? '')
  watch(() => textIn(address.value, 'q') ?? '', (now) => { if (now !== query.value.trim()) query.value = now })
  watch(query, (now) => write({ q: now.trim() || undefined }))
  const looked = computed(() => query.value.trim())

  const rowOf = (room: Room | FoundRoom): Row => ({ ...room, name: room.channel.name, when: (tab.value === 'archived' ? room.channel.archivedAt : ('said' in room ? room.said : undefined)?.at ?? room.last?.at) ?? '' })
  const all = computed(() => (looked.value === '' ? roomsOf(state) : findRooms(state, looked.value)))
  const counts = computed(() => Object.fromEntries(views.map((view) => [view, all.value.filter((room) => isIn(room, view)).length])) as Record<RoomView, number>)

  // By name, or what fits best first; a head that was pressed goes before both.
  const sort = computed<TableSort | null>({
    get() {
      const [key, direction] = (textIn(address.value, 'sort') ?? '').split(' ')
      if (!sorted.some((each) => each === key)) return looked.value === '' ? { key: 'name', direction: 'asc' } : null
      return { key: key!, direction: direction === 'desc' ? 'desc' : 'asc' }
    },
    set: (now) => write({ sort: now === null || (now.key === 'name' && now.direction === 'asc' && looked.value === '') ? undefined : `${now.key} ${now.direction}` }),
  })
  const rows = computed<Row[]>(() => {
    const found = all.value.filter((room) => isIn(room, tab.value as RoomView)).map(rowOf)
    const by = sort.value
    if (by === null) return found
    const key = by.key as (typeof sorted)[number]
    const way = by.direction === 'asc' ? 1 : -1
    return found.sort((one, other) => way * (key === 'people' ? one.people - other.people : one[key] < other[key] ? -1 : one[key] > other[key] ? 1 : 0))
  })
  /** What one can come into stands before what one is in: the list beside every view has that already. */
  const groupOf = (row: Row): string => row.by ?? (row.joined ? 'joined' : 'open')
  const groups = computed<TableGroup[] | undefined>(() => {
    const heads = looked.value === ''
      ? [{ key: 'open', label: t('chat.channels.canJoin') }, { key: 'joined', label: t('chat.channels.areIn') }]
      : [{ key: 'name', label: t('chat.channels.named', { query: looked.value }) }, { key: 'said', label: t('chat.channels.wasSaid', { query: looked.value }) }]
    const filled = heads.filter(({ key }) => rows.value.some((row) => groupOf(row) === key))
    // Where all are of one kind a head says nothing; behind a search it says why they were found.
    return tab.value === 'archived' && looked.value === '' || filled.length < 2 && looked.value === '' ? undefined : filled
  })

  // People and when take what their words need; the rest is for the purpose and the message, or for the purpose alone.
  // What was found is what one came for: it stands there at every width, and the people go first.
  const columns = computed<TableColumn[]>(() => [
    { key: 'name', label: t('chat.channels.column.name'), sortable: true, kind: 'text', width: looked.value === '' ? '44%' : '36%', phone: 'title' },
    { key: 'text', label: t(looked.value === '' ? 'chat.channels.column.said' : 'chat.channels.column.found'), ...(looked.value === '' ? { from: 58 } : {}) },
    { key: 'people', label: t('chat.channels.column.people'), sortable: 'desc', kind: 'number', width: '1%', hideOnPhone: true, from: looked.value === '' ? 40 : 58 },
    { key: 'when', label: t(tab.value === 'archived' ? 'chat.channels.column.archived' : 'chat.channels.column.last'), sortable: 'desc', kind: 'date', width: '1%', phone: 'figure' },
  ])

  /** What was said, in one line without its marks: the sentence that holds the words, or the beginning. */
  function lineOf(message: Message): string {
    return (looked.value !== '' && passageOf(state, message, looked.value)) || words.line(message)
  }
  const messageOf = (row: Row): Message | undefined => row.said ?? row.last
  const saidBy = (row: Row): string => { const message = messageOf(row); return message === undefined ? '' : t('chat.person.says', { name: words.short(message.from), text: lineOf(message) }) }

  return { tab, query, looked, all, counts, sort, rows, groups, groupOf, columns, messageOf, saidBy }
}
