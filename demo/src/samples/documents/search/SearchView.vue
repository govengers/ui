<script setup lang="ts">
// The search: every word on every page. The field is the head of the page; under it what was found, and
// beside that the page a passage stands on. On a phone the page lies over what was found.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import { textIn, useAddress } from '../../../../../ui/address'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import FilterBar from '../../../../../ui/FilterBar/FilterBar.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { errorText } from '../../../../../ui/submit'
import PageViewer from '../../../../../ui/blocks/PageViewer/PageViewer.vue'
import FacetFilter from '../../../../../ui/blocks/FacetFilter/FacetFilter.vue'
import { chipText, type FacetClause } from '../../../../../ui/blocks/FacetFilter/facets'
import RangePicker from '../../../../../ui/blocks/RangePicker/RangePicker.vue'
import { anyTime, labelOf } from '../../../../../ui/blocks/RangePicker/range'
import ValuePicker from '../../../../../ui/ValuePicker/ValuePicker.vue'
import { straight } from '../rules/search'
import { live, type Instead } from '../world'
import { searchPlace } from './address'
import { documentAt } from '../document/address'
import { useStep } from '../parts/step'
import { idOf, passageOf, placeOf } from './excerpt'
import FoundPane from './FoundPane.vue'
import { readFor, remember, type Asked } from './last'
import ResultList from './ResultList.vue'
import SearchDialog from './SearchDialog.vue'
import SearchStart from './SearchStart.vue'
import { firstPassages, moreRow, useSearch, type Order } from './useSearch'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const { query, write } = useAddress()
const search = useSearch()
const { typed, words, facets, clauses, range, asked, result, hits, order } = search

// ---- The passage one is at ----
const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
const narrow = computed(() => panes.value?.room === 'narrow')
const pane = useStep(narrow, 'list', 'main')
const firstOf = computed(() => { const [hit] = hits.value; return hit === undefined ? null : hit.passages[0] ? idOf(hit, hit.passages[0]) : hit.document.id })
const item = computed(() => {
  const named = textIn(query.value, 'item') ?? null
  return named !== null && hits.value.some(({ document }) => document.id === named.split('/')[0]) ? named : null
})
const current = computed({ get: () => item.value ?? (narrow.value ? null : firstOf.value), set: (to) => write({ item: to ?? undefined }) })
const at = computed(() => {
  const [id, block] = current.value?.split('/') ?? []
  const hit = hits.value.find(({ document }) => document.id === id)
  // On the row with the others the next of them stands beside it already.
  return hit && { hit, passage: block === moreRow ? hit.passages[firstPassages] : passageOf(hit, current.value) }
})
function open(): void {
  if (at.value === undefined) return
  const { hit, passage } = at.value
  remember(asks.value)
  void router.push(documentAt(hit.document.id, placeOf(passage ?? hit.passages[0], words.value)))
}
function show(): void {
  remember(asks.value)
  pane.value = 'main'
}
watch([words, asked], () => { pane.value = 'list' })

// ---- Nothing found ----
// While another answer is on its way the last one says nothing about what is asked now.
const nothing = computed(() => result.value?.documents === 0 && !search.busy.value)
/** What other words found is no answer to these. */
const failed = computed(() => (asked.value && !(search.answered.value && hits.value.length > 0) ? search.read.error.value : undefined))
function clear(): void {
  clauses.value = []
  range.value = { ...anyTime }
}
/** From the beginning: no words, no filters. */
function startOver(): void {
  clear()
  typed.value = ''
  search.now()
  focusField()
}
function ask({ how, q }: Instead): void {
  if (how === 'unfiltered') clear()
  typed.value = q
  search.now()
  focusField()
}

