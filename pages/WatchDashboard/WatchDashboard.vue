<script setup lang="ts">
// WatchDashboard recipe: what has stopped, is late or waits for one of us, the longest first, with whose
// it is and the step that settles it, and under it the last 24 hours. For people who keep something
// running: they come to act, not to read a figure.
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive, useLiveStatus } from '@/api/vue'
// In a project: import { live, type DayEvent, type Need, type NeedGroup, type Needs } from '@/api/api'
import { live, type DayEvent, type Need, type NeedGroup, type Needs } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'
import Button from '../../ui/Button/Button.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Icon from '../../ui/Icon/Icon.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import SegmentedControl from '../../ui/SegmentedControl/SegmentedControl.vue'
import Table, { type TableColumn, type TableKey } from '../../ui/Table/Table.vue'
import { textIn, useAddress } from '../../ui/address'
import { useFailure } from '../../ui/failure'
import { formatCurrency, formatDate, formatDateTime, formatTime } from '../../ui/format'
import { useMedia } from '../../ui/media'
import { useNow } from '../../ui/now'
import DayStrip from './DayStrip.vue'
import NeedOwner from './NeedOwner.vue'
import NeedStep from './NeedStep.vue'
import WatchPanes from './WatchPanes.vue'
import { messages } from './messages'
import { useSteps, waited } from './needs'
import { useNeedRows } from './rows'

const props = withDefaults(defineProps<{
  /** `list`: one table, its columns compared from row to row. `panes`: two panes, what stands still or is late beside what waits, every reason written out. */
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
/** How many rows of a group are asked for; "Show more" asks for as many again. */
const each = 25
const all = 1000
const wanted = ref(each)
// The server sorts and counts: a page that adds up its rows is wrong from the first one it leaves out (D117).
const needs = useLive(live.needs, () => ({ ...(whose.value === 'mine' && { owner: 'me' as const }), limit: wanted.value }))
const lastDay = useLive(live.lastDay)
const status = useLiveStatus()
/** The rows from before stay until the new ones are there, and so does the title: it says whose they are. */
const shown = shallowRef<Needs & { whose: 'mine' | 'everyone' }>()
watch(needs.data, (data) => { if (data) shown.value = { ...data, whose: whose.value } }, { immediate: true })
/** Those of somebody else are still there: what was asked for is on its way. */
const others = computed(() => shown.value !== undefined && shown.value.whose !== whose.value)
/** Also while it is asked for again. */
const { failure, trying } = useFailure(needs)
const failed = computed(() => failure.value !== undefined)
const reading = computed(() => trying.value || (!failed.value && (needs.loading.value || others.value)))
/** The rows stay when they could not be read again, for somebody works through them; those of the others do not answer what was asked. */
const kept = computed(() => failed.value && shown.value !== undefined && shown.value.items.length > 0 && !others.value)
const trouble = computed(() => (failed.value ? t(kept.value ? 'home.watch.outdated' : 'home.watch.failed') : undefined))
/** Nothing came at all: said once, over the whole page, and asked for again with one press. */
const down = computed(() => failed.value && !kept.value && lastDay.error.value !== undefined)
function again(): void {
  if (lastDay.error.value !== undefined) lastDay.retry()
  needs.retry()
}
/** Without a connection nobody knows what has happened since. A failure says so itself, beside the rows. */
const stale = computed(() => needs.stale.value && status.value !== 'open' && !needs.loading.value && !failed.value)

const counts = computed(() => ({ late: shown.value?.late ?? 0, stopped: shown.value?.stopped ?? 0, waiting: shown.value?.waiting ?? 0 }))
const total = computed(() => (shown.value ? counts.value.late + counts.value.stopped + counts.value.waiting : undefined))
/** That nothing is late is only true while somebody would say so. */
const title = computed(() => (total.value === undefined || failed.value || (total.value === 0 && stale.value) ? t('home.watch.title') : t(`home.watch.${shown.value!.whose}`, { count: total.value }, total.value)))
/** The Table has no columns there. */
const narrow = useMedia('(max-width: 36rem)')
/** In the list a column says that the amounts are with VAT; where there are none the page does. */
const subtitle = computed(() => {
  const when = formatDateTime(now.value, locale.value, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })
  return props.arrange === 'panes' || narrow.value ? t('home.watch.withVat', { when }) : when
})
const icons = { late: 'clock', stopped: 'circle-exclamation-point', waiting: 'user' } as const
const groups = computed(() => (['stopped', 'waiting', 'late'] as const).map((key) => ({ key, label: t(`home.watch.${key}`), count: counts.value[key] })).filter(({ count }) => count > 0))

const columns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('home.watch.column.name'), wrap: true },
  { key: 'note', label: t('home.watch.column.note'), wrap: true },
  // Between a phone and this the owner stands under the name, or the step at the end of the row would be out of sight.
  { key: 'owner', label: t('home.watch.column.owner'), from: 45, phone: 'detail' },
  { key: 'since', label: t('home.watch.column.age'), align: 'end', phone: 'figure' },
  // Without the sum nobody can say that it has been paid, so every screen has it.
  { key: 'amount', label: t('home.watch.column.amount'), align: 'end', phone: 'detail' },
])
const nameOf = ({ act, name }: Need): string => (act === 'retry' && te(`home.watch.job.${name}`) ? t(`home.watch.job.${name}`) : name)
const rows = computed(() => (failed.value && !kept.value ? [] : shown.value?.items ?? []).map((need) => ({ ...need, name: nameOf(need), note: whyOf(need) })))
/** Why it stands here: what a colleague wrote, else what has or has not happened. */
function whyOf({ act, note, since, lasting }: Need): string {
  if (act === 'pay') return note || t('home.watch.due', { date: formatDate(since, locale.value) })
  if (act === 'ship') return t('home.watch.paid', { when: formatDateTime(since, locale.value, { weekday: 'long', hour: 'numeric', minute: '2-digit' }) })
  if (act === 'confirm') return t('home.watch.draft', { date: formatDate(since, locale.value) })
  if (act === 'answer') return note
  const broke = t('home.watch.broke', { time: formatTime(since, locale.value), error: note })
  return lasting ? `${broke}. ${t('home.watch.lasting')}` : broke
}

