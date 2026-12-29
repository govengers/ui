<script setup lang="ts">
// Directory recipe (D126): people and places one knows by face or by name, as pictures under their
// letter, with a search, a way to every letter and one press to write to somebody. A list that is
// compared by columns is a ListPage. What it lists stands in customers.directory.ts.
import { computed, nextTick, onScopeDispose, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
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
import { toast } from '../../ui/Toast/toast'
import { textIn, useAddress } from '../../ui/address'
import { dayOf } from '../../ui/dates'
import { fromQuery, labelOf, rangeToConditions } from '../../ui/blocks/RangePicker/range'
import { useFailure } from '../../ui/failure'
import { formatNumber, inSentence } from '../../ui/format'
import { useNow } from '../../ui/now'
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
const now = useNow()
/** A page that stays open over midnight goes on to the day, and to the month, that begins. */
const today = computed(() => dayOf(now.value))
const period = computed(() => (of.added === undefined ? undefined : fromQuery(textIn(query.value, of.added), today.value)))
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
  void nextTick(toSearch)
}
const toSearch = (): void => (root.value?.$el as HTMLElement | undefined)?.querySelector<HTMLElement>('input[name="search"]')?.focus()

const within = computed(() => [...(period.value ? rangeToConditions(of.added!, period.value) : []), ...(tag.value === undefined ? [] : [{ field: of.tagged!, op: 'hasAny', value: [tag.value] }])])
const asked = (conditions: unknown[]) => ({ ...(search.value === '' ? {} : { search: search.value }), ...(conditions.length === 0 ? {} : { where: { and: conditions } }) })
const filter = computed(() => asked([...within.value, ...(view.value === all ? [] : [{ field: of.views!.field, op: 'eq', value: view.value }])]))

// ---- the records: a hundred at a time, which is a whole directory for most ----
const size = 100
const list = useLiveList(of.list, { filter: filter.value, sort: of.sort, limit: size })
const { items, error, loading, stale, retry } = list
const { failure, trying } = useFailure(list)
const total = computed(() => list.total.value ?? 0)
const pages = computed(() => list.pages.value ?? 1)
/** How many the server gives to a page: fewer than were asked for where its limit is lower. Every page but the last is full, and the last one stands behind the full ones. */
const per = ref(size)
list.page.value = pageAsked.value
watch([filter, pageAsked], ([value]) => {
  list.filter.value = value
  // Another question begins at its first page; an address can ask for another one of it, on the way back for example.
  void nextTick(() => (list.page.value = pageAsked.value))
})
/** On the next page one reads on at its first card: the pager that was pressed is far below it. */
let turned: Element | null = null
function turn(page: number): void {
  write({ page: page === 1 ? undefined : String(page) })
  scrollTo({ top: 0, behavior: 'instant' })
  turned = document.activeElement
}
watch([items, stale], () => {
  if (turned === null || stale.value) return
  if ([turned, document.body].includes(document.activeElement as HTMLElement)) document.getElementById(groups.value[0]?.id ?? '')?.focus({ preventScroll: true })
  turned = null
}, { flush: 'post' })

if (of.way !== undefined) {
  const { way } = of
  const route = useRoute()
  const { path } = route
  watch([items, list.total, stale, () => route.fullPath], () => {
    // On the way out the address is that of the next page already.
    if (stale.value || error.value || route.path !== path) return
    keepWay(way, { address: route.fullPath, ids: items.value.map(({ id }) => id), before: (list.page.value - 1) * per.value, total: list.total.value ?? null, size: per.value, query: { filter: filter.value, sort: of.sort } })
  }, { flush: 'post', immediate: true })
}

const counts = of.views && useLive(of.views.counts, () => ({ field: of.views!.field, ...(search.value === '' && within.value.length === 0 ? {} : { filter: asked(within.value) }) }))
const countOf = (value?: string): number | undefined => counts?.data.value?.filter(entry => value === undefined || entry.value === value).reduce((sum, { count }) => sum + count, 0)
const tabs = computed(() => [
  { value: all, label: word('all'), count: countOf() },
  ...(of.views?.values ?? []).map(value => ({ value, label: of.views!.label(value, t), count: countOf(value) })),
])

/** What the cards on screen, or that there are none, belong to: while another question is on its way that is still the one before. */
const answered = shallowRef({ search: search.value, view: view.value, filters: [] as string[], total: 0 })
watch([items, list.total, stale, loading, error], () => {
  if (loading.value || stale.value || error.value) return
  answered.value = { search: search.value, view: view.value, filters: [...(view.value === all ? [] : [of.views!.label(view.value, t)]), ...(periodName.value ? [periodName.value] : []), ...(tag.value ? [tag.value] : [])], total: total.value }
  // Past the last page, by an old link or because its last card has gone: on to the page that is the last one now.
  if (items.value.length === 0) return total.value > 0 ? write({ page: pages.value > 1 ? String(pages.value) : undefined }) : undefined
  if (pages.value > 1) per.value = pageAsked.value < pages.value ? items.value.length : Math.round((total.value - items.value.length) / (pageAsked.value - 1))
}, { immediate: true })
const empty = computed(() => items.value.length === 0 && answered.value.total === 0)
/** Nothing there at all: nothing to search or to divide, and one button, in the middle of the page. */
const firstUse = computed(() => !loading.value && !error.value && empty.value && answered.value.search === '' && answered.value.filters.length === 0)

