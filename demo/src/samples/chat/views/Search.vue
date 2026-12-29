<script setup lang="ts">
// Somebody said it, but who, and where? The words find the sentence; beside the list stands what was said
// around it. Files, people and channels are found with the same words.
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import Avatar from '../../../../../ui/Avatar/Avatar.vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import FilterBar from '../../../../../ui/FilterBar/FilterBar.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import type { ItemGroup } from '../../../../../ui/ItemList/items'
import Page from '../../../../../ui/Page/Page.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import Select from '../../../../../ui/Select/Select.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import { usePhone } from '../../../../../ui/media'
import { useShortcuts } from '../../../../../ui/shortcuts'
import FacetFilter from '../../../../../ui/blocks/FacetFilter/FacetFilter.vue'
import { chipText } from '../../../../../ui/blocks/FacetFilter/facets'
import { useAct } from '../act'
import { joinChannel } from '../commands/channels'
import { rememberSearch } from '../commands/search'
import { placeOf } from '../derive/places'
import { mayJoin } from '../derive/channels'
import { validOf } from '../derive/files'
import { costliestFilter, eachWord } from '../derive/search'
import Excerpt from '../parts/Excerpt.vue'
import FileDetails from '../parts/FileDetails.vue'
import FileDialogs from '../parts/FileDialogs.vue'
import FilePicture from '../parts/FilePicture.vue'
import FilesLarge from '../parts/FilesLarge.vue'
import Marked from '../parts/Marked.vue'
import PersonDetails from '../parts/PersonDetails.vue'
import { useDirect } from '../parts/direct'
import { useFileWork } from '../parts/fileWork'
import { addressOf } from '../places'
import { state } from '../state'
import type { Id, Place } from '../types'
import { useWords } from '../words'
import { useLooking, type Kind } from './search/looking'
import { useRows, type Row } from './search/rows'

const { t, locale } = useI18n()
const router = useRouter()
const words = useWords()
const { act, quietly } = useAct()
const phone = usePhone()
const looking = useLooking()
const { text, best, clauses, facets, answer, looks, found, offered, kind, current, waits, failed, busy, error } = looking
const rowsOf = useRows(t, words)
const work = useFileWork()
const write = useDirect()

const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
/** No room for what stands around a result: a press leads there. */
const alone = computed(() => panes.value !== null && panes.value.room !== 'wide')

// ---- the list ----
const groups = computed<ItemGroup<Row>[]>(() => {
  if (!looks.value) return rowsOf.before().filter(({ items }) => items.length > 0)
  const query = answer.value.text
  const items: Record<Kind, () => Row[]> = {
    messages: () => found.value.messages.map((message) => rowsOf.ofMessage(message, query)),
    files: () => found.value.files.map(rowsOf.ofFile),
    people: () => found.value.people.map(rowsOf.ofPerson),
    channels: () => found.value.channels.map(rowsOf.ofChannel),
  }
  return [{ id: kind.value, label: '', items: items[kind.value]() }]
})
const rows = computed(() => groups.value.flatMap(({ items }) => [...items]))
const nothing = computed(() => looks.value && !waits.value && !failed.value && rows.value.length === 0)
const tabs = computed(() => offered.value.map((value) => ({ value, label: t(`chat.results.kinds.${value}`), ...(waits.value || failed.value ? {} : { count: found.value[value].length }) })))
const list = useTemplateRef<{ focus(id?: string): Promise<void> | void }>('list')
const query = computed(() => answer.value.text)

/** Another version of a file that was found, come to from its details, stands beside the list although the words do not find it. */
const elsewhere = computed(() => {
  const file = kind.value === 'files' && current.value !== undefined ? state.files[current.value] : undefined
  return file && found.value.files.some((each) => validOf(state, each).id === validOf(state, file).id) ? rowsOf.ofFile(file) : undefined
})
/** The row beside which its surroundings stand: the address says which, else the first one that has any. */
const marked = computed(() => rows.value.find(({ id }) => id === current.value) ?? elsewhere.value ?? rows.value.find((row) => row.kind !== 'recent'))
/** A past search has nothing around it: what stood there stays. */
const beside = ref<Row>()
watch(marked, (row) => { if (row?.kind !== 'recent') beside.value = row }, { immediate: true })
const place = computed<Place | undefined>(() => {
  const row = beside.value
  if (row?.kind === 'channel') return { conversation: row.id }
  const message = row?.kind === 'message' ? state.messages[row.id] : undefined
  return message && placeOf(message)
})

