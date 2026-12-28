<script setup lang="ts">
// What is in a folder, as a list or as pages: narrowed, put in order, ticked, dragged. Which one is open
// beside it is the view's business.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import SegmentedControl from '../../../../../ui/SegmentedControl/SegmentedControl.vue'
import type { TableKey } from '../../../../../ui/Table/Table.vue'
import FacetFilter from '../../../../../ui/blocks/FacetFilter/FacetFilter.vue'
import { toFilterDocument, type FacetClause, type FacetDefinition } from '../../../../../ui/blocks/FacetFilter/facets'
import RangePicker from '../../../../../ui/blocks/RangePicker/RangePicker.vue'
import { anyTime, rangeToDays, type TimeRange } from '../../../../../ui/blocks/RangePicker/range'
import SearchTable from '../../../../../ui/blocks/SearchTable/SearchTable.vue'
import { typeMarks, stateMarks } from '../marks'
import { documentStates, type Id } from '../model/types'
import PageThumb from '../parts/PageThumb.vue'
import { useWidth } from '../parts/panes'
import { useWords } from '../words'
import { live, type ShownDocument } from '../world'
import { columnsOf } from './columns'
import { standing } from './facts'
import type { Library } from './useLibrary'

const props = defineProps<{
  library: Library
  actions: (document: ShownDocument) => MenuItem[]
  rowAttrs?: ((document: ShownDocument) => Record<string, unknown>) | undefined
  view: 'list' | 'pages'
}>()
const emit = defineEmits<{
  rows: [rows: ShownDocument[]]
  open: [document: ShownDocument]
  /** What to do with the ticked ones; the element is where a list to choose from opens. */
  move: [documents: Id[], at: HTMLElement]
  tag: [documents: Id[], at: HTMLElement]
  trash: [documents: Id[]]
  restore: [documents: Id[]]
  share: [documents: Id[]]
  upload: []
  'update:view': [view: 'list' | 'pages']
}>()
const current = defineModel<Id | null>('current', { required: true })
const selected = defineModel<Id[]>('selected', { required: true })
const { t } = useI18n()
const words = useWords()
const { folder, folders, id, trash, name, unnamed, inside, filter } = props.library

// Rows of two lines under 34rem, as the Table draws them.
const width = useWidth(useTemplateRef<HTMLElement>('box'))
const narrow = computed(() => width.value > 0 && width.value < 34)

const has = computed(() => folder.value?.has ?? { types: [...new Set(folders.value.flatMap((each) => each.has.types))], senders: 2, states: true })
const columns = computed(() => columnsOf({ has: has.value, nested: inside.value.length > 0 || trash.value, trash: trash.value, narrow: narrow.value || props.view === 'pages' }, (key) => t(`documents.library.column.${key}`)))
const mixed = computed(() => has.value.types.length > 1 || trash.value)

// ---- What narrows it ----
const clauses = ref<FacetClause[]>([])
const range = ref<TimeRange>({ ...anyTime })
const search = ref('')
const facets = computed((): FacetDefinition[] => [
  ...(mixed.value ? [{ key: 'type', label: t('documents.library.facet.type'), values: has.value.types.map((value) => ({ value, label: t(typeMarks[value].word), icon: typeMarks[value].icon })) }] : []),
  ...(has.value.senders > 1 ? [{ key: 'from', label: t('documents.library.facet.from') }] : []),
  ...(has.value.states ? [{ key: 'state', label: t('documents.library.facet.state'), values: documentStates.filter((state) => state !== 'reading' && state !== 'incoming').map((value) => ({ value, label: t(stateMarks[value].word) })) }] : []),
  { key: 'tags', label: t('documents.library.facet.tags'), array: true },
])
const dated = computed(() => {
  const { from, to } = rangeToDays(range.value)
  const base = filter.value.where as { and: unknown[] }
  return { where: { and: [...base.and, ...(from ? [{ field: 'date', op: 'gte', value: from }] : []), ...(to ? [{ field: 'date', op: 'lte', value: to }] : [])] } }
})
/** For the counts beside the values: what the search box asks of the table, as conditions. */
const counted = computed(() => (search.value.trim() === '' ? dated.value : { where: { and: [...dated.value.where.and, { or: ['title', 'from', 'number'].map((field) => ({ field, op: 'contains', value: search.value.trim() })) }] } }))
const asked = computed(() => toFilterDocument(clauses.value, { base: dated.value, facets: facets.value }))
/** Nothing to search in or to order. */
const empty = computed(() => props.library.count.value === 0)
watch(empty, (none) => { if (none) emit('rows', []) }, { immediate: true })
const noun = (n: number): string => t('documents.library.noun', n)

const model = computed({ get: () => current.value as TableKey | null, set: (key) => { if (key !== null) current.value = String(key) } })
const ticked = computed({ get: () => selected.value as TableKey[], set: (keys) => { selected.value = keys.map(String) } })
const more = (documents: Id[]): MenuItem[] => [
  ...(narrow.value ? [{ label: t('documents.library.share'), icon: 'link', action: 'createShareLink', run: () => emit('share', documents) } satisfies MenuItem] : []),
  { label: t('documents.library.toTrash'), icon: 'trash', danger: true, action: 'trashDocuments', run: () => emit('trash', documents) },
]
const table = useTemplateRef<{ loading: boolean }>('table')
defineExpose({ /** Its first rows are still to come. */ loading: computed(() => !empty.value && (table.value?.loading ?? true)) })
const at = (event: MouseEvent): HTMLElement => event.currentTarget as HTMLElement
</script>

