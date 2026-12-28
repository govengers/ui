<script setup lang="ts">
// The first view of the morning: which parts run out, whom that hits, and what to do about it. The
// list and the open part stand side by side; where only one of them has room, the address says which.
import { computed, nextTick, reactive, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import type { FixKind } from '../rules/fixes'
import { useWords } from '../words'
import { live } from '../world'
import PartDetail from './PartDetail.vue'
import PartList from './PartList.vue'
import PartSkeleton from './PartSkeleton.vue'
import { useShortage } from './useShortage'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const words = useWords()

const overview = useLive(live.overview)
const list = useLive(live.shortages)
const rows = computed(() => list.data.value ?? [])

/** The part in the address. Without one it is the last one looked at, at first the worst. */
const asked = computed(() => (typeof route.query['part'] === 'string' ? route.query['part'] : undefined))
const last = ref<string>()
watch(asked, (item) => { last.value = item ?? last.value }, { immediate: true })
watch(rows, (all) => { last.value ??= all[0]?.item }, { immediate: true })
const part = computed(() => asked.value ?? last.value)

/** What is ticked, per part: looking at another one forgets nothing. */
const picked = reactive<Record<string, FixKind[]>>({})
const picks = computed({ get: () => picked[part.value ?? ''] ?? [], set: (keys) => { picked[part.value ?? ''] = keys } })
const { detail, loading, failed, unknown, retry } = useShortage(part, picks)
const next = computed(() => rows.value.find((row) => row.item !== part.value))

const planned = computed(() => (overview.data.value === undefined ? '' : words.value.time(overview.data.value.plannedAt)))
const line = computed(() => {
  const state = overview.data.value
  if (state === undefined) return undefined
  const { orders, total } = state.late
  return [orders === 0 ? t('erp.shortages.onTime') : words.value.say('erp.shortages.late', { total }, orders), t('erp.shortages.planned', { time: planned.value })].join(' ')
})
const broken = computed(() => list.error.value !== undefined || failed.value)
/** Nothing runs out, and nobody looks at a part that did. */
const empty = computed(() => list.data.value !== undefined && rows.value.length === 0 && part.value === undefined)
function again(): void {
  overview.retry()
  list.retry()
  retry()
}

// Where only one pane has room, the focus goes with it; side by side it goes over by key alone.
const parts = useTemplateRef('parts')
const open = useTemplateRef('open')
watch(asked, async () => {
  await nextTick()
  if (asked.value === undefined) { if (open.value?.isHidden()) parts.value?.focus() }
  else if (parts.value?.isHidden()) open.value?.focus()
})
async function leave(): Promise<void> {
  if (parts.value?.isHidden()) await router.push({ query: {} })
  else parts.value?.focus()
}
</script>

<template>
  <Page width="fill" data-page="shortages" class="shortages" :data-open="asked !== undefined || undefined">
    <PageHeader class="head" :title="t('erp.shortages.title')">
      <template v-if="line || !broken" #subtitle>{{ line }}<Skeleton v-if="!line" width="min(100%, 26rem)" /></template>
    </PageHeader>
    <Banner v-if="broken && list.data.value" variant="danger">{{ t('erp.shortages.failed', { time: planned }) }}<template #action><Button size="sm" @click="again">{{ t('ui.retry') }}</Button></template></Banner>

    <EmptyState v-if="broken && !list.data.value" kind="failed" :title="t('erp.shortages.failedFirst')" :description="t('erp.shortages.failedText')">
      <template #action><Button @click="again">{{ t('ui.retry') }}</Button></template>
    </EmptyState>
    <EmptyState v-else-if="empty" kind="first-use" icon="circle-check" :title="t('erp.shortages.emptyTitle')"
      :description="overview.data.value ? t('erp.shortages.emptyText', { day: words.day(overview.data.value.nextPlan), time: words.time(overview.data.value.nextPlan) }) : undefined" />
    <div v-else class="panes">
      <PartList ref="parts" class="list" :rows="rows" :current="part" :loading="list.data.value === undefined" @enter="open?.focus()" />
      <div v-if="unknown" class="part gone">
        <EmptyState kind="not-found" :title="t('erp.shortages.gone', { part })" :description="t('erp.shortages.goneText')">
          <template #action><Button :to="{ query: {} }" @click="last = rows[0]?.item">{{ t('erp.shortages.back') }}</Button></template>
        </EmptyState>
      </div>
      <PartSkeleton v-else-if="loading || !detail" class="part" />
      <PartDetail v-else ref="open" v-model:picks="picks" class="part" :detail="detail" :next="next" :locked="broken" @leave="leave" />
    </div>
  </Page>
</template>

<style scoped>
.shortages { container: shortages / inline-size; }
.panes { display: grid; grid-template-columns: clamp(20.5rem, 30cqi, 23rem) minmax(0, 1fr); min-height: 0; margin: 0 calc(-1 * var(--ui-page-p)) calc(-1 * var(--ui-page-p)); border-block-start: var(--ui-border-width) solid var(--ui-border); background: var(--ui-surface); }
/* A look whose header is a band ends it at the panes. */
.head + .panes { margin-block-start: calc(-1 * var(--ui-header-lift)); }
.gone { padding: var(--ui-page-p); }
.list { border-inline-end: var(--ui-border-width) solid var(--ui-border); }

/* One pane at a time: the list, or the part as a page of its own. */
@container shortages (max-width: 42rem) {
  .panes { grid-template-columns: minmax(0, 1fr); }
  .list { --ui-selected: transparent; --ui-on-selected: var(--ui-ink); border-inline-end: 0; }
  .shortages[data-open] :is(.head, .list), .shortages:not([data-open]) .part { display: none; }
  .shortages[data-open] .panes { margin-block-start: calc(-1 * var(--ui-page-p)); border-block-start: 0; }
}
</style>
