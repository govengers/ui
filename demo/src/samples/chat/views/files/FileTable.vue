<script setup lang="ts">
// The files as rows, the newest first; the marked one stands beside the table. Which version is valid stands behind its name, and the
// replaced one stands inside it, so that nobody picks an old plan.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Table, { type TableColumn, type TableSort } from '../../../../../../ui/Table/Table.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import { splitName } from '../../../../../../ui/FileTile/file'
import { postedIn, replacedBy, type Versions } from '../../derive/files'
import { byTime } from '../../derive/places'
import FilePicture from '../../parts/FilePicture.vue'
import { state } from '../../state'
import type { FileItem, Id } from '../../types'
import { useWords } from '../../words'

const props = defineProps<{ versions: readonly Versions[]; loading: boolean }>()
const emit = defineEmits<{ large: [file: Id] }>()
const current = defineModel<Id | undefined>()
const { t, locale } = useI18n()
const words = useWords()

interface Row { id: Id; file: FileItem; name: string; from: string; where: string; at: string; older: Row[] }
const placesOf = (file: FileItem): string => {
  const [first, ...rest] = [...new Set(postedIn(state, file.id).map((message) => message.in))]
  if (first === undefined) return ''
  // "Seun Adeyi, in Seun Adeyi" says nothing.
  if (first === file.from && rest.length === 0) return t('chat.files.direct')
  return rest.length === 0 ? words.where(first) : t('chat.files.whereMore', { place: words.where(first), n: rest.length }, rest.length)
}
const rowOf = (file: FileItem, older: readonly FileItem[] = []): Row => ({ id: file.id, file, name: file.name, from: words.who(file.from), where: placesOf(file), at: file.at, older: older.map((each) => rowOf(each)) })

const sort = defineModel<TableSort | null>('sort', { required: true })
const rows = computed<Row[]>(() => {
  const all = props.versions.map(({ file, older }) => rowOf(file, older))
  const { key, direction } = sort.value ?? { key: 'at', direction: 'desc' }
  const by = key as 'name' | 'from' | 'at'
  return all.sort((one, other) => (direction === 'asc' ? 1 : -1) * (by === 'at' ? byTime(one, other) : one[by].localeCompare(other[by], locale.value)))
})
const columns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('chat.files.name'), sortable: true, kind: 'text', phone: 'title' },
  { key: 'from', label: t('chat.file.from'), sortable: true, kind: 'text', width: '9rem' },
  { key: 'where', label: t('chat.files.where'), width: '11.5rem', from: 44 },
  { key: 'at', label: t('chat.file.at'), sortable: 'desc', kind: 'date', align: 'end', width: '6.5rem', phone: 'figure' },
])
/** A version inside another one is only seen while that one is open. */
const opened = ref<(string | number)[]>([])
watch(current, (id) => {
  const around = props.versions.find(({ older }) => older.some((file) => file.id === id))?.file.id
  if (around !== undefined && !opened.value.includes(around)) opened.value = [...opened.value, around]
}, { immediate: true })
defineExpose({ /** The files as they stand, for the way from one to the next. */ ids: (): Id[] => rows.value.flatMap(({ id, older }) => [id, ...older.map((row) => row.id)]) })
const old = (file: FileItem): boolean => replacedBy(state, file.id) !== undefined
</script>

<template>
  <Table
    :current="current ?? null" v-model:sort="sort" v-model:opened="opened" :columns="columns" :rows="loading ? [] : rows" row-key="id" frameless one-stop :caption="t('chat.nav.files')" :children="(row: Row) => (row.older.length > 0 ? row.older : undefined)"
    :loading="loading" :loading-rows="8" @row-click="emit('large', ($event as Row).id)" @update:current="current = $event == null ? undefined : String($event)"
  >
    <template #cell-name="{ row }">
      <span class="name" :title="row.name">
        <span class="thumb" :data-lightbox="row.id"><FilePicture :file="row.file" fills /></span>
        <span class="words" dir="auto" :data-old="old(row.file) || undefined"><span class="start">{{ splitName(row.name)[0] }}</span><span class="end">{{ splitName(row.name)[1] }}</span></span>
        <span v-if="words.standing(row.file)" class="note"><Icon v-if="!old(row.file)" name="check" size="sm" />{{ words.standing(row.file) }}</span>
      </span>
    </template>
    <template #cell-at="{ row }"><time :datetime="row.at">{{ words.when(row.at) }}</time></template>
  </Table>
</template>

<style scoped>
.name { display: flex; align-items: center; gap: var(--ui-space-3); min-width: 0; }
.thumb { flex: none; display: block; width: 2.25rem; height: 1.75rem; overflow: hidden; border-radius: var(--ui-radius-sm); }
.words { display: flex; min-width: 0; white-space: pre; }
.words[data-old] { color: var(--ui-muted); }
.start { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.end { flex: none; }
/* Where the rows have two lines the second one begins under the name, not under its picture, and the time stands in the middle of the picture as the name does: a photo has no line of text to stand on. */
@container (max-width: 34rem) {
  :deep(.ui-table__row > [data-phone="detail"]) { margin-inline-start: calc(2.25rem + var(--ui-space-3)); }
  :deep(.ui-table__row > [data-phone="figure"]) { align-self: center; }
}
.note { flex: none; display: inline-flex; align-items: center; gap: var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
</style>