<template>
  <div ref="box" :data-pages="view === 'pages' || undefined">
    <template v-if="empty">
      <EmptyState v-if="trash" kind="all-clear" :title="t('documents.library.emptyTrash')" :description="t('documents.library.emptyTrashHint')" />
      <EmptyState v-else kind="first-use" :title="id === null ? t('documents.library.emptyAll') : t('documents.library.empty', { folder: name })" :description="t(id === null ? 'documents.library.emptyAllHint' : 'documents.library.emptyHint')">
        <template #action><Button data-action="uploadDocument" @click="emit('upload')"><template #icon><Icon name="upload" /></template>{{ t('documents.library.upload') }}</Button></template>
      </EmptyState>
    </template>
    <SearchTable
      v-else ref="table"
      v-model:current="model" v-model:selected="ticked" v-model:search="search" :target="live.documents" :filter="(asked as never)" :columns="columns" row-key="id" :default-sort="{ key: trash ? 'trashedAt' : 'date', direction: 'desc' }" :page-size="50"
      searchable :search-label="narrow || unnamed ? t('documents.library.searchHere') : id === null ? t('documents.shell.search') : t('documents.library.search', { folder: name })" selectable frameless sync-query :caption="name" :noun="noun" :row-attrs="rowAttrs"
      :row-actions="actions" @row-click="(row: ShownDocument) => emit('open', row)" @rows="(rows: ShownDocument[]) => emit('rows', rows)" @clear="range = { ...anyTime }">
      <template v-if="!trash" #toolbar>
        <FacetFilter v-model="clauses" :facets="facets" :facets-read="live.searchFacets" :base-filter="counted" sync-query />
        <RangePicker v-model="range" :label="t('documents.library.dated')" sync-query />
      </template>
      <template v-if="!trash" #tools>
        <SegmentedControl :model-value="view" :label="t('documents.library.view')" name="view" icon-only :options="[{ value: 'list', label: t('documents.library.list'), icon: 'list' }, { value: 'pages', label: t('documents.library.pages'), icon: 'layout-grid' }]" @update:model-value="(value) => emit('update:view', value as 'list' | 'pages')" />
      </template>

      <template v-if="view === 'pages' && !trash" #tile="{ row }"><span class="page"><PageThumb :document="row" /></span></template>
      <template #cell-title="{ row }">
        <span class="name"><Icon v-if="mixed && view === 'list'" :name="row.type === null ? 'file-text' : typeMarks[row.type].icon" /><span class="words">{{ row.title }}</span></span>
      </template>
      <template #cell-state="{ row }">
        <span v-if="standing(row, t, true)" class="state" :data-tone="standing(row, t, true)!.tone"><Icon :name="standing(row, t, true)!.icon" size="sm" />{{ standing(row, t, true)!.text }}</span>
        <template v-else>{{ '' }}</template>
      </template>
      <template #cell-endsOn="{ row }">{{ row.endsOn && (narrow || view === 'pages' ? t('documents.library.until', { day: words.day(row.endsOn) }) : words.day(row.endsOn)) }}</template>
      <template #cell-amount="{ row }">{{ row.amount === null ? '' : words.money(row.amount) }}</template>
      <template #cell-date="{ row }">{{ row.date && words.day(row.date) }}</template>
      <template #cell-trashedAt="{ row }">{{ row.trashedAt && words.since(row.trashedAt) }}</template>

      <template #bulk="{ selected: keys }">
        <Button v-if="trash" size="sm" data-action="restoreDocuments" @click="emit('restore', keys.map(String))">{{ t('documents.library.restore') }}</Button>
        <template v-else>
          <Button size="sm" data-action="moveDocuments" @click="emit('move', keys.map(String), at($event))">{{ t('documents.library.moveTo') }}</Button>
          <Button size="sm" data-action="tagDocuments" @click="emit('tag', keys.map(String), at($event))">{{ t('documents.library.tag') }}</Button>
          <Button v-if="!narrow" size="sm" data-action="createShareLink" @click="emit('share', keys.map(String))">{{ t('documents.library.share') }}</Button>
          <Menu :items="more(keys.map(String))" :label="t('documents.library.more')" />
        </template>
      </template>

      <template #empty="{ search: text, filters, clear }">
        <EmptyState v-if="text || filters.length > 0" :title="id === null ? t('documents.library.noMatchAll') : t('documents.library.noMatch', { folder: name })" :description="text ? t('documents.library.lookedIn') : undefined">
          <template #action>
            <Button v-if="text && !trash" :to="{ name: 'search', query: { q: text } }">{{ t('documents.library.everywhere') }}</Button>
            <Button @click="clear()">{{ t('documents.library.clear') }}</Button>
          </template>
        </EmptyState>
      </template>
    </SearchTable>
  </div>
</template>

<style scoped>
.name { display: flex; align-items: center; gap: var(--ui-space-2); min-inline-size: 0; }
.name > .ui-icon { flex: none; color: var(--ui-muted); }
/* It gives way to the other columns and takes a second line for it; in rows of two lines it stands whole. */
.words { display: -webkit-box; min-inline-size: 15ch; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; white-space: normal; overflow-wrap: anywhere; }
@container (max-width: 34rem) { .words { min-inline-size: 0; -webkit-line-clamp: 3; line-clamp: 3; } }
.state { color: var(--ui-ink-2); }
.state > .ui-icon { margin-inline-end: var(--ui-space-1); vertical-align: -0.125em; }
.state[data-tone="warning"] { color: var(--ui-warning-ink); }
.page { display: block; aspect-ratio: 210 / 297; box-shadow: 0 0 0 1px var(--ui-paper-line), var(--ui-shadow-sm); content-visibility: auto; }
[data-pages] .words { min-inline-size: 0; -webkit-line-clamp: 2; line-clamp: 2; word-break: normal; overflow-wrap: anywhere; }
</style>
