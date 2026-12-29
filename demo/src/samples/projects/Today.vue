<script setup lang="ts">
// Today: what others wait for, the oldest first, then the person's own work. The entry stands beside
// the list and is answered there; the next one takes its place, with its answers where the last one's
// were. Without room for both, an entry is a page of its own.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import Banner from '../../../../ui/Banner/Banner.vue'
import Button from '../../../../ui/Button/Button.vue'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Page from '../../../../ui/Page/Page.vue'
import PageHeader from '../../../../ui/PageHeader/PageHeader.vue'
import { useNow } from '../../../../ui/now'
import { useShortcuts } from '../../../../ui/shortcuts'
import { toast } from '../../../../ui/Toast/toast'
import { useCommands } from './commands'
import { takenBack, useTalk } from './issue/talk'
import { useRoom } from './room'
import { useNewIssue } from './newIssue'
import Coming from './today/Coming.vue'
import DatesPane from './today/DatesPane.vue'
import { aboutOf, after, itemsOf, type Item } from './today/items'
import QuestionPane from './today/QuestionPane.vue'
import ReportPane from './today/ReportPane.vue'
import ReviewPane from './today/ReviewPane.vue'
import { provideShown } from './today/shown'
import TodayList from './today/TodayList.vue'
import WorkPane from './today/WorkPane.vue'
import { live } from './world'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const { explain } = useCommands()
const create = useNewIssue()
const { data: today, error, retry } = useLive(live.today)

const items = computed(() => (today.value ? itemsOf(today.value) : []))
const keyed = (key: unknown, among: readonly Item[] = items.value): Item | undefined => among.find((item) => item.key === key)

const page = useTemplateRef<HTMLElement>('page')
const list = useTemplateRef<HTMLElement>('list')
const beside = useTemplateRef<HTMLElement>('beside')
/** There is room for the list and the entry; else one of them is the page. */
const both = useRoom(page, 44)

/** What takes the place of an entry that was answered. */
const next = ref<string>()
/** The one the address names; without room for the list beside it, nothing else is on the page. */
const asked = computed(() => keyed(route.query['item']) ?? (both.value ? keyed(next.value) : undefined))
const current = computed(() => asked.value ?? items.value[0])
const talk = useTalk()
provideShown({ isShown: () => both.value || asked.value !== undefined, arrived: () => next.value !== undefined })

const focusEntry = (): void => beside.value?.querySelector('h2')?.focus({ preventScroll: true })
const focusRow = (key = current.value?.key): void => list.value?.querySelector<HTMLElement>(`[data-row="${key}"]`)?.focus()

/** Beside the list only the entry changes; without room it is a page that Back leaves. */
async function show(key: string): Promise<void> {
  next.value = undefined
  // From one entry to the next is no step for Back, which leads to the list, or to where somebody came from.
  await (both.value || asked.value !== undefined ? router.replace : router.push)({ query: { item: key } })
  if (!both.value) focusEntry()
}
async function move(step: 1 | -1): Promise<void> {
  // Alone on the page the list has no entry that is open: it goes on from the row that has the focus.
  const from = both.value || asked.value ? current.value?.key : (document.activeElement as HTMLElement | null)?.dataset['row']
  const to = items.value[from === undefined ? 0 : items.value.findIndex(({ key }) => key === from) + step]
  if (to === undefined) return
  if (!both.value && !asked.value) return focusRow(to.key)
  await show(to.key)
  await nextTick()
  if (both.value) focusRow()
}
/** To the list, whatever page somebody came from; as a step back where that is the one before. */
function leave(): void {
  const before = window.history.state?.back as unknown
  const last = typeof before === 'string' ? router.resolve(before) : undefined
  if (last !== undefined && last.name === route.name && last.query['item'] === undefined) router.back()
  else void router.replace({ query: {} })
}
watch(asked, async (now, before) => {
  if (now !== undefined || before === undefined || both.value) return
  await nextTick()
  focusRow(keyed(before.key) ? before.key : undefined)
})

// An answered entry leaves the list: the next one takes its place in the same frame, and the focus
// goes along. Taken back, it stands there again with the words that were typed. Where a colleague's work
// took it away, what is open stays the same issue as long as something is said about it here.
const left = new Set<string>()
watch(items, async (now, before) => {
  const has = (items: readonly Item[], key: string | undefined): boolean => items.some((item) => item.key === key)
  const key = (route.query['item'] as string | undefined) ?? next.value ?? before[0]?.key
  const returned = now.find((item) => left.has(item.key) && !has(before, item.key))
  if (returned) {
    next.value = returned.key
    left.delete(returned.key)
    takenBack(talk.of(aboutOf(returned)), returned.request?.at)
  } else {
    if (key === undefined || !has(before, key) || has(now, key)) return
    next.value = after(before, now, key)
    left.add(key)
    const gone = keyed(key, before)
    if (gone?.section === 'blocked') toast({ message: t('projects.today.free', { issue: gone.issue!.id }) })
  }
  const [inEntry, inList] = [beside, list].map((part) => part.value?.contains(document.activeElement) === true)
  if (route.query['item'] !== undefined) void router.replace({ query: has(now, next.value) ? { item: next.value } : {} })
  await nextTick()
  if (inEntry) focusEntry()
  else if (inList) focusRow()
}, { flush: 'sync' })