// ---- Saved ones ----
/** "Type is Lease, runs until to Dec 31, 2027". */
function inWords({ query: said, where }: Asked): string {
  const filters = where.flatMap((clause): string[] => {
    if (clause.key === 'date') return clause.days ? [`${t('documents.search.facet.date')} ${labelOf(clause.days, t, locale.value)}`] : []
    const facet = facets.value.find(({ key }) => key === clause.key)
    return facet ? [chipText(facet, clause as FacetClause, t, locale.value)] : []
  })
  return [said, ...filters].filter(Boolean).join(', ')
}
const asks = computed((): Asked => ({ query: words.value, where: search.where() }))
const saving = ref(false)
/** What was typed a moment ago belongs to it, too. */
function save(): void {
  search.now()
  saving.value = true
}
const draft = computed(() => { const now = asks.value; return { ...now, ...(search.narrowed.value ? { asks: inWords(now) } : {}), name: (words.value === '' ? inWords(now) : straight(words.value).replaceAll('"', '')).replace(/^./, (letter) => letter.toLocaleUpperCase(locale.value)) } })
/** A notification names a saved one by its id: it opens with its words and filters. */
const saved = useLive(live.savedSearches)
watch([() => textIn(query.value, 'saved'), saved.data], ([id, all]) => {
  if (route.name !== 'search' || !id || !all) return
  void router.replace(searchPlace(all.find((each) => each.id === id)))
}, { immediate: true })

// ---- The field ----
const box = useTemplateRef<HTMLElement>('box')
const results = useTemplateRef<InstanceType<typeof ResultList>>('results')
const field = (): HTMLInputElement | null => box.value?.querySelector('input[type="search"]') ?? null
function focusField(): void {
  field()?.focus()
  field()?.select()
}
/** Enter came before the answer: the list still holds what other words found, and the next Enter would open that. */
const ahead = ref(false)
watch(typed, () => { ahead.value = false })
watch(() => ahead.value && !search.busy.value, (here) => {
  if (!here) return
  ahead.value = false
  if (document.activeElement === field() && !search.read.error.value) results.value?.focus()
}, { flush: 'post' })
async function onKey(event: KeyboardEvent): Promise<void> {
  if (event.target !== field() || event.isComposing) return
  if (event.key !== 'ArrowDown' && event.key !== 'Enter') return
  event.preventDefault()
  search.now()
  if (event.key === 'Enter') remember(asks.value)
  await nextTick()
  if (search.busy.value) ahead.value = true
  else results.value?.focus()
}
/** In what was found: Enter opens the document, Escape goes back to the words. Where the page lies over the list a press leads to the page first. */
function onResultKey(event: KeyboardEvent): void {
  if (event.defaultPrevented || !(event.target as Element).matches('.ui-item__press')) return
  if (event.key === 'Escape') focusField()
  else if (event.key === 'Enter' && !event.repeat && !narrow.value && !current.value?.endsWith(moreRow)) open()
  else return
  event.preventDefault()
  event.stopPropagation()
}
// With a mouse and a keyboard one types at once; on a phone the keyboard would hide what is there.
onMounted(() => { if (!asked.value && matchMedia('(pointer: fine)').matches) focusField() })
// Back from a document one goes on at the passage one left, as soon as it is here again.
if (textIn(query.value, 'item') !== undefined) {
  watch(() => results.value !== null && hits.value.length > 0, () => { if (document.activeElement?.matches('main, body')) results.value?.focus() }, { once: true, flush: 'post' })
}
onBeforeUnmount(() => { if (hits.value.length > 0) remember(asks.value) })
// The answer often stands beside the list already: what was there long enough to be read was a search, also when nothing of it is opened.
watch([() => search.answered.value && !search.busy.value && hits.value.length > 0, asks], ([there], _, clean) => {
  const waits = there ? setTimeout(() => remember(asks.value), readFor) : undefined
  clean(() => clearTimeout(waits))
}, { immediate: true })
useShortcuts(() => t('documents.search.keys.group'), () => [{ keys: '/', label: t('documents.search.keys.field'), run: focusField }])

const documents = (n: number): string => t('documents.search.documents', { n: new Intl.NumberFormat(locale.value).format(n) }, n)
/** One passage in each says nothing more than how many there are. */
const found = computed(() => {
  if (result.value === undefined) return ''
  const { documents: n, passages } = result.value
  return words.value === '' || passages <= n ? documents(n) : t('documents.search.found', { documents: documents(n), passages: t('documents.search.passages', { n: passages }, passages) })
})
const orders = computed(() => (['best', 'newest'] as const).map((value) => ({ value, label: t(`documents.search.${value}`) })))
</script>