// ---- where a result leads ----
const leadsTo = (row: Row): RouteLocationRaw => {
  if (row.kind === 'message') return addressOf(placeOf(state.messages[row.id]!), row.id)
  return addressOf({ conversation: row.id })
}
const large = ref<Id>()
function open(row: Row): void {
  if (row.kind === 'recent') return void (text.value = row.title)
  if (looks.value) void quietly(() => rememberSearch({ text: answer.value.text }))
  if (row.kind === 'file') large.value = row.id
  else if (row.kind === 'person') void write(row.id)
  else void router.push(leadsTo(row))
}
/** The first press marks a row, and what is around it stands beside; another one, or Enter, leads there. */
let another = false
function choose(id: string | null | undefined): void {
  another = true
  queueMicrotask(() => { another = false })
  current.value = id ?? undefined
}
const press = (row: Row): void => { if (!another || alone.value || row.kind === 'recent') open(row) }
const join = (id: Id): void => void act(t('chat.channels.wasJoined', { name: words.where(id) }), () => joinChannel({ id }))

// ---- nothing found ----
const chips = computed(() => clauses.value.map((clause) => ({ key: clause.key, words: chipText(facets.value.find(({ key }) => key === clause.key)!, clause, t, locale.value) })))
/** The filter without which the most would be there. */
const costly = computed(() => {
  if (!nothing.value || kind.value !== 'messages') return undefined
  const most = costliestFilter(state, answer.value.text, answer.value.filters)
  const chip = most && chips.value.find(({ key }) => key === (most.filter === 'time' ? 'at' : most.filter))
  return most && chip && { key: chip.key, words: chip.words, found: most.found }
})
/** Nothing of this kind: the first of the others that has something. */
const others = computed(() => (nothing.value ? offered.value.find((each) => found.value[each].length > 0) : undefined))
/** Without a filter to blame it is the words: no message has all of them. */
const single = computed(() => (nothing.value && kind.value === 'messages' && costly.value === undefined ? eachWord(state, answer.value.text, answer.value.filters) : []))
const without = (key: string): void => { clauses.value = clauses.value.filter((clause) => clause.key !== key) }

// ---- keys ----
const bar = useTemplateRef<HTMLElement>('bar')
const field = (): HTMLInputElement | null | undefined => bar.value?.querySelector<HTMLInputElement>('input')
/** Back from a result one is at its row, else one begins to write; on a phone the keyboard would cover what was looked for last. */
onMounted(async () => {
  await nextTick()
  if (current.value !== undefined && rows.value.some(({ id }) => id === current.value)) void list.value?.focus(current.value)
  else if (!phone.value) field()?.focus()
})
/** From the words into what they found; whoever is faster than the answer gets there with it, unless they write on. */
async function enter(event: KeyboardEvent): Promise<void> {
  if (event.isComposing || event.target !== field()) return
  event.preventDefault()
  const typed = text.value
  // What still stands there after a refusal was found for other words.
  if (!await looking.settled()) return
  if (text.value !== typed || document.activeElement !== field()) return
  if (event.key === 'Enter' && looks.value) void quietly(() => rememberSearch({ text: typed }))
  if (rows.value.length > 0) list.value?.focus(alone.value ? undefined : marked.value?.id)
}
function leave(event: KeyboardEvent): void {
  if (event.target !== field()) return
  event.preventDefault()
  if (typeof history.state?.back === 'string') router.back()
  else void router.push({ name: 'catchUp' })
}
useShortcuts(() => t('chat.results.title'), () => [{ keys: '/', label: t('chat.results.field'), run: () => field()?.select() }])
</script>

