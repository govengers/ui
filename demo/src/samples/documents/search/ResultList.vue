<script setup lang="ts">
// What was found: the documents, and in each the passages with the words marked. The arrow keys go from
// passage to passage, the page beside the list follows. Filters without words find documents, one row each.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import ItemList, { type ItemGroup, type ListItem } from '../../../../../ui/ItemList/ItemList.vue'
import { errorText } from '../../../../../ui/submit'
import { isSet } from '../../../../../ui/blocks/FacetFilter/facets'
import type { Id } from '../model/types'
import { standing } from '../library/facts'
import { hasWords, wordsOf, type Passage } from '../rules/search'
import { useWords } from '../words'
import type { SearchHit } from '../world'
import { excerptOf, idOf, type Run } from './excerpt'
import { firstPassages as first, moreRow, type Search } from './useSearch'

const props = defineProps<{ search: Search }>()
/** A passage (`idOf`), or a document alone. */
const current = defineModel<string | null>({ required: true })
const emit = defineEmits<{ show: [] }>()
const { t } = useI18n()
const words = useWords()

interface Row extends ListItem { runs: Run[]; hit: SearchHit }
/** Of these all passages stand here. */
const unfolded = ref<ReadonlySet<Id>>(new Set())
watch(props.search.words, () => { unfolded.value = new Set() })
// The way back from a document leads to its passage, and so does a press on its page, also when that is not one of the first.
watch([props.search.hits, current], ([hits]) => {
  const hit = hits.find(({ document }) => document.id === current.value?.split('/')[0])
  if (hit && hit.passages.findIndex((passage) => idOf(hit, passage) === current.value) >= first) unfolded.value = new Set([...unfolded.value, hit.document.id])
}, { immediate: true })

/** Which page, and which version where the one that counts and the one that waits do not say the same. */
function whereIs({ document }: SearchHit, { page, version = document.version, draft }: Passage): string | undefined {
  const at = document.pages > 1 ? t('documents.search.onPage', { n: page }) : undefined
  if (version === document.version && !draft) return at
  const name = t('documents.words.version', { n: version })
  return at === undefined ? name : t('documents.search.inVersion', { version: name, page })
}
const rowOf = (hit: SearchHit, passage: Passage): Row => ({ id: idOf(hit, passage), title: passage.text, end: whereIs(hit, passage), runs: excerptOf(passage), hit } as Row)
const groups = computed((): (ItemGroup & { hit: SearchHit })[] => props.search.hits.value.map((hit) => {
  const { document, passages } = hit
  const all = unfolded.value.has(document.id) || passages.length <= first + 1
  const shown = all ? passages : passages.slice(0, first)
  const alone = t(hasWords(document.title, null, wordsOf(props.search.words.value)) ? 'documents.search.inName' : 'documents.search.inHead')
  return {
    id: document.id, label: document.title, count: false, hit,
    items: passages.length === 0 ? [{ id: document.id, title: alone, runs: [{ text: alone, match: false }], hit } as Row] : [
      ...shown.map((passage) => rowOf(hit, passage)),
      ...(all ? [] : [{ id: `${document.id}/${moreRow}`, title: t('documents.search.more', { n: passages.length - first }, passages.length - first), runs: [], hit } as Row]),
    ],
  }
}))
/** Without words there are no passages. The row says what the filters are about: when the next inspection is, the amount. */
const documents = computed(() => (props.search.result.value?.q !== '' ? undefined : props.search.hits.value.map((hit): Row => {
  const { document } = hit
  const { nextInspection, endsOn, amount } = document
  const asks = (key: string): boolean => props.search.clauses.value.some((clause) => clause.key === key && isSet(clause))
  const fact = asks('nextInspection') && nextInspection ? t('documents.search.next', { day: words.value.day(nextInspection) })
    : asks('endsOn') && endsOn ? t('documents.search.until', { day: words.value.day(endsOn) })
    : asks('gross') && amount !== null ? words.value.money(amount) : undefined
  const how = standing(document, t, true)
  return { id: document.id, title: document.title, end: document.date ? words.value.day(document.date) : undefined, text: about(hit), note: fact ?? how?.text, runs: [], hit }
})))
const hitOf = (group: ItemGroup): SearchHit => (group as ItemGroup & { hit: SearchHit }).hit
/** Ten papers are called "Storage agreement 2027": with whom tells them apart. */
const about = ({ document: { from, path } }: SearchHit): string => [from, path].filter(Boolean).join(', ')
/** Of a contract whose words are not agreed yet that comes first: which version counts. */
const state = ({ document }: SearchHit) => (document.inForce === null ? standing(document, t, true) : { tone: 'warning' as const, text: t('documents.search.inForce', { n: document.inForce }) })

