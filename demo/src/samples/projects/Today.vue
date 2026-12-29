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
import Panes, { type PaneName } from '../../../../ui/Panes/Panes.vue'
import { useNow } from '../../../../ui/now'
import { toast } from '../../../../ui/Toast/toast'
import { useCommands } from './commands'
import { takenBack, useTalk } from './issue/talk'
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
const keyed = (key: unknown): Item | undefined => items.value.find((item) => item.key === key)
const has = (among: readonly Item[], key: unknown): boolean => among.some((item) => item.key === key)

const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
/** No room for the list and the entry: one of them is the page. */
const single = computed(() => panes.value?.room === 'narrow')

/** The one the address names. */
const asked = computed(() => keyed(route.query['item']))
/** An entry is open, not the list: also while the one a link names is still being read. */
const isOpen = computed(() => asked.value !== undefined || (today.value === undefined && route.query['item'] !== undefined))
/** What is open, whatever comes or goes around it. */
const kept = ref<string>()
const current = computed(() => asked.value ?? keyed(kept.value) ?? items.value[0])
watch(() => current.value?.key, (key) => { if (key !== undefined) kept.value = key }, { immediate: true })
/** The one that came by itself, to the place of an answered one. */
const came = ref<string>()
const talk = useTalk()
provideShown({ isShown: () => !single.value || asked.value !== undefined, arrived: () => came.value !== undefined && came.value === current.value?.key })

/** Beside the list only the entry changes. Without room a row is a link to its page, which Back leaves. */
const chosen = computed({
  get: () => (single.value ? null : current.value?.key ?? null),
  set: (key) => {
    if (single.value || key === null || key === current.value?.key) return
    came.value = undefined
    void router.replace({ query: { item: key } })
  },
})
/** To the list, whatever page somebody came from; as a step back where that is the one before. */
function leave(): void {
  const before = window.history.state?.back as unknown
  const last = typeof before === 'string' ? router.resolve(before) : undefined
  if (last !== undefined && last.name === route.name && last.query['item'] === undefined) router.back()
  else void router.replace({ query: {} })
}
const pane = computed<PaneName>({ get: () => (single.value && !isOpen.value ? 'list' : 'main'), set: (to) => { if (single.value && to === 'list') leave() } })
const list = useTemplateRef<{ focus: (key?: string) => void }>('list')
// Back in the list one stands at the entry one comes from, also when a link had opened it.
watch(asked, async (now, before) => {
  if (now !== undefined || before === undefined || !single.value) return
  await nextTick()
  await nextTick()
  list.value?.focus(keyed(before.key)?.key)
}, { flush: 'post' })

// An answered entry leaves the list: the next one takes its place in the same frame. Taken back, it stands there
// again with the words that were typed. Where a colleague's work took it away, what is open stays the same issue as
// long as something is said about it here.
const left = new Set<string>()
watch(items, (now, before) => {
  const named = route.query['item']
  const key = [named, kept.value, before[0]?.key].find((key) => has(before, key)) as string | undefined
  const returned = now.find((item) => left.has(item.key) && !has(before, item.key))
  if (returned) {
    left.delete(returned.key)
    kept.value = came.value = returned.key
    takenBack(talk.of(aboutOf(returned)), returned.request?.at)
  } else {
    if (key === undefined || has(now, key)) return
    left.add(key)
    kept.value = came.value = after(before, now, key)
    const gone = before.find((item) => item.key === key)
    if (gone?.section === 'blocked') toast({ message: t('projects.today.free', { issue: gone.issue!.id }) })
  }
  if (named !== undefined) void router.replace({ query: has(now, kept.value) ? { item: kept.value } : {} })
}, { flush: 'sync' })

const minute = useNow()
const date = computed(() => new Intl.DateTimeFormat(locale.value, { weekday: 'long', day: 'numeric', month: 'long' }).format(minute.value))
const headline = computed(() => {
  const count = today.value?.requests.length ?? 0
  return count === 0 ? t('projects.today.waitingNone') : count === 1 ? t('projects.today.waitingOne') : t('projects.today.waiting', { number: count < 10 ? t(`projects.numbers.${count}`) : count })
})
</script>

<template>
  <Page width="fill" data-page="today">
    <PageHeader :title="today ? headline : t('projects.nav.today')" :subtitle="date" :loading="!today && !error" />

    <Banner v-if="error" variant="danger">{{ explain(error) }}<template #action><Button size="sm" @click="retry()">{{ t('ui.retry') }}</Button></template></Banner>
    <EmptyState v-else-if="today && !current" kind="all-clear" :title="t('projects.today.emptyTitle')" :description="t('projects.today.emptyText')">
      <template #action><Button data-action="createIssue" @click="create()"><template #icon><Icon name="plus" /></template>{{ t('projects.frame.newIssue') }}</Button></template>
    </EmptyState>

    <Panes v-else ref="panes" v-model="pane" covers="opened" remember="lathwork.today" :list="{ label: t('projects.nav.today'), size: 25, min: 17, max: 34 }" :main="{ label: t('projects.today.pane'), of: current?.key, min: 25 }">
      <template #list><TodayList ref="list" v-model="chosen" :today="today" :items="items" :alone="single" /></template>
      <template #main>
        <template v-if="current && today">
          <ReviewPane v-if="current.request?.kind === 'review'" :key="current.key" :request="current.request" :record="today.records[current.request.issue]!" />
          <DatesPane v-else-if="current.request?.kind === 'dates'" :key="current.key" :request="current.request" :proposal="today.dates[current.request.proposal]!" />
          <ReportPane v-else-if="current.request?.kind === 'report'" :key="current.key" :record="today.records[current.request.issue]!" />
          <QuestionPane v-else-if="current.request?.kind === 'question'" :key="current.key" :request="current.request" :record="today.records[current.request.issue]!" />
          <WorkPane v-else-if="current.issue" :key="current.key" :record="today.records[current.issue.id]!" />
        </template>
        <Coming v-else />
      </template>
    </Panes>
  </Page>
</template>
