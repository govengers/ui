<script setup lang="ts">
// One place: what lies in it and how much more fits, who gets it, and what happened there.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import DescriptionList, { type Description } from '../../../../../ui/DescriptionList/DescriptionList.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Meter from '../../../../../ui/Meter/Meter.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { formatNumber } from '../../../../../ui/format'
import RecordHistory from '../RecordHistory.vue'
import RecordLink from '../RecordLink.vue'
import RecordLinks from '../RecordLinks.vue'
import RecordText from '../RecordText.vue'
import { useWords } from '../words'
import type { Held } from './racks'

const props = defineProps<{ place: Held; /** Before what lies in the racks is here, nobody can say that a place is free. */ known: boolean; error: boolean; /** Other places with the same item. */ also: readonly string[] }>()
defineEmits<{ retry: [] }>()
const { t, locale } = useI18n()
const words = useWords()
const bin = computed(() => props.place.bin)
const amount = (value: number): string => words.value.quantity(value, bin.value?.unit ?? 'pcs')
const room = computed(() => Math.max(0, Math.round(((bin.value?.capacity ?? 0) - (bin.value?.quantity ?? 0) - props.place.coming.reduce((sum, each) => sum + each.quantity, 0)) * 100) / 100))
/** More on the truck than there will be room for: somebody counted more in than the books had. */
const tooMuch = computed(() => Math.round(((bin.value?.quantity ?? 0) + props.place.coming.reduce((sum, each) => sum + each.quantity, 0) - (bin.value?.capacity ?? Infinity)) * 100) / 100)
const left = computed(() => Math.round(((bin.value?.quantity ?? 0) - (bin.value?.claims ?? []).reduce((sum, claim) => sum + claim.quantity, 0)) * 100) / 100)
const measured = computed(() => {
  const lot = bin.value?.measured
  if (!lot) return undefined
  const mm = (value: number): string => formatNumber(value, locale.value, { minimumFractionDigits: 2 })
  return { good: lot.value >= lot.lower && lot.value <= lot.upper, text: t('erp.stock.measured', { value: mm(lot.value), lower: mm(lot.lower), upper: mm(lot.upper) }) }
})
const facts = computed((): Description[] => (bin.value === undefined ? [] : [
  ...(bin.value.lot === '' ? [] : [{ key: 'lot', label: t(bin.value.lot.includes(', ') ? 'erp.stock.lots' : 'erp.stock.lot'), value: bin.value.lot }]), { key: 'since', label: t('erp.stock.since'), value: words.value.day(bin.value.since) }, { key: 'worth', label: t('erp.stock.worth'), value: words.value.money(bin.value.value) },
]))
</script>

<template>
  <div class="card">
    <section v-if="place.coming.length > 0">
      <h3>{{ t('erp.stock.onItsWay') }}</h3>
      <p v-for="each in place.coming" :key="each.id"><RecordText :text="words.say('erp.stock.brings', { quantity: each.quantity, unit: each.unit, itemName: each.name, from: each.from, day: each.day })" /></p>
      <p v-if="tooMuch > 0" class="over">{{ t('erp.stock.tooMuch', { quantity: amount(tooMuch) }) }}</p>
    </section>
    <EmptyState v-if="!known && error" kind="failed" :title="t('erp.stock.failed')"><template #action><Button size="sm" @click="$emit('retry')">{{ t('ui.retry') }}</Button></template></EmptyState>
    <Skeleton v-else-if="!known" :lines="4" />
    <p v-else-if="!bin && place.coming.length === 0">{{ t(`erp.stock.emptyIn.${place.warehouse}`) }}</p>
    <template v-else-if="bin">
      <Meter :label="t('erp.stock.holds')" :value="bin.quantity" :limit="bin.capacity" :unit="words.unit(bin.unit)" :note="room > 0 ? t('erp.stock.room', { quantity: amount(room) }) : t(bin.quantity < bin.capacity ? 'erp.stock.noRoom' : 'erp.stock.full')" />
      <section v-if="bin.state === 'inspection'">
        <h3>{{ t('erp.stock.state.inspection') }}</h3>
        <p v-if="measured">{{ measured.text }} <strong :data-good="measured.good">{{ t(measured.good ? 'erp.stock.within' : 'erp.stock.outside') }}</strong></p>
        <p>{{ t('erp.stock.notYet') }}</p>
      </section>
      <section v-else>
        <h3>{{ t('erp.stock.forWhom') }}</h3>
        <p v-if="place.warehouse === 'dockside'">{{ t('erp.stock.other') }}</p>
        <p v-else-if="bin.claims.length === 0">{{ t('erp.stock.forNobody') }}</p>
        <template v-else>
          <ul><li v-for="claim in bin.claims" :key="claim.order"><RecordLink :id="claim.order" /><span class="note">{{ words.day(claim.day) }}</span><span>{{ amount(claim.quantity) }}</span></li></ul>
          <p v-if="left > 0" class="note">{{ t('erp.stock.restFree', { quantity: amount(left) }) }}</p>
        </template>
      </section>
      <p v-if="also.length > 0">{{ t('erp.stock.elsewhere') }} <RecordLinks :ids="also" /></p>
      <DescriptionList :items="facts" :columns="1" />
    </template>
    <section><h3>{{ t('erp.history.title') }}</h3><RecordHistory :id="place.id" /></section>
  </div>
</template>

<style scoped>
.card { display: grid; gap: var(--ui-space-6); }
.card > * { min-width: 0; }
h3 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-md); }
p { margin: 0; }
p + p { margin-block-start: var(--ui-space-2); }
strong[data-good="false"] { color: var(--ui-danger); }
ul { margin: 0; padding: 0; list-style: none; }
li { display: grid; grid-template-columns: 5rem minmax(0, 1fr) auto; gap: var(--ui-space-3); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); font-variant-numeric: tabular-nums lining-nums; }
.note { color: var(--ui-muted); }
.over { color: var(--ui-warning-ink); }
</style>
