<script setup lang="ts">
// One delivery beside the list: expected, at the gate to be counted, or booked in. Whatever happens to it
// happens in this place, so nobody has to look for it again.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import HangList from '../HangList.vue'
import RecordLink from '../RecordLink.vue'
import RecordText from '../RecordText.vue'
import { useOutbox } from '../outbox'
import type { Held } from '../rules/stock'
import { useWords } from '../words'
import type { Delivery } from '../world/incoming'
import BookedDelivery from './BookedDelivery.vue'
import CountForm from './CountForm.vue'
import ExpectedDelivery from './ExpectedDelivery.vue'

const props = defineProps<{ delivery: Delivery; all: readonly Delivery[]; bins: readonly Held[]; find: (number: string) => boolean; /** On a phone the list lies over it: then it has no keys. */ covered: boolean }>()
const emit = defineEmits<{ go: [id: string] }>()
const { t } = useI18n()
const words = useWords()
const outbox = useOutbox()
const isUnsent = (id: string): boolean => outbox.of('bookReceipt', id).length > 0

const where = computed(() => {
  const { stage, dock, arrivedAt, due, announced, overdue, booked } = props.delivery
  if (stage === 'gate') return t('erp.receive.atDock', { dock: dock ?? '', time: words.value.time(arrivedAt ?? '') })
  if (state.value === 'booked') return t('erp.receive.bookedAt', { time: words.value.time(booked.at(-1)?.at ?? '') })
  if (stage === 'overdue') return t('erp.receive.daysOverdue', { n: overdue }, overdue)
  return announced ? t('erp.receive.window', { from: announced[0], to: announced[1] }) : t('erp.receive.expected', { day: words.value.day(due ?? '') })
})
/** Why it is worth being quick: who waits, and which customer gets it late. */
const hurry = computed(() => {
  const { waits, late, hangs } = props.delivery
  if (waits.length === 0) return undefined
  const sale = late ? hangs.find((hang) => hang.until !== null && (hang.sale?.daysLate ?? 0) > 0)?.sale : undefined
  return { late, text: [t('erp.receive.waits', { orders: words.value.list(waits) }, waits.length), sale ? t('erp.receive.shipsLate', { order: sale.id, customer: sale.customer, n: sale.daysLate }, sale.daysLate) : ''].join(' ') }
})

/** Part of it was booked in today and the rest is here now. */
const again = ref(false)
watch(() => props.delivery.stage, () => { again.value = false })
const state = computed(() => {
  const { stage, booked } = props.delivery
  if (stage === 'gate' || isUnsent(props.delivery.id)) return 'count'
  return booked.length === 0 || again.value ? 'expected' : 'booked'
})
const next = computed(() => props.all.find((each) => each.stage === 'gate' && each.id !== props.delivery.id && !isUnsent(each.id)))
/** One that was booked in has left. */
const taken = computed(() => props.all.flatMap((each) => (each.stage === 'gate' ? each.dock ?? [] : [])))

const body = useTemplateRef<HTMLElement>('body')
const form = useTemplateRef('form')
// What was pressed has gone with what was done: the news is what one reads next.
watch(state, (now) => {
  if (document.activeElement !== document.body) return
  if (now === 'count') form.value?.focus()
  else body.value?.querySelector<HTMLElement>('.done')?.focus()
}, { flush: 'post' })
/** Answers whether there is a field for a scan. */
defineExpose({ focus: () => { form.value?.focus(); return form.value !== null } })
</script>

<template>
  <PaneHead :title="delivery.supplierName">
    <template #subtitle><RecordLink :id="delivery.id" />, {{ where }}</template>
  </PaneHead>
  <div ref="body" class="delivery" :data-delivery="delivery.id">
    <p v-if="hurry && state !== 'booked'" class="hurry" :data-late="hurry.late || undefined"><RecordText :text="hurry.text" /></p>
    <CountForm v-if="state === 'count'" ref="form" :key="delivery.id" :delivery="delivery" :bins="bins" :find="find" :covered="covered"><template v-if="delivery.hangs.length > 0"><h3>{{ t('erp.hangs.title') }}</h3><HangList :hangs="delivery.hangs" /></template></CountForm>
    <ExpectedDelivery v-else-if="state === 'expected'" :key="delivery.id" :delivery="delivery" :taken="taken"><template v-if="delivery.hangs.length > 0"><h3>{{ t('erp.hangs.title') }}</h3><HangList :hangs="delivery.hangs" /></template></ExpectedDelivery>
    <BookedDelivery v-else :key="`${delivery.id} booked`" :delivery="delivery" :more="delivery.stage !== 'done'" @count="again = true" />
    <PaneFoot v-if="next && (state === 'booked' || isUnsent(delivery.id))">
      <Button class="go" size="lg" variant="primary" @click="emit('go', next.id)">{{ t('erp.receive.nextTruck', { supplier: next.supplierName, dock: next.dock ?? '' }) }}</Button>
    </PaneFoot>
  </div>
</template>

<style scoped>
/* As high as the pane, so that the foot of what stands in it is at its foot. */
.delivery { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.hurry { margin: 0 0 var(--ui-space-4); color: var(--ui-warning-ink); font-weight: var(--ui-weight-medium); }
.hurry[data-late] { color: var(--ui-danger); }
/* The one button of a pane: as wide as a phone, for a glove. */
.go { flex: 1; }
@container ui-pane (min-width: 40rem) { .go { flex: none; margin-inline-start: auto; min-width: 16rem; } }
h3 { margin-block: var(--ui-space-6) var(--ui-space-2); font-size: var(--ui-text-md); }
</style>