<template>
  <Page width="fill" data-page="chat.search">
    <Panes ref="panes" remember="chat.search" :main="{ label: t('chat.results.title'), min: 26 }" :side="{ label: t('chat.results.around'), size: 28, min: 20, max: 44, folds: true, of: beside?.id, bare: place !== undefined && !nothing && !waits && !failed }">
      <template #main>
        <div class="search">
          <h1 class="ui-visually-hidden">{{ t('chat.results.title') }}</h1>
          <div ref="bar" class="bar" @keydown.down="enter" @keydown.enter="enter" @keydown.esc="leave">
            <FilterBar v-model:search="text" searchable :search-label="t('chat.results.field')" :total="found[kind].length" @clear="looking.clear">
              <FacetFilter v-model="clauses" :facets="facets" sync-query />
              <template v-if="looks && kind === 'messages'" #end>
                <Select class="order" :model-value="best ? 'best' : 'newest'" :options="[{ value: 'newest', label: t('chat.results.newest') }, { value: 'best', label: t('chat.results.best') }]" :aria-label="t('chat.results.order')" @update:model-value="best = $event === 'best'" />
              </template>
            </FilterBar>
          </div>
          <Tabs v-if="looks && offered.length > 1" v-model="kind" :items="tabs" :label="t('chat.results.show')" />
          <p class="ui-visually-hidden" role="status">{{ looks && !busy && !waits && !failed ? t('chat.results.count', found[kind].length) : '' }}</p>

          <EmptyState v-if="failed" class="none" kind="failed" :title="error"><template #action><Button @click="looking.retry">{{ t('ui.retry') }}</Button></template></EmptyState>
          <div v-else-if="nothing && !error" class="none">
            <EmptyState :query="query || undefined" :filters="chips.map((chip) => chip.words)" :title="others && query ? t(`chat.results.noneOf.${kind}`, { query }) : undefined">
              <template v-if="others" #action><Button @click="kind = others">{{ t(`chat.results.instead.${others}`, found[others].length) }}</Button></template>
              <template v-else-if="costly" #action><Button @click="without(costly.key)">{{ t('chat.results.without', { filter: costly.words, n: costly.found }, costly.found) }}</Button></template>
              <template v-else-if="single.length > 0" #action><Button v-for="{ word, found: n } in single" :key="word" @click="text = word">{{ t('chat.results.only', { word, n }, n) }}</Button></template>
              <template v-else-if="chips.length > 0" #action><Button @click="clauses = []">{{ t('chat.results.withoutAll') }}</Button></template>
            </EmptyState>
          </div>
          <ItemList
            v-else ref="list" class="rows" :label="looks ? t('chat.results.list') : t('chat.results.title')" :level="2" :of="`${looks} ${kind} ${best} ${query}`" :groups="waits || failed ? [] : groups" :model-value="alone ? null : marked?.id ?? null"
            :loading="waits || busy" :loading-rows="6" :error="error" @retry="looking.retry" @update:model-value="choose" @open="press" @keydown.esc.stop="field()?.focus()"
          >
            <template #empty><p class="hint">{{ t('chat.results.begin') }}</p></template>
            <template #lead="{ item }"><span v-if="item.file" class="thumb"><FilePicture :file="item.file" fills /></span><Avatar v-else-if="item.face" v-bind="item.face" size="sm" /><Icon v-else :name="item.sign!" /></template>
            <template #title="{ item }"><span class="by"><span class="named"><Marked :text="item.title" :query="item.kind === 'message' || item.kind === 'recent' ? '' : query" /></span><span v-if="item.place" class="place">{{ item.place }}</span></span></template>
            <template #text="{ item }"><span v-if="item.said" class="said"><Marked :text="item.said" :query="query" /></span></template>
          </ItemList>
          <p v-if="!looks && !waits && !phone" class="hint">{{ t('chat.results.hint') }}</p>
        </div>
        <FilesLarge v-model="large" :files="found.files.map(({ id }) => id)" :label="t('chat.nav.files')" />
        <FileDialogs :work="work" @added="current = $event" />
      </template>
      <template v-if="!alone" #side>
        <template v-if="!beside || nothing || waits || failed"><PaneHead :title="t('chat.results.around')" /><Skeleton v-if="waits" shape="row" :count="4" /><p v-else-if="!nothing && !failed" class="hint">{{ t('chat.results.aroundText') }}</p></template>
        <Excerpt v-else-if="place" :place="place" :message="beside.kind === 'message' ? beside.id : undefined" :query="query">
          <template #actions>
            <Button v-if="beside.kind === 'channel' && mayJoin(state, beside.id)" size="sm" data-action="joinChannel" @click="join(beside.id)">{{ t('chat.channels.join') }}</Button>
            <Button size="sm" :to="leadsTo(beside)" :aria-label="t('chat.talk.openIn', { place: words.where(place.conversation) })" @click="open(beside)">{{ t('chat.results.open') }}</Button>
          </template>
        </Excerpt>
        <template v-else-if="beside.file"><PaneHead :title="beside.title" /><FileDetails :file="state.files[beside.id]!" :work="work" @large="large = $event" @show="current = $event" /></template>
        <template v-else-if="beside.kind === 'person'"><PaneHead :title="beside.title" /><PersonDetails :person="state.people[beside.id]!" /></template>
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.search { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-3); }
/* Field, filters and order on one line, also beside an open pane. */
.bar :deep(.ui-filter-bar__search) { flex: 1 1 12rem; max-width: 40rem; }
.order { width: 10rem; }
/* The rows begin where the words of the field begin, their ground reaches to the edge of the pane. */
.rows { --ui-row-py: var(--ui-space-3); margin-inline: calc(-1 * var(--ui-space-4)); }
/* A place that takes a line of its own begins where the name does. */
.by { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--ui-space-2); }
.named { min-width: 0; overflow-wrap: anywhere; }
.place { max-width: 100%; color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
.said { display: -webkit-box; overflow: hidden; color: var(--ui-ink-2); line-height: 1.4; white-space: normal; text-wrap: pretty; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
.thumb { display: block; width: 2.25rem; height: 1.75rem; overflow: hidden; border-radius: var(--ui-radius-sm); }
.none { padding-block: var(--ui-space-4); }
.hint { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
