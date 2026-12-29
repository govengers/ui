<script setup lang="ts">
// The first view of the morning: which parts run out, whom that hits, and what to do about it. The
// list and the open part stand side by side; the address says which one is open.
import { computed, reactive, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useLive } from '@/api/vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import type { FixKind } from '../rules/fixes'
import { useBeside } from '../useBeside'
import { useWords } from '../words'
import { live } from '../world'
import PartDetail from './PartDetail.vue'
import PartList from './PartList.vue'
import PartSkeleton from './PartSkeleton.vue'
import { useShortage } from './useShortage'

const { t } = useI18n()
const route = useRoute()
const words = useWords()

const overview = useLive(live.overview)
const list = useLive(live.shortages)
const rows = computed(() => list.data.value ?? [])

const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
const { current: part, marked, narrow, pane, go } = useBeside({
  asked: () => (typeof route.query['part'] === 'string' ? route.query['part'] : undefined), ids: () => rows.value.map((row) => row.item), stays: true,
  to: (item) => ({ path: '/', query: item === undefined ? {} : { part: item } }), panes: () => panes.value,
})

/** What is ticked, per part: looking at another one forgets nothing. */
const picked = reactive<Record<string, FixKind[]>>({})
const picks = computed({ get: () => picked[part.value ?? ''] ?? [], set: (keys) => { picked[part.value ?? ''] = keys } })
const { detail, loading, failed, unknown, retry } = useShortage(part, picks)
const next = computed(() => rows.value.find((row) => row.item !== part.value))

/** Nobody has seen figures from now: nothing can be done with the ones that are here. */
const broken = computed(() => list.error.value !== undefined || failed.value)
const planned = computed(() => (overview.data.value === undefined ? '' : words.value.time(overview.data.value.plannedAt)))
const line = computed(() => {
  const state = overview.data.value
  if (state === undefined) return undefined
  const { orders, total } = state.late
  return orders === 0 ? t('erp.shortages.onTime') : words.value.say('erp.shortages.late', { total }, orders)
})
/** About as long as the sentence on its way: the lines it will take are held, and nothing moves when it comes. */
const expected = computed(() => [words.value.say('erp.shortages.late', { total: 10000 }, 5), t('erp.shortages.planned', { time: '05:30' })].join(' '))
/** Nothing runs out, and nobody looks at a part that did. */
const empty = computed(() => list.data.value !== undefined && rows.value.length === 0 && part.value === undefined)
function again(): void {
  overview.retry()
  list.retry()
  retry()
}
</script>

<template>
  <Page width="fill" data-page="shortages">
    <PageHeader :title="t('erp.shortages.title')" :loading="!line && !broken && 'subtitle'" :expected="expected">
      <template v-if="line" #subtitle><strong>{{ line }}</strong> {{ t('erp.shortages.planned', { time: planned }) }}</template>
    </PageHeader>
    <Banner v-if="broken && list.data.value" variant="danger">{{ t('erp.shortages.failed', { time: planned }) }}<template #action><Button size="sm" @click="again">{{ t('ui.retry') }}</Button></template></Banner>

    <EmptyState v-if="broken && !list.data.value" kind="failed" :title="t('erp.shortages.failedFirst')" :description="t('erp.shortages.failedText')">
      <template #action><Button @click="again">{{ t('ui.retry') }}</Button></template>
    </EmptyState>
    <EmptyState v-else-if="empty" kind="all-clear" :title="t('erp.shortages.emptyTitle')"
      :description="overview.data.value ? t('erp.shortages.emptyText', { day: words.day(overview.data.value.nextPlan), time: words.time(overview.data.value.nextPlan) }) : undefined" />
    <Panes
      v-else ref="panes" v-model="pane" covers="opened" remember="erp.shortages"
      :list="{ label: t('erp.shortages.list'), size: 23, min: 18, max: 32 }" :main="{ label: detail?.name ?? t('erp.shortages.part'), of: part ?? '', min: 24 }"
    >
      <template #list><PartList :rows="rows" :current="marked" :loading="list.data.value === undefined" :follow="!narrow" @choose="go" /></template>
      <template #main>
        <EmptyState v-if="unknown" kind="not-found" :title="t('erp.shortages.gone', { part })" :description="t('erp.shortages.goneText')">
          <template #action><Button to="/">{{ t('erp.shortages.back') }}</Button></template>
        </EmptyState>
        <PartSkeleton v-else-if="loading || !detail" />
        <PartDetail v-else v-model:picks="picks" :detail="detail" :next="next" :locked="broken || detail.item !== part" :settled="(item) => { picked[item] = [] }" />
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
/* What the morning is about; when it was worked out is a remark. */
strong { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
</style>
