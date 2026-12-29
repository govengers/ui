<script setup lang="ts">
// Directory recipe (D126): people and places one knows by face or by name, as pictures under their
// letter, with a search, a way to every letter and one press to write to somebody. A list that is
// compared by columns is a ListPage. What it lists stands in customers.directory.ts.
import { computed, nextTick, onScopeDispose, ref, useId, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive, useLiveList } from '@/api/vue'
import Badge from '../../ui/Badge/Badge.vue'
import Banner from '../../ui/Banner/Banner.vue'
import Button from '../../ui/Button/Button.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Icon from '../../ui/Icon/Icon.vue'
import Input from '../../ui/Input/Input.vue'
import Kbd from '../../ui/Kbd/Kbd.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import Pagination from '../../ui/Pagination/Pagination.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import Tabs from '../../ui/Tabs/Tabs.vue'
import { useTab } from '../../ui/Tabs/tabs'
import { textIn, useAddress } from '../../ui/address'
import { fromQuery, labelOf, rangeToConditions } from '../../ui/blocks/RangePicker/range'
import { useFailure } from '../../ui/failure'
import { inSentence } from '../../ui/format'
import { errorText } from '../../ui/submit'
import { keepWay } from '../../ui/way'
import DirectoryEntry from './DirectoryEntry.vue'
import DirectoryLetters from './DirectoryLetters.vue'
import { customers } from './customers.directory'
import { grouped, type DirectoryOf } from './directory'
import { messages } from './messages'

const props = defineProps<{ /** What it lists; the customers unless another one is given. */ of?: DirectoryOf | undefined }>()
const of = props.of ?? customers

const { t, locale } = useI18n({ useScope: 'global', messages })
const word = (key: string, values: Record<string, unknown> = {}): string => t(`${of.page}.${key}`, values)
const router = useRouter()
const root = useTemplateRef<InstanceType<typeof Page>>('root')

// ---- what is asked for stands in the address: a link, a reload and the way back find the same cards ----
const { query, write } = useAddress()
const all = 'all'
const view = useTab('tab', [all, ...(of.views?.values ?? [])])
const search = computed(() => textIn(query.value, 'search') ?? '')
const pageAsked = computed(() => Math.max(1, Math.trunc(Number(textIn(query.value, 'page'))) || 1))
/** What stands in the field; the list follows 200 ms after the last key. */
const typed = ref(search.value)
let resting: ReturnType<typeof setTimeout> | undefined
function ask(text: string): void {
  clearTimeout(resting)
  write({ search: text.trim() || undefined, page: undefined })
}
watch(typed, (text) => {
  clearTimeout(resting)
  if (text.trim() !== search.value) resting = setTimeout(() => ask(text), 200)
})
watch(search, (text) => { if (text !== typed.value.trim()) typed.value = text })
onScopeDispose(() => clearTimeout(resting))

/** A period comes with a link only, as from the figure of a start page (`?createdAt=thisMonth`), and is taken away here. */
const period = computed(() => (of.added === undefined ? undefined : fromQuery(textIn(query.value, of.added))))
const periodName = computed(() => {
  if (!period.value) return undefined
  const days = labelOf(period.value, t, locale.value)
  // "New: this month", but "New: Dec 1 – 14".
  return word('added', { period: period.value.calendar ? inSentence(days, locale.value) : days })
})
/** So does a word that records carry (`?tags=priority`). */
const tag = computed(() => (of.tagged === undefined ? undefined : textIn(query.value, of.tagged) || undefined))
function release(key: string): void {
  write({ [key]: undefined, page: undefined })
  // The cross goes with what it stood on: on to what leads through all of them.
  void nextTick(() => (root.value?.$el as HTMLElement | undefined)?.querySelector<HTMLElement>('input[name="search"]')?.focus())
}

const within = computed(() => [...(period.value ? rangeToConditions(of.added!, period.value) : []), ...(tag.value === undefined ? [] : [{ field: of.tagged!, op: 'hasAny', value: [tag.value] }])])
const asked = (conditions: unknown[]) => ({ ...(search.value === '' ? {} : { search: search.value }), ...(conditions.length === 0 ? {} : { where: { and: conditions } }) })
const filter = computed(() => asked([...within.value, ...(view.value === all ? [] : [{ field: of.views!.field, op: 'eq', value: view.value }])]))