const id = useId()
const groups = computed(() => grouped(items.value, of.groupOf).map((group, index) => ({ ...group, id: `${id}-${index}` })))
/** Cards run on from letter to letter, the first of each has its letter cut into its corner; a word stands over cards of its own. */
const heads = computed(() => (groups.value.every(({ key }) => key.length === 1) ? 'letter' : 'word'))
/** In the tab one is in; while the cards of the one before are still there, each says all there is to be known about it. */
const told = computed(() => (view.value === all || view.value !== answered.value.view ? undefined : view.value))
const entryOf = (item: unknown) => of.entry(item, t, locale.value, told.value)

// ---- one left: Enter opens it, as long as somebody waits for it in the field ----
const single = computed(() => (search.value !== '' && !stale.value && total.value === 1 && items.value.length === 1 ? entryOf(items.value[0]) : undefined))
const found = computed(() => (search.value === '' || stale.value || loading.value || error.value || single.value ? '' : t('ui.resultCount', { n: formatNumber(total.value, locale.value) }, total.value)))
let opens = false
function enter(event: KeyboardEvent): void {
  // The Enter that takes a word an input method offers is not for the page.
  if (event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  if (typed.value.trim() === '') return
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
/** The button goes with what it stood under. */
function startOver(): void {
  clear()
  void nextTick(toSearch)
}

// ---- a new one: the page goes to its card; where a search, a tab or another page hides it, what one had asked for stays and a toast leads to it ----
const creating = ref(false)
const fresh = ref<string>()
let arriving = false
let since = 0
let settling: ReturnType<typeof setTimeout> | undefined
onScopeDispose(() => clearTimeout(settling))
function created(item: { id: string }): void {
  fresh.value = item.id
  // A search or a tab may not want it: then its card is only there until the server has said so.
  arriving = answered.value.search === '' && answered.value.filters.length === 0
  since = performance.now()
  void nextTick(showFresh)
  // For a second the runtime shows what a call made, whether it belongs there or not.
  clearTimeout(settling)
  settling = setTimeout(() => tellElsewhere(item), 1200)
}
function tellElsewhere(item: { id: string }): void {
  if (items.value.some(({ id }) => id === item.id)) return
  arriving = false
  const { name, to } = entryOf(item)
  toast({ message: word('created', { name }), variant: 'success', action: { label: word('open'), run: () => void router.push(to) } })
  if (document.activeElement === document.body) toSearch()
}
/** Also a moment later: the answer of the server may put the card in another place, and a moved card loses the focus. */
function showFresh(): void {
  const card = fresh.value === undefined ? undefined : (root.value?.$el as HTMLElement | undefined)?.querySelector<HTMLElement>(`[data-id="${CSS.escape(fresh.value)}"]`)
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
      <Input v-model="typed" type="search" name="search" class="directory__search" :placeholder="word('search')" :aria-label="word('search')" @keydown.enter="enter" @focusout="opens = false" />
      <Badge v-if="periodName" removable class="directory__period" @remove="release(of.added!)">{{ periodName }}</Badge>
      <Badge v-if="tag" removable class="directory__period" @remove="release(of.tagged!)">{{ tag }}</Badge>
      <!-- The cards change under the field that has the focus. With one left the line beside it is read out. -->
      <p class="ui-visually-hidden" role="status">{{ found }}</p>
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
    <Skeleton v-else :loading="loading || (items.length === 0 && total > 0)">
      <template #shape>
        <div class="directory__list">
          <div class="directory__cards">
            <div v-for="n in of.shape === 'face' ? 14 : 10" :key="n" class="directory__blank"><Skeleton shape="rect" class="directory__blank-picture" height="auto" /><div class="directory__blank-words"><Skeleton :lines="2" /></div></div>
          </div>
        </div>
      </template>
      <EmptyState v-if="empty && !firstUse" :query="answered.search" :filters="answered.filters">
        <template #action><Button @click="startOver">{{ t(answered.filters.length === 0 ? 'ui.clearSearch' : answered.search === '' ? 'ui.clearFilters' : 'ui.clearBoth') }}</Button></template>
      </EmptyState>
      <EmptyState v-else-if="firstUse" kind="first-use" :title="word('firstUse')" :description="word('firstUseHint')">
        <template v-if="of.create" #action><Button variant="primary" :data-action="of.create.action" @click="creating = true"><template #icon><Icon name="plus" /></template>{{ word('create') }}</Button></template>
      </EmptyState>
      <div v-else class="directory__list"><div class="directory__flow" :data-heads="heads" :aria-busy="stale || undefined">
        <section v-for="group in groups" :key="group.key" class="directory__group" :aria-labelledby="group.id">
          <h2 v-if="heads === 'word'" :id="group.id" class="directory__head" tabindex="-1">{{ group.key }}</h2>
          <ul class="directory__cards">
            <li v-for="(item, index) in group.items" :key="item.id" :data-id="item.id" :data-fresh="item.id === fresh || undefined">
              <h2 v-if="heads === 'letter' && index === 0" :id="group.id" class="directory__letter" tabindex="-1">{{ group.key }}</h2>
              <DirectoryEntry :entry="entryOf(item)" :shape="of.shape" :write-label="word('write', { name: entryOf(item).name, address: entryOf(item).email })" />
            </li>
          </ul>
        </section>
      </div></div>
    </Skeleton>

    <Pagination v-if="pages > 1" :page="pageAsked" :page-size="per" :page-sizes="[per]" :total="total" :noun="t(`${of.page}.noun`, total)" :loading="stale" @update:page="turn" />
    <component :is="of.create.dialog" v-if="of.create" v-model="creating" @created="created" />
  </Page>
</template>

<style scoped src="./Directory.css"></style>
