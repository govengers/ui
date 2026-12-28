<script setup lang="ts">
// The first view of the morning: which parts run out, whom that hits, and what to do about it. The
// list and the open part stand side by side; on a phone the part is a page of its own.
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import type { FixKind } from '../rules/fixes'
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

/** The part in the address, or the worst one; that one stays open when it leaves the list. */
const asked = computed(() => (typeof route.query['part'] === 'string' ? route.query['part'] : undefined))
const first = ref<string>()
watch(rows, (all) => { first.value ??= all[0]?.item }, { immediate: true })
const part = computed(() => asked.value ?? first.value)

/** What is ticked, per part: looking at another one forgets nothing. */
const picked = reactive<Record<string, FixKind[]>>({})
const picks = computed({ get: () => picked[part.value ?? ''] ?? [], set: (keys) => { picked[part.value ?? ''] = keys } })
const { detail, loading, failed, retry } = useShortage(part, picks)
const next = computed(() => rows.value.find((row) => row.item !== part.value))

const line = computed(() => {
  const state = overview.data.value
  if (state === undefined) return undefined
  const { late, plannedAt } = state
  return [late.orders === 0 ? t('erp.shortages.onTime') : words.value.say('erp.shortages.late', { total: late.total }, late.orders), t('erp.shortages.planned', { time: words.value.time(plannedAt) })].join(' ')
})
const broken = computed(() => list.error.value !== undefined || failed.value)
function again(): void {
  overview.retry()
  list.retry()
  retry()
}
</script>

<template>
  <Page width="fill" data-page="shortages" class="shortages">
    <PageHeader :title="t('erp.shortages.title')" :subtitle="line" :loading="line === undefined && !broken" />
    <Banner v-if="broken" variant="danger">{{ overview.data.value ? t('erp.shortages.failed', { time: words.time(overview.data.value.plannedAt) }) : t('erp.shortages.failedFirst') }}<template #action><Button size="sm" @click="again">{{ t('ui.retry') }}</Button></template></Banner>

    <EmptyState v-if="list.data.value && rows.length === 0 && !detail?.shortage && !asked" icon="circle-check" :title="t('erp.shortages.emptyTitle')"
      :description="overview.data.value ? t('erp.shortages.emptyText', { day: words.day(overview.data.value.nextPlan), time: words.time(overview.data.value.nextPlan) }) : undefined" />
    <div v-else class="panes" :data-open="asked !== undefined || undefined">
      <PartList class="list" :rows="rows" :current="part" />
      <PartSkeleton v-if="loading" class="part" />
      <PartDetail v-else-if="detail" v-model:picks="picks" class="part" :detail="detail" :next="next" :locked="broken" />
    </div>
  </Page>
</template>

<style scoped>
.panes { display: grid; grid-template-columns: 22rem minmax(0, 1fr); min-height: 0; margin: calc(-1 * var(--ui-page-p)); margin-block-start: 0; }
.list { overflow: auto; background: var(--ui-surface); border-inline-end: var(--ui-border-width) solid var(--ui-border); }
</style>