// ---- the records: a hundred at a time, which is a whole directory for most ----
const size = 100
const list = useLiveList(of.list, { filter: filter.value, sort: of.sort, limit: size })
const { items, error, loading, stale, retry } = list
const { failure, trying } = useFailure(list)
const total = computed(() => list.total.value ?? 0)
list.page.value = pageAsked.value
watch(filter, value => (list.filter.value = value))
watch(pageAsked, value => (list.page.value = value))
const turn = (page: number): void => { write({ page: page === 1 ? undefined : String(page) }); scrollTo({ top: 0, behavior: 'instant' }) }

if (of.way !== undefined) {
  const { way } = of
  const route = useRoute()
  const { path } = route
  watch([items, list.total, stale, () => route.fullPath], () => {
    // On the way out the address is that of the next page already.
    if (stale.value || error.value || route.path !== path) return
    keepWay(way, { address: route.fullPath, ids: items.value.map(({ id }) => id), before: (list.page.value - 1) * size, total: list.total.value ?? null, size, query: { filter: filter.value, sort: of.sort } })
  }, { flush: 'post', immediate: true })
}

const counts = of.views && useLive(of.views.counts, () => ({ field: of.views!.field, ...(search.value === '' && within.value.length === 0 ? {} : { filter: asked(within.value) }) }))
const countOf = (value?: string): number | undefined => counts?.data.value?.filter(entry => value === undefined || entry.value === value).reduce((sum, { count }) => sum + count, 0)
const tabs = computed(() => [
  { value: all, label: word('all'), count: countOf() },
  ...(of.views?.values ?? []).map(value => ({ value, label: of.views!.label(value, t), count: countOf(value) })),
])

/** Nothing there at all: nothing to search or to divide, and one button, in the middle of the page. */
const firstUse = computed(() => !loading.value && !error.value && items.value.length === 0 && search.value === '' && view.value === all && within.value.length === 0)

const id = useId()
const groups = computed(() => grouped(items.value, of.groupOf).map((group, index) => ({ ...group, id: `${id}-${index}` })))
/** Cards run on from letter to letter, the first of each has its letter cut into its corner; a word stands over cards of its own. */
const heads = computed(() => (groups.value.every(({ key }) => key.length === 1) ? 'letter' : 'word'))
const entryOf = (item: unknown) => of.entry(item, t, locale.value, view.value === all ? undefined : view.value)

// ---- one left: Enter opens it ----
const single = computed(() => (search.value !== '' && !stale.value && items.value.length === 1 ? entryOf(items.value[0]) : undefined))
let opens = false
function enter(event: KeyboardEvent): void {
  // The Enter that ends a word of an input method is not meant for the page.
  if (event.isComposing || typed.value.trim() === '') return
  if (typed.value.trim() !== search.value) ask(typed.value)
  opens = true
  void nextTick(openSingle)
}
function openSingle(): void {
  if (!opens || stale.value || typed.value.trim() !== search.value) return
  opens = false
  if (single.value) void router.push(single.value.to)
}
watch([items, stale], openSingle, { flush: 'post' })
watch(typed, () => (opens = false), { flush: 'sync' })

function clear(): void {
  typed.value = ''
  clearTimeout(resting)
  write({ search: undefined, tab: undefined, page: undefined, ...Object.fromEntries([of.added, of.tagged].flatMap(key => (key === undefined ? [] : [[key, undefined]]))) })
}

// ---- a new one: the page goes to its card, out of whatever would hide it ----
const creating = ref(false)
const fresh = ref<string>()
let arriving = false
let since = 0
let looking: ReturnType<typeof setTimeout> | undefined
function created(id: string, name?: string): void {
  if (search.value !== '' || view.value !== all || within.value.length > 0) clear()
  fresh.value = id
  arriving = true
  since = performance.now()
  void nextTick(showFresh)
  clearTimeout(looking)
  // Of more than one page this may be another one than its own: once the server has answered the page looks for its name.
  looking = setTimeout(() => {
    if (name === undefined || cardOf(id)) return
    arriving = true
    typed.value = name
  }, 800)
}
onScopeDispose(() => clearTimeout(looking))
const cardOf = (id: string) => (root.value?.$el as HTMLElement | undefined)?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)
/** Also a moment later: the answer of the server may put the card in another place, and a moved card loses the focus. */
function showFresh(): void {
  const card = fresh.value === undefined ? undefined : cardOf(fresh.value)
  if (!card || !(arriving || (performance.now() - since < 2000 && document.activeElement === document.body))) return
  arriving = false
  card.querySelector('a')?.focus({ preventScroll: true })
  card.scrollIntoView({ block: 'center', behavior: 'instant' })
}
watch(items, showFresh, { flush: 'post' })
</script>

