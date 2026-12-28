<script setup lang="ts">
// WatchDashboard recipe: what is late, has stopped or waits for one of us, the longest first, with whose
// it is and the step that settles it, and under it the last 24 hours. For people who keep something
// running: they come to act, not to read a figure.
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
// In a project: import { live, type DayEvent, type Need, type NeedGroup, type Needs } from '@/api/api'
import { live, type DayEvent, type Need, type NeedGroup, type Needs } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Icon from '../../ui/Icon/Icon.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import SegmentedControl from '../../ui/SegmentedControl/SegmentedControl.vue'
import Table, { type TableColumn } from '../../ui/Table/Table.vue'
import { textIn, useAddress } from '../../ui/address'
import { formatCurrency, formatDate, formatDateTime, formatTime } from '../../ui/format'
import { useNow } from '../../ui/now'
import DayStrip from './DayStrip.vue'
import NeedOwner from './NeedOwner.vue'
import NeedStep from './NeedStep.vue'
import WatchPanes from './WatchPanes.vue'
import { messages } from './messages'
import { useSteps, waited } from './needs'

withDefaults(defineProps<{
  /** `list`: one table, its columns compared from row to row. `panes`: two panes, what is late beside what stands still or waits, every reason written out. */
  arrange?: 'list' | 'panes' | undefined
}>(), { arrange: 'list' })

const { t, te, locale } = useI18n({ useScope: 'global', messages })
const now = useNow()
const { running, take } = useSteps()

// Whose: in the address, so that "mine" can be the page somebody opens in the morning.
const { query, write } = useAddress()
const whose = computed({
  get: () => (textIn(query.value, 'whose') === 'mine' ? 'mine' : 'everyone'),
  set: (value) => write({ whose: value === 'mine' ? 'mine' : undefined }),
})

const me = useLive(live.me)
// The server sorts and counts: a page that adds up its rows is wrong from the first one it leaves out (D117).
const needs = useLive(live.needs, () => (whose.value === 'mine' ? { owner: 'me' as const } : {}))
const lastDay = useLive(live.lastDay)
/** The rows from before stay until the new ones are there. */
const shown = shallowRef<Needs>()
watch(needs.data, (data) => { if (data) shown.value = data }, { immediate: true })
const reading = computed(() => needs.loading.value && needs.error.value === undefined)
const failed = computed(() => needs.error.value !== undefined)
// Of rows that are there: a failure shows none, so there is nothing that could be old.
const stale = computed(() => (needs.stale.value && !needs.loading.value && !failed.value ? t('ui.stale') : undefined))

const counts = computed(() => ({ late: shown.value?.late ?? 0, stopped: shown.value?.stopped ?? 0, waiting: shown.value?.waiting ?? 0 }))
const total = computed(() => (shown.value ? counts.value.late + counts.value.stopped + counts.value.waiting : undefined))
const title = computed(() => (total.value === undefined || failed.value ? t('home.watch.title') : t(`home.watch.${whose.value}`, { count: total.value }, total.value)))
const icons = { late: 'clock', stopped: 'circle-exclamation-point', waiting: 'user' } as const
const groups = computed(() => (['late', 'stopped', 'waiting'] as const).map((key) => ({ key, label: t(`home.watch.${key}`), count: counts.value[key] })).filter(({ count }) => count > 0))
/** Where all of a group stand when there are more than the server sends. */
const lists: Partial<Record<NeedGroup, string>> = { late: '/orders?tab=open', waiting: '/orders?tab=paid' }

const columns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('home.watch.column.name') },
  { key: 'number', label: t('home.watch.column.number'), figures: true, from: 72 },
  { key: 'note', label: t('home.watch.column.note'), hideOnPhone: true, from: 54 },
  { key: 'owner', label: t('home.watch.column.owner') },
  { key: 'since', label: t('home.watch.column.age'), align: 'end', phone: 'figure' },
  { key: 'amount', label: t('home.watch.column.amount'), align: 'end', from: 42 },
])
const nameOf = ({ act, name }: Need): string => (act === 'retry' && te(`home.watch.job.${name}`) ? t(`home.watch.job.${name}`) : name)
const rows = computed(() => (shown.value?.items ?? []).map((need) => ({ ...need, name: nameOf(need), note: whyOf(need) })))
/** Why it stands here: what a colleague wrote, else what has or has not happened. */
function whyOf({ act, note, since }: Need): string {
  if (act === 'pay') return note || t('home.watch.due', { date: formatDate(since, locale.value) })
  if (act === 'ship') return t('home.watch.paid', { when: formatDateTime(since, locale.value, { weekday: 'long', hour: 'numeric', minute: '2-digit' }) })
  if (act === 'confirm') return t('home.watch.draft', { date: formatDate(since, locale.value) })
  return act === 'retry' ? t('home.watch.broke', { time: formatTime(since, locale.value), error: note }) : note
}