const list = useTemplateRef<{ focus: (id?: string) => void }>('list')
function open({ id, hit }: Row): void {
  if (!id.endsWith(moreRow)) return emit('show')
  unfolded.value = new Set([...unfolded.value, hit.document.id])
  current.value = idOf(hit, hit.passages[first]!)
}
defineExpose({ focus: () => list.value?.focus() })
</script>

<template>
  <div class="results" :data-stale="search.busy.value || undefined">
    <ItemList ref="list" v-model="current" :label="t('documents.search.results')" :groups="documents ? undefined : groups" :items="documents" :of="`${search.words.value} ${search.order.value}`" :level="3" :loading="search.busy.value" :loading-rows="8"
      :error="search.read.error.value && t('documents.search.failed', { reason: errorText(search.read.error.value, t) })" @retry="search.read.retry()" @open="(item) => open(item as Row)">
      <template #groupEnd="{ group }">
        <span v-if="hitOf(group).document.date" class="day">{{ words.day(hitOf(group).document.date!) }}</span>
        <span class="about">{{ about(hitOf(group)) }}</span>
        <span v-if="state(hitOf(group))" class="state" :data-tone="state(hitOf(group))!.tone">{{ state(hitOf(group))!.text }}</span>
      </template>
      <template v-if="!documents" #title="{ item }">
        <span class="passage" :data-plain="(item as Row).runs.length < 2 || undefined"><template v-if="(item as Row).runs.length === 0">{{ item.title }}</template><template v-for="(run, index) in (item as Row).runs" :key="index"><mark v-if="run.match">{{ run.text }}</mark><template v-else>{{ run.text }}</template></template></span>
      </template>
    </ItemList>
    <div v-if="search.left.value > 0" class="rest"><Button size="sm" :loading="search.busy.value" @click="search.more()">{{ t('documents.search.moreDocuments', { n: Math.min(20, search.left.value) }, Math.min(20, search.left.value)) }}</Button></div>
  </div>
</template>

<style scoped>
/* Old answers step back while the new one is on its way. */
.results { transition: opacity var(--ui-duration) var(--ui-ease-out); }
.results[data-stale] { opacity: 0.6; transition-delay: var(--ui-loading-delay); }
/* The head of a document has two lines: its name and its day; with whom, where, and how it stands. */
.results :deep(.ui-item-list__head) { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 var(--ui-space-3); align-items: baseline; padding-block: var(--ui-space-3) var(--ui-space-1); --ui-table-rule: transparent; }
/* The line stands between two documents, not between a document and what it says; the head has one while it sticks. */
.results :deep(.ui-item-list__name) { --ui-table-rule: var(--ui-divider); }
.results :deep(.ui-item-list__rows) { --_first: 0px; }
/* Closer than rows elsewhere and without a rule: what is said belongs to the name over it, and the line is between two documents. */
.results :deep(.ui-item-list__group) { --ui-item-rule: 0px; --ui-row-py: var(--ui-space-2); padding-block-end: var(--ui-space-2); }
/* A sentence is read to its end also in a narrow list: the excerpt is short already. */
.results :deep(.ui-item-list__group .ui-item__title) { -webkit-line-clamp: none; line-clamp: none; }
.results :deep(.ui-item-list__group + .ui-item-list__group) { border-block-start: var(--ui-border-width) solid var(--ui-table-rule); }
.results :deep(.ui-item-list__name) { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow-wrap: anywhere; }
.day, .state, .about { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.day, .state { justify-self: end; }
.day { grid-column: 2; }
.about { grid-row: 2; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.state { grid-row: 2; grid-column: 2; }
.passage { font-weight: var(--ui-weight-normal); }
.passage[data-plain] { color: var(--ui-muted); }
/* The ground of the row one is at can have the colour of the marker: the weight tells the words there. */
mark { font-weight: var(--ui-weight-semibold); padding: 0 1px; border-radius: 2px; background: var(--ui-paper-mark); color: var(--ui-on-paper); }
.rest { padding: var(--ui-space-4) var(--ui-page-p); }
</style>
