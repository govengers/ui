<script setup lang="ts">
// WatchDashboard recipe: what is late, has stopped or waits for one of us, the longest first, with whose
// it is and the step that settles it, and under it the last 24 hours. For people who keep something
// running: they come to act, not to read a figure.
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
// In a project: import { live, type DayEvent, type Need, type NeedGroup, type Needs } from '@/api/api'
import { live, type DayEvent, type Need, type NeedGroup, type Needs } from '@/fake/api'
import Avatar from '../../ui/Avatar/Avatar.vue'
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
import { messages } from './messages'
import { useSteps, waited } from './needs'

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

const total = computed(() => (shown.value ? shown.value.late + shown.value.stopped + shown.value.waiting : undefined))
const title = computed(() => (total.value === undefined || failed.value ? t('home.watch.title') : t(`home.watch.${whose.value}`, { count: total.value }, total.value)))
const icons = { late: 'clock', stopped: 'circle-exclamation-point', waiting: 'user' } as const
const groups = computed(() => (['late', 'stopped', 'waiting'] as const).map((key) => ({ key, label: t(`home.watch.${key}`), count: shown.value?.[key] ?? 0 })).filter(({ count }) => count > 0))
/** Where all of a group stand when there are more than the server sends. */
const lists: Partial<Record<NeedGroup, string>> = { late: '/orders?tab=open', waiting: '/orders?tab=paid' }

const columns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('home.watch.column.name') },
  { key: 'number', label: t('home.watch.column.number'), from: 72 },
  { key: 'note', label: t('home.watch.column.note'), hideOnPhone: true, from: 38 },
  { key: 'owner', label: t('home.watch.column.owner') },
  { key: 'since', label: t('home.watch.column.age'), align: 'end', phone: 'figure' },
  { key: 'amount', label: t('home.watch.column.amount'), align: 'end', from: 46 },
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

// A mark in the strip whose record has no page leads to its row.
const table = useTemplateRef<HTMLElement>('table')
function find({ id }: DayEvent): void {
  const row = table.value?.querySelector<HTMLElement>(`[data-key="${CSS.escape(id.replace('stopped:', 'job:'))}"]`)
  row?.scrollIntoView({ block: 'center' })
  row?.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true })
}
</script>

<template>
  <Page data-page="home.dashboard" class="watch">
    <PageHeader :title="title" :subtitle="formatDateTime(now, locale, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })" :loading="total === undefined && !failed">
      <template #actions>
        <SegmentedControl v-model="whose" name="whose" :label="t('home.watch.whose')" :options="[{ value: 'everyone', label: t('home.watch.whoseEveryone') }, { value: 'mine', label: t('home.watch.whoseMine') }]" />
      </template>
    </PageHeader>

    <div ref="table" class="watch__needs">
      <Table
        :columns="columns" :rows="failed ? [] : rows" row-key="id" :row-to="(need) => need.route ?? undefined" group-by="group" :groups="groups" one-stop :caption="t('home.watch.title')"
        :loading="reading" :loading-rows="10" :error="failed ? t('home.watch.failed') : undefined" :stale="needs.stale.value && !needs.loading.value ? t('ui.stale') : undefined" @retry="needs.retry()"
      >
        <template #group="{ group }"><span class="watch__group" :data-group="group.key"><Icon :name="icons[group.key as NeedGroup]" size="sm" />{{ group.label }}</span></template>
        <template #group-actions="{ group, rows: here }">
          <Button v-if="(group.count ?? 0) > here.length && lists[group.key as NeedGroup]" size="sm" variant="ghost" :to="lists[group.key as NeedGroup]">{{ t('home.watch.all') }}</Button>
        </template>
        <template #cell-number="{ row }"><span class="watch__number">{{ row.number }}</span></template>
        <template #cell-owner="{ row }">
          <span v-if="row.owner" class="watch__owner" :data-you="row.owner.id === me.data.value?.id || undefined"><Avatar :name="row.owner.name" size="xs" aria-hidden="true" />{{ row.owner.id === me.data.value?.id ? t('home.watch.you') : row.owner.name }}</span>
          <span v-else class="watch__nobody">{{ t('home.watch.nobody') }}</span>
        </template>
        <template #cell-since="{ row }"><time :datetime="row.since" :title="formatDateTime(row.since, locale)" :data-late="row.group === 'late' || undefined">{{ waited(row.since, locale, now) }}</time></template>
        <template #cell-amount="{ row }">{{ row.amount === null ? '' : formatCurrency(row.amount, locale, 'EUR') }}</template>
        <template #actions="{ row }">
          <Button v-if="row.act === 'answer'" size="sm" variant="ghost" :to="row.route ?? undefined">{{ t('home.watch.answer') }}</Button>
          <Button v-else size="sm" variant="ghost" :data-action="{ pay: 'payOrders', ship: 'shipOrders', confirm: 'confirmOrder', retry: 'retryJob' }[row.act]" :loading="running.has(row.id)" @click="take(row, row.name)">{{ t(`home.watch.${row.act}`) }}</Button>
        </template>
        <template #empty><EmptyState kind="all-clear" :title="t(whose === 'mine' ? 'home.watch.clearMine' : 'home.watch.clear')" :description="t(whose === 'mine' ? 'home.watch.clearMineHint' : 'home.watch.clearHint')" /></template>
      </Table>
    </div>

    <DayStrip :events="lastDay.data.value ?? []" :loading="lastDay.loading.value && !lastDay.error.value" :failed="lastDay.error.value !== undefined" @retry="lastDay.retry()" @find="find" />
  </Page>
</template>

<style scoped>
/* As high as the room between the bars, so that the strip has one place however short the list is. */
@media (min-width: 48.01rem) and (min-height: 42rem) { .watch { min-height: calc(var(--ui-shell-h, 100dvh) - var(--ui-sticky-top) - max(0px, var(--ui-sticky-bottom))); } }
.watch__group { display: inline-flex; align-items: baseline; gap: var(--ui-space-2); }
.watch__group > .ui-icon { align-self: center; }
/* As a Badge says it: late or failed, and somebody has to do something. */
.watch__group:is([data-group="late"], [data-group="stopped"]) > .ui-icon { color: var(--ui-danger); }
.watch__group[data-group="waiting"] > .ui-icon { color: var(--ui-warning); }
.watch__number { font-family: var(--ui-font-figures); }
.watch__owner { display: inline-flex; align-items: center; gap: var(--ui-space-2); color: var(--ui-ink-2); }
.watch__owner[data-you] { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.watch__nobody { color: var(--ui-muted); }
[data-late] { color: var(--ui-danger); }
</style>