const clear = computed(() => (whose.value === 'mine' ? { title: t('home.watch.clearMine'), hint: t('home.watch.clearMineHint') } : { title: t('home.watch.clear'), hint: t('home.watch.clearHint') }))

// A mark in the strip whose record has no page leads to its row.
function find({ id }: DayEvent): void {
  const key = CSS.escape(id.replace('stopped:', 'job:'))
  const row = document.querySelector<HTMLElement>(`.watch :is([data-key="${key}"], [data-row="${key}"])`)
  row?.scrollIntoView({ block: 'center' })
  row?.querySelector<HTMLElement>('[data-action]')?.focus({ preventScroll: true })
}
</script>

<template>
  <Page data-page="home.dashboard" class="watch" :data-arrange="arrange">
    <PageHeader :title="title" :subtitle="formatDateTime(now, locale, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })" :loading="total === undefined && !failed">
      <template #actions>
        <SegmentedControl v-model="whose" name="whose" :label="t('home.watch.whose')" :options="[{ value: 'everyone', label: t('home.watch.whoseEveryone') }, { value: 'mine', label: t('home.watch.whoseMine') }]" />
      </template>
    </PageHeader>

    <WatchPanes
      v-if="arrange === 'panes'" :rows="failed ? [] : rows" :counts="counts" :lists="lists" :whose="whose" :me="me.data.value?.id" :running="running"
      :loading="reading" :error="failed ? t('home.watch.failed') : undefined" :stale="stale" @take="take" @retry="needs.retry()"
    >
      <template #empty><EmptyState kind="all-clear" :title="clear.title" :description="clear.hint" /></template>
    </WatchPanes>
    <Table
      v-else :columns="columns" :rows="failed ? [] : rows" row-key="id" :row-to="(need) => need.route ?? undefined" group-by="group" :groups="groups" one-stop :caption="t('home.watch.title')"
      :loading="reading" :loading-rows="10" :error="failed ? t('home.watch.failed') : undefined" :stale="stale" @retry="needs.retry()"
    >
      <template #group="{ group }"><span class="watch__group" :data-group="group.key"><Icon :name="icons[group.key as NeedGroup]" size="sm" />{{ group.label }}</span></template>
      <template #group-actions="{ group, rows: here }">
        <Button v-if="(group.count ?? 0) > here.length && lists[group.key as NeedGroup]" size="sm" variant="ghost" :to="lists[group.key as NeedGroup]">{{ t('home.watch.all') }}</Button>
      </template>
      <template #cell-owner="{ row }"><NeedOwner :owner="row.owner" :me="me.data.value?.id" /></template>
      <template #cell-since="{ row }"><time :datetime="row.since" :title="formatDateTime(row.since, locale)" :data-late="row.group === 'late' || undefined">{{ waited(row.since, locale, now) }}</time></template>
      <template #cell-amount="{ row }">{{ row.amount === null ? '' : formatCurrency(row.amount, locale, 'EUR') }}</template>
      <template #actions="{ row }"><NeedStep :need="row" :busy="running.has(row.id)" @take="take(row, row.name)" /></template>
      <template #empty><EmptyState kind="all-clear" :title="clear.title" :description="clear.hint" /></template>
    </Table>

    <DayStrip :events="lastDay.data.value ?? []" :loading="lastDay.loading.value && !lastDay.error.value" :failed="lastDay.error.value !== undefined" @retry="lastDay.retry()" @find="find" />
  </Page>
</template>

<style scoped>
/* As high as the room between the bars, so that the strip has one place however short the list is. */
@media screen and (min-width: 48.01rem) and (min-height: 36rem) {
  .watch { --_room: calc(var(--ui-shell-h, 100dvh) - var(--ui-sticky-top) - max(0px, var(--ui-sticky-bottom))); min-height: var(--_room); }
}
/* No longer either: the panes scroll and the page stands. */
@media screen and (min-width: 68rem) and (min-height: 36rem) { .watch[data-arrange="panes"] { height: var(--_room); } }
/* Where panes touch the strip is the last of them. */
@container style(--ui-page-blocks: touch) { .watch[data-arrange="panes"] > .day { margin-block-start: calc(-1 * var(--ui-page-p)); } }
.watch__group { display: inline-flex; align-items: baseline; gap: var(--ui-space-2); }
.watch__group > .ui-icon { align-self: center; }
/* As a Badge says it: late or failed, and somebody has to do something. */
.watch__group:is([data-group="late"], [data-group="stopped"]) > .ui-icon { color: var(--ui-danger); }
.watch__group[data-group="waiting"] > .ui-icon { color: var(--ui-warning); }
[data-late] { color: var(--ui-danger); }
</style>