const clear = computed(() => {
  const [title, hint] = stale.value ? ['unknown', 'unknownHint'] : shown.value?.whose === 'mine' ? ['clearMine', 'clearMineHint'] : ['clear', 'clearHint']
  return { title: t(`home.watch.${title}`), hint: t(`home.watch.${hint}`) }
})

const page = useTemplateRef<InstanceType<typeof Page>>('page')
const { goTo, goOn, isUnread } = useNeedRows(() => page.value?.$el as HTMLElement | undefined, rows)
function settle(need: Need, name: string): void {
  if (!isUnread(need.id)) void take(need, name)
}
function more(group: NeedGroup): void {
  goOn(group)
  wanted.value += each
}
/** How many more of a group there are, and how many of them come with the next press. */
const further = (group: NeedGroup, here: number): number => Math.min(each, counts.value[group] - here)

// A mark in the strip whose record has no page leads to its row, also when its group is folded or it is nobody's of mine.
const folded = ref<TableKey[]>([])
function find({ id }: DayEvent): void {
  const need = id.replace('stopped:', 'job:')
  folded.value = folded.value.filter((group) => group !== 'stopped')
  if (!rows.value.some((row) => row.id === need)) {
    whose.value = 'everyone'
    // It may stand behind the first ones of its group: then all of them.
    if (counts.value.stopped > each || shown.value?.whose === 'mine') wanted.value = all
  }
  goTo(need)
}
</script>

<template>
  <Page ref="page" data-page="home.dashboard" class="watch" :data-arrange="arrange">
    <PageHeader :title="title" :subtitle="subtitle" :loading="total === undefined && !failed">
      <template #actions>
        <Badge v-if="stale" variant="warning" dot>{{ t('ui.stale') }}</Badge>
        <SegmentedControl v-model="whose" name="whose" :label="t('home.watch.whose')" :options="[{ value: 'everyone', label: t('home.watch.whoseEveryone') }, { value: 'mine', label: t('home.watch.whoseMine') }]" />
      </template>
    </PageHeader>

    <WatchPanes
      v-if="arrange === 'panes'" :rows="rows" :counts="counts" :further="further" :whose="shown?.whose ?? whose" :me="me.data.value?.id" :running="running"
      :loading="reading" :error="trouble" @take="settle" @more="more" @retry="again"
    >
      <template #empty><EmptyState kind="all-clear" :title="clear.title" :description="clear.hint" /></template>
    </WatchPanes>
    <Table
      v-else v-model:folded="folded" :columns="columns" :rows="rows" row-key="id" :row-to="(need) => need.route ?? undefined" group-by="group" :groups="groups" one-stop :caption="t('home.watch.title')"
      :loading="reading" :loading-rows="10" :error="trouble" @retry="again"
    >
      <template #group="{ group }"><span class="watch__group" :data-group="group.key"><Icon :name="icons[group.key as NeedGroup]" size="sm" />{{ group.label }}</span></template>
      <template #group-actions="{ group, rows: here }">
        <Button v-if="further(group.key as NeedGroup, here.length) > 0" size="sm" variant="ghost" :loading="reading" @click="more(group.key as NeedGroup)">{{ t('home.watch.more', { n: further(group.key as NeedGroup, here.length) }) }}</Button>
      </template>
      <template #cell-name="{ row }"><span class="watch__name">{{ row.name }}</span>{{ ' ' }}<span v-if="row.number" class="watch__number">{{ row.number }}</span>{{ ' ' }}<span class="watch__owner"><NeedOwner :owner="row.owner" :me="me.data.value?.id" /></span></template>
      <template #cell-owner="{ row }"><NeedOwner :owner="row.owner" :me="me.data.value?.id" /></template>
      <template #cell-since="{ row }"><time :datetime="row.since" :title="formatDateTime(row.since, locale)" :data-late="row.group === 'late' || undefined">{{ waited(row.since, locale, now) }}</time></template>
      <template #cell-amount="{ row }">{{ row.amount === null ? '' : formatCurrency(row.amount, locale, 'EUR') }}</template>
      <template #actions="{ row }"><NeedStep :need="row" :busy="running.has(row.id)" @take="settle(row, row.name)" /></template>
      <template #empty><EmptyState kind="all-clear" :title="clear.title" :description="clear.hint" /></template>
    </Table>

    <DayStrip v-if="!down" :events="lastDay.data.value ?? []" :loading="lastDay.loading.value && !lastDay.error.value" :failed="lastDay.error.value !== undefined" :old="stale" @retry="lastDay.retry()" @find="find" />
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
/* In the lines of a phone the reason has one of its own: who has it and how much stand under it in every row. */
.watch :deep(.ui-table__cell[data-phone="detail"][data-wrap]) { flex-basis: 100%; }
/* Which order it is, for whoever has the transfer before them: beside its name, or under it. */
.watch__name { margin-inline-end: var(--ui-space-1); font-weight: var(--ui-weight-medium); }
.watch__number { display: inline-block; color: var(--ui-muted); font-family: var(--ui-font-figures); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); white-space: nowrap; }
.watch__owner { display: none; }
@container (min-width: 34.01rem) and (max-width: 44.99rem) { .watch__owner { display: block; margin-block-start: var(--ui-space-1); font-weight: var(--ui-weight-normal); } }
</style>