<template>
  <Page ref="root" :data-page="of.page" class="directory" :data-shape="of.shape">
    <PageHeader :title="word('title')">
      <template v-if="of.create && !firstUse" #actions>
        <Button variant="primary" :data-action="of.create.action" @click="creating = true"><template #icon><Icon name="plus" /></template>{{ word('create') }}</Button>
      </template>
      <template v-if="of.views && !firstUse" #tabs><Tabs v-model="view" :items="tabs" :label="word('views')" @update:model-value="write({ page: undefined })" /></template>
    </PageHeader>

    <div v-if="!firstUse" class="directory__tools" role="search">
      <Input v-model="typed" type="search" name="search" class="directory__search" :placeholder="word('search')" :aria-label="word('search')" @keydown.enter.prevent="enter" />
      <Badge v-if="periodName" removable class="directory__period" @remove="release(of.added!)">{{ periodName }}</Badge>
      <Badge v-if="tag" removable class="directory__period" @remove="release(of.tagged!)">{{ tag }}</Badge>
      <p v-if="single" class="directory__opens" role="status"><Kbd keys="enter" /> {{ word('opens', { name: single.name }) }}</p>
      <div v-else-if="groups.length > 1" class="directory__letters"><DirectoryLetters :heads="groups" :label="word('letters')" /></div>
    </div>

    <Banner :open="failure !== undefined && items.length > 0" variant="danger">
      {{ errorText(failure, t) }}
      <template #action><Button size="sm" :loading="trying" @click="retry()">{{ t('ui.retry') }}</Button></template>
    </Banner>
    <EmptyState v-if="error && items.length === 0" kind="failed" :title="word('failed')" :description="errorText(error, t)">
      <template #action><Button @click="retry()">{{ t('ui.retry') }}</Button></template>
    </EmptyState>
    <Skeleton v-else :loading="loading">
      <template #shape>
        <div class="directory__list">
          <div class="directory__cards">
            <div v-for="n in of.shape === 'face' ? 14 : 10" :key="n" class="directory__blank"><Skeleton shape="rect" class="directory__blank-picture" height="auto" /><div class="directory__blank-words"><Skeleton :lines="2" /></div></div>
          </div>
        </div>
      </template>
      <EmptyState v-if="items.length === 0 && !firstUse" :query="search" :filters="[...(view === all ? [] : [of.views!.label(view, t)]), ...(periodName ? [periodName] : []), ...(tag ? [tag] : [])]">
        <template #action><Button @click="clear">{{ t(view === all && within.length === 0 ? 'ui.clearSearch' : 'ui.clearFilters') }}</Button></template>
      </EmptyState>
      <EmptyState v-else-if="firstUse" kind="first-use" :title="word('firstUse')" :description="word('firstUseHint')">
        <template v-if="of.create" #action><Button variant="primary" :data-action="of.create.action" @click="creating = true">{{ word('create') }}</Button></template>
      </EmptyState>
      <div v-else class="directory__list"><div class="directory__flow" :data-heads="heads" :aria-busy="stale || undefined">
        <section v-for="group in groups" :key="group.key" class="directory__group" :aria-labelledby="group.id">
          <h2 v-if="heads === 'word'" :id="group.id" class="directory__head" tabindex="-1">{{ group.key }}</h2>
          <ul class="directory__cards">
            <li v-for="(item, index) in group.items" :key="item.id" :data-id="item.id" :data-fresh="item.id === fresh || undefined">
              <h2 v-if="heads === 'letter' && index === 0" :id="group.id" class="directory__letter" tabindex="-1">{{ group.key }}</h2>
              <DirectoryEntry :entry="entryOf(item)" :shape="of.shape" :write-label="word('write', { name: entryOf(item).person?.name ?? entryOf(item).name })" />
            </li>
          </ul>
        </section>
      </div></div>
    </Skeleton>

    <Pagination v-if="total > size" :page="pageAsked" :page-size="size" :page-sizes="[size]" :total="total" :noun="t(`${of.page}.noun`, total)" :loading="stale" @update:page="turn" />
    <component :is="of.create.dialog" v-if="of.create" v-model="creating" @created="created" />
  </Page>
</template>

<style scoped src="./Directory.css"></style>
