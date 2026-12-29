<script setup lang="ts">
// One sales order, or a new one. A draft is written and gets its date; an order that runs says when it
// ships and why. What stands here follows the state of the record, so confirming and Undo need no other page.
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/runtime'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import { backTo } from '../../../../../ui/way'
import { live } from '../world'
import { contentOf, type DraftContent } from './draft'
import DraftOrder from './DraftOrder.vue'
import LostDraft from './LostDraft.vue'
import OrderSkeleton from './OrderSkeleton.vue'
import RunningOrder from './RunningOrder.vue'

/** `new` has no number yet; `/sales/new?like=SO-4116` begins with what another one has. */
const props = defineProps<{ id: string }>()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const isNew = computed(() => props.id === 'new')
const like = computed(() => (isNew.value && typeof route.query['like'] === 'string' ? route.query['like'] : undefined))
const asked = computed(() => (isNew.value ? like.value : props.id))
/** A read cannot be left out: for a new order it asks for none, and its answer is not looked at. */
const order = useLive(live['sales.item'], () => ({ id: asked.value ?? '' }))
/** While the next one is on its way the one before is not it. */
const shown = computed(() => (asked.value !== undefined && order.data.value?.id === asked.value ? order.data.value : undefined))
const gone = computed(() => asked.value !== undefined && order.error.value instanceof ApiError && order.error.value.code === 'not_found')

/** What stood in the form when it got its number: the form stays until the record is here, and is back with Undo. */
const kept = shallowRef<{ id: string; content: DraftContent }>()
/** One form for a new order and the draft it becomes, another one for another order. */
const form = ref(0)
watch(() => props.id, (id) => {
  if (id === kept.value?.id) return
  kept.value = undefined
  form.value += 1
})
function keep(id: string, content: DraftContent): void {
  kept.value = { id, content }
  if (isNew.value) void router.replace({ params: { id } })
}
// Undo of a new order takes its number away: what was written stands in the form again.
watch(gone, (now) => {
  if (!now || props.id !== kept.value?.id) return
  kept.value = { id: 'new', content: kept.value.content }
  void router.replace({ params: { id: 'new' } })
})

/** What somebody was writing when the draft was no draft any more: it stands in a banner until he takes it along or lets it go. */
const lost = shallowRef<{ id: string; content: DraftContent }>()
watch(() => props.id, (id) => { if (id !== lost.value?.id) lost.value = undefined })
function takeAlong(): void {
  kept.value = { id: 'new', content: lost.value!.content }
  form.value += 1
  void router.push({ params: { id: 'new' } })
}

const writes = computed(() => (isNew.value ? like.value === undefined || shown.value !== undefined || gone.value : shown.value ? shown.value.state === 'draft' : kept.value?.id === props.id && !gone.value))
const start = computed(() => (props.id === kept.value?.id ? kept.value.content : isNew.value && shown.value ? contentOf(shown.value, true) : undefined))
// The form and the page of the running order take each other's place: the button that did it is gone.
watch(writes, async (_, before) => {
  if (before === undefined || shown.value === undefined) return
  await nextTick()
  document.querySelector('main')?.focus({ preventScroll: true })
}, { flush: 'post' })
</script>

<template>
  <DraftOrder v-if="writes" :key="form" :order="isNew ? undefined : shown" :start="start" @kept="keep" @lost="lost = { id, content: $event }" />
  <RunningOrder v-else-if="shown && !gone" :key="shown.id" :order="shown"><LostDraft v-if="lost" :order="id" @take="takeAlong" /></RunningOrder>
  <Page v-else data-page="sales.detail">
    <PageHeader :title="isNew ? t('erp.draft.title') : id" :back="backTo('sales', '/sales', id)" :back-label="t('erp.order.title')" :loading="!order.error.value" />
    <LostDraft v-if="lost" :order="id" @take="takeAlong" />
    <EmptyState v-if="gone" kind="not-found" :title="t('erp.order.gone', { order: id })" :description="t('erp.why.goneText')">
      <template #action><Button :to="{ name: 'sales.list' }">{{ t('erp.why.toList') }}</Button></template>
    </EmptyState>
    <EmptyState v-else-if="order.error.value" kind="failed" :title="t('erp.why.failed')" :description="t('erp.why.failedText')">
      <template #action><Button @click="order.retry">{{ t('ui.retry') }}</Button></template>
    </EmptyState>
    <OrderSkeleton v-else />
  </Page>
</template>
