<script setup lang="ts">
// One supplier: whom to call, how the last twelve deliveries came, and what is bought there at which
// price and how fast.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DescriptionList, { type Description } from '../../../../../ui/DescriptionList/DescriptionList.vue'
import { formatPercent } from '../../../../../ui/format'
import Sparkline from '../../../../../ui/Sparkline/Sparkline.vue'
import RecordLink from '../RecordLink.vue'
import { useWords } from '../words'
import type { SupplierRow } from '../world/rows'

const props = defineProps<{ supplier: SupplierRow; /** How the last twelve came, in words. */ sentence: string }>()
const { t, locale } = useI18n()
const words = useWords()
const facts = computed((): Description[] => [
  { key: 'contact', label: t('erp.receive.contact'), value: props.supplier.contact },
  { key: 'city', label: t('erp.buy.city'), value: props.supplier.city },
  { key: 'freight', label: t('erp.buy.freightName'), value: t('erp.buy.freightRule', { freight: words.value.money(props.supplier.freight), from: words.value.money(props.supplier.freeFreight) }) },
])
const kept = computed(() => t('erp.buy.kept', { n: props.supplier.deliveries - props.supplier.lateDeliveries, of: props.supplier.deliveries, percent: formatPercent(props.supplier.onTime / 100, locale.value) }))
</script>

<template>
  <div class="look">
    <section>
      <p class="kept"><strong>{{ kept }}</strong></p>
      <Sparkline type="bar" :values="supplier.late" :range="[0, 8]" :label="sentence" />
      <p class="sentence">{{ sentence }}</p>
    </section>
    <DescriptionList :columns="1" :items="facts" />
    <section>
      <h3>{{ t('erp.buy.bought') }}</h3>
      <ul>
        <li v-for="each in supplier.buys" :key="each.item">
          <span>{{ each.name }} <small><RecordLink :id="each.item" /></small></span><strong>{{ words.money(each.price) }}</strong>
          <small>{{ t('erp.buy.lead', { n: each.lead }, each.lead) }}{{ each.pack > 1 ? `, ${t('erp.buy.packs', { quantity: words.quantity(each.pack, each.unit) })}` : '' }}{{ each.least > each.pack ? `, ${t('erp.buy.atLeast', { quantity: words.quantity(each.least, each.unit) })}` : '' }}</small>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.look { display: grid; gap: var(--ui-space-6); }
p { margin: 0; }
.kept { margin-block-end: var(--ui-space-3); font-size: var(--ui-text-lg); }
.sentence { margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); }
h3 { margin-block-end: var(--ui-space-2); font-size: var(--ui-text-md); }
ul { margin: 0; padding: 0; list-style: none; }
li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 var(--ui-space-3); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
li strong { font-weight: var(--ui-weight-medium); font-variant-numeric: tabular-nums lining-nums; }
small { color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