/** The arrows go down the list, but scroll the entry when the focus is in it. */
const also = <Arrow extends 'arrowdown' | 'arrowup'>(arrow: Arrow): Arrow[] => (beside.value?.contains(document.activeElement) ? [] : [arrow])
useShortcuts(() => t('projects.nav.today'), () => [
  { keys: ['j', ...also('arrowdown')], label: t('projects.today.nextKey'), run: () => void move(1), repeat: true },
  { keys: ['k', ...also('arrowup')], label: t('projects.today.previousKey'), run: () => void move(-1), repeat: true },
])

const minute = useNow()
const date = computed(() => new Intl.DateTimeFormat(locale.value, { weekday: 'long', day: 'numeric', month: 'long' }).format(minute.value))
const headline = computed(() => {
  const count = today.value?.requests.length ?? 0
  return count === 0 ? t('projects.today.waitingNone') : count === 1 ? t('projects.today.waitingOne') : t('projects.today.waiting', { number: count < 10 ? t(`projects.numbers.${count}`) : count })
})
</script>

<template>
  <Page width="fill" data-page="today">
    <PageHeader v-if="both || !asked" :title="today ? headline : t('projects.nav.today')" :subtitle="date" :loading="!today && !error" />
    <h1 v-else class="ui-visually-hidden">{{ t('projects.nav.today') }}</h1>

    <Banner v-if="error" variant="danger">{{ explain(error) }}<template #action><Button size="sm" @click="retry()">{{ t('ui.retry') }}</Button></template></Banner>
    <EmptyState v-else-if="today && !current" kind="all-clear" :title="t('projects.today.emptyTitle')" :description="t('projects.today.emptyText')">
      <template #action><Button data-action="createIssue" @click="create()"><template #icon><Icon name="plus" /></template>{{ t('projects.frame.newIssue') }}</Button></template>
    </EmptyState>

    <div v-show="!error && (!today || current)" ref="page" class="today">
      <div class="regions" :data-both="both || undefined">
        <div ref="list" class="list" :data-hidden="(!both && !!asked) || undefined">
          <TodayList v-if="today" :today="today" :items="items" :current="both ? current?.key : undefined" @pick="show" />
          <Coming v-else part="list" />
        </div>

        <section ref="beside" class="beside" :data-hidden="(!both && !asked) || undefined" :aria-label="t('projects.today.pane')">
          <Button v-if="!both" class="back" variant="ghost" @click="leave"><template #icon><Icon name="arrow-left" /></template>{{ t('projects.today.back') }}</Button>
          <div v-if="current && today" :key="current.key" class="entry" :data-arrives="current.key === next || undefined">
            <ReviewPane v-if="current.request?.kind === 'review'" :request="current.request" :record="today.records[current.request.issue]!" />
            <DatesPane v-else-if="current.request?.kind === 'dates'" :request="current.request" :proposal="today.dates[current.request.proposal]!" />
            <ReportPane v-else-if="current.request?.kind === 'report'" :record="today.records[current.request.issue]!" />
            <QuestionPane v-else-if="current.request?.kind === 'question'" :request="current.request" :record="today.records[current.request.issue]!" />
            <WorkPane v-else-if="current.issue" :record="today.records[current.issue.id]!" />
          </div>
          <Coming v-else part="entry" />
        </section>
      </div>
    </div>
  </Page>
</template>

<style scoped>
/* The page stands; the list and the matter of the entry scroll. */
.today { --ui-pane-p: var(--ui-space-6); container: today / inline-size; max-width: 100rem; }
.regions { display: grid; grid-template-rows: minmax(0, 1fr); gap: var(--ui-page-p); height: 100%; }
.regions[data-both] { grid-template-columns: clamp(17rem, 38%, 26rem) minmax(0, 1fr); }
/* One at a time: both keep their place and how far they were scrolled. */
.regions:not([data-both]) { grid-template-columns: minmax(0, 1fr); }
.regions:not([data-both]) > * { grid-area: 1 / 1; }
[data-hidden] { visibility: hidden; opacity: 0; } /* a ticked Checkbox shows its tick in a hidden parent */

.list { min-width: 0; overflow-y: auto; }
.beside { display: flex; flex-direction: column; min-width: 0; min-height: 0; border: var(--ui-border-width) solid var(--ui-card-line); border-radius: var(--ui-radius-card); background: var(--ui-card-ground); box-shadow: var(--ui-card-shadow); overflow: clip; }
.beside > :last-child { flex: 1; min-height: 0; }
.back { align-self: start; margin: var(--ui-space-2) 0 calc(var(--ui-space-3) * -1) var(--ui-space-2); }

/* The entry rises where the answered one stood; the foot with the answers stays. */
.entry[data-arrives] :deep(:is(header, .matter > *)) { animation: rise var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes rise { from { opacity: 0; translate: 0 var(--ui-travel); } }

/* On a phone the entry is the page: no card in a page. */
@container today (max-width: 30rem) {
  .regions { --ui-pane-p: var(--ui-page-p); }
  .regions:not([data-both]) > .beside { margin: calc(var(--ui-page-p) * -1); border: 0; border-radius: 0; box-shadow: none; }
}
</style>