<template>
  <Page width="fill" data-page="search">
    <div ref="box" class="ask" @keydown="onKey">
      <h1 class="ui-visually-hidden">{{ t('documents.search.title') }}</h1>
      <FilterBar v-model:search="typed" searchable :search-label="t('documents.search.field')" :total="result?.documents" :old="search.busy.value" @clear="clear">
        <FacetFilter v-model="clauses" :facets="facets" :facets-read="live.searchFacets" :base-filter="search.base.value" :search="words" sync-query />
        <RangePicker v-model="range" :label="t('documents.search.facet.date')" sync-query />
        <template v-if="asked" #end><Button data-action="saveSearch" @click="save">{{ t('documents.search.save') }}</Button></template>
      </FilterBar>
      <SearchDialog v-model="saving" :search="draft" />
    </div>
    <p class="ui-visually-hidden" role="status">{{ asked && !search.busy.value && !failed ? found : '' }}</p>
    <Panes v-if="asked && !nothing && !failed" ref="panes" v-model="pane" :list="{ label: t('documents.search.results'), size: 30, min: 20, max: 44 }" :main="{ label: t('documents.search.page'), min: 38, bare: true }" covers="opened" remember="documents.search">
      <template #list>
        <PaneHead :title="found || t('documents.search.results')"><template v-if="(result?.documents ?? 0) > 1" #actions><ValuePicker :model-value="order" :label="t('documents.search.order')" :options="orders" outline @update:model-value="(to) => { order = to as Order }" /></template></PaneHead>
        <ResultList ref="results" v-model="current" :search="search" @show="show" @keydown.capture="onResultKey" />
      </template>
      <template #main>
        <FoundPane v-if="at" :hit="at.hit" :passage="at.passage" :query="words" :narrow="narrow" @open="open" @pick="(id) => { current = id }" />
        <PageViewer v-else-if="search.busy.value" class="pages" :title="t('documents.search.page')" loading :pages="1" />
        <p v-else-if="hits.length > 0" class="none">{{ t('documents.search.nothingOpen') }}</p>
      </template>
    </Panes>
    <div v-else class="calm">
      <EmptyState v-if="failed" kind="failed" :title="t('documents.search.silence')" :description="errorText(failed, t)">
        <template #action><Button @click="search.read.retry()">{{ t('ui.retry') }}</Button></template>
      </EmptyState>
      <EmptyState v-else-if="nothing" :title="words === '' ? t('documents.search.noneFilters') : t('documents.search.none', { words })" :description="result!.searched === 0 ? t('documents.search.whereNone') : t('documents.search.where', { documents: documents(result!.searched) })">
        <template #action>
          <Button v-if="words === ''" @click="clear">{{ t('ui.clearFilters') }}</Button>
          <Button v-for="each in result!.instead" :key="`${each.how}${each.q}`" @click="ask(each)">{{ t(`documents.search.${each.how}`, { word: each.q, n: each.documents }) }}</Button>
          <Button v-if="words !== '' && result!.instead.length === 0" @click="startOver">{{ t('documents.search.over') }}</Button>
        </template>
      </EmptyState>
      <SearchStart v-else :in-words="inWords" />
    </div>
  </Page>
</template>

<style scoped>
/* The field is the head of this page, and as long as a sentence. */
.ask { margin-block-end: calc(var(--ui-space-4) - var(--ui-page-p)); }
.ask :deep(.ui-filter-bar__search) { flex: 1 1 16rem; max-inline-size: 38rem; }
.calm { overflow: auto; margin: 0 calc(-1 * var(--ui-page-p)) calc(-1 * var(--ui-page-p)); padding: var(--ui-space-6) var(--ui-page-p) var(--ui-page-p); }
.pages { block-size: 100%; }
.none { display: grid; place-items: center; block-size: 100%; margin: 0; color: var(--ui-muted); }
</style>
